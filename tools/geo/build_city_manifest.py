"""
build_city_manifest.py — Normalizes OSM polygons, extracts verified landmarks,
splits features into ~100m spatial chunks, and writes browser-ready manifests.
"""
from __future__ import annotations

import datetime as dt
import json
import math
from collections import defaultdict
from pathlib import Path
from typing import Any

from building_footprints import extract_osm_buildings
from building_footprints import polygon_to_rings
from build_height_estimates import infer_building_attributes, parse_meters, stable_hash_int
from build_walk_graph import build_pedestrian_graph, haversine_m
from report_data_quality import generate_qa_report


def polygon_centroid_and_area_m2(
    ring: list[list[float]], origin_lat: float
) -> tuple[tuple[float, float], float]:
    cos_lat = math.cos(math.radians(origin_lat))
    m_per_lat = 111319.5
    m_per_lon = 111319.5 * cos_lat

    pts = ring[:-1] if len(ring) > 3 and ring[0] == ring[-1] else ring
    if len(pts) < 3:
        return (pts[0][0], pts[0][1]), 0.0

    # Shoelace in meters relative to first point
    x0, y0 = pts[0]
    area2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(pts)):
        lon1, lat1 = pts[i]
        lon2, lat2 = pts[(i + 1) % len(pts)]
        px1, py1 = (lon1 - x0) * m_per_lon, (lat1 - y0) * m_per_lat
        px2, py2 = (lon2 - x0) * m_per_lon, (lat2 - y0) * m_per_lat
        cross = px1 * py2 - px2 * py1
        area2 += cross
        cx += (px1 + px2) * cross
        cy += (py1 + py2) * cross

    area_m2 = abs(area2) * 0.5
    if abs(area2) < 1e-6:
        avg_lon = sum(p[0] for p in pts) / len(pts)
        avg_lat = sum(p[1] for p in pts) / len(pts)
        return (avg_lon, avg_lat), area_m2

    cx_m = cx / (3.0 * area2)
    cy_m = cy / (3.0 * area2)
    return (x0 + cx_m / m_per_lon, y0 + cy_m / m_per_lat), area_m2


def ensure_ccw(ring: list[list[float]]) -> list[list[float]]:
    pts = ring[:-1] if len(ring) > 3 and ring[0] == ring[-1] else list(ring)
    signed = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        signed += x1 * y2 - x2 * y1
    if signed < 0:
        pts.reverse()
    return [[round(p[0], 7), round(p[1], 7)] for p in pts]


def build_oeste_regional_geojson(raw_regional: dict[str, Any], out_path: Path) -> None:
    nodes: dict[int, tuple[float, float]] = {}
    ways: dict[int, list[int]] = {}
    features: list[dict[str, Any]] = []

    for el in raw_regional.get("elements", []):
        t = el.get("type")
        if t == "node":
            nodes[el["id"]] = (float(el["lon"]), float(el["lat"]))
            tags = el.get("tags", {})
            if "place" in tags and "name" in tags:
                features.append(
                    {
                        "type": "Feature",
                        "properties": {
                            "kind": "town",
                            "name": tags["name"],
                            "place": tags["place"],
                            "isTarget": tags["name"] == "Alcobaça",
                            "osmId": f"node/{el['id']}",
                        },
                        "geometry": {
                            "type": "Point",
                            "coordinates": [round(float(el["lon"]), 6), round(float(el["lat"]), 6)],
                        },
                    }
                )
        elif t == "way":
            ways[el["id"]] = el.get("nodes", [])

    # Stitch outer boundary ways of Concelho de Alcobaça relation into polygon rings
    for el in raw_regional.get("elements", []):
        if el.get("type") != "relation":
            continue
        tags = el.get("tags", {})
        if tags.get("boundary") != "administrative":
            continue
        outer_segments: list[list[int]] = []
        for m in el.get("members", []):
            if m.get("type") == "way" and m.get("role", "outer") in ("outer", ""):
                nds = ways.get(m["ref"], [])
                if len(nds) >= 2:
                    outer_segments.append(list(nds))

        # Chain segments into closed rings
        rings: list[list[list[float]]] = []
        while outer_segments:
            chain = outer_segments.pop(0)
            changed = True
            while changed and chain[0] != chain[-1]:
                changed = False
                for idx, seg in enumerate(outer_segments):
                    if seg[0] == chain[-1]:
                        chain.extend(seg[1:])
                        outer_segments.pop(idx)
                        changed = True
                        break
                    elif seg[-1] == chain[-1]:
                        chain.extend(list(reversed(seg[:-1])))
                        outer_segments.pop(idx)
                        changed = True
                        break
                    elif seg[-1] == chain[0]:
                        chain = seg[:-1] + chain
                        outer_segments.pop(idx)
                        changed = True
                        break
                    elif seg[0] == chain[0]:
                        chain = list(reversed(seg[1:])) + chain
                        outer_segments.pop(idx)
                        changed = True
                        break
            if len(chain) >= 4:
                # Simplify slightly (every 3rd point) for smooth paper-cutout edge
                coords = [
                    [round(nodes[nid][0], 5), round(nodes[nid][1], 5)]
                    for nid in chain[::3]
                    if nid in nodes
                ]
                if len(coords) >= 4:
                    if coords[0] != coords[-1]:
                        coords.append(coords[0])
                    rings.append(coords)

        if rings:
            # Largest ring as main Concelho polygon
            rings.sort(key=len, reverse=True)
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "kind": "municipality",
                        "name": "Concelho de Alcobaça",
                        "osmId": f"relation/{el['id']}",
                    },
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [rings[0]],
                    },
                }
            )

    geojson = {"type": "FeatureCollection", "features": features}
    out_path.write_text(json.dumps(geojson, indent=2, ensure_ascii=False), encoding="utf-8")


def discover_osm_landmarks(
    city_cfg: dict[str, Any],
    elements: list[dict[str, Any]],
    node_coords: dict[int, tuple[float, float]],
) -> list[dict[str, Any]]:
    """
    Match the 4 configurable landmark slots against real OSM features in the AOI.
    Never invents fake churches or counts the monastery twice.
    """
    hero = dict(city_cfg["heroLandmark"])
    hero_lon = hero["position"]["lon"]
    hero_lat = hero["position"]["lat"]

    town_halls: list[tuple[float, str, str, float, float]] = []
    churches: list[tuple[float, str, str, float, float]] = []

    for el in elements:
        tags = el.get("tags", {})
        amenity = tags.get("amenity")
        building = tags.get("building")
        name = tags.get("name", "")
        if not name and amenity not in ("townhall", "place_of_worship"):
            continue

        if el.get("type") == "node" and "lat" in el and "lon" in el:
            lon, lat = float(el["lon"]), float(el["lat"])
            osm_id = f"node/{el['id']}"
        elif el.get("type") == "way":
            nds = [node_coords[n] for n in el.get("nodes", []) if n in node_coords]
            if not nds:
                continue
            lon = sum(p[0] for p in nds) / len(nds)
            lat = sum(p[1] for p in nds) / len(nds)
            osm_id = f"way/{el['id']}"
        else:
            continue

        dist_to_hero = haversine_m(lon, lat, hero_lon, hero_lat)
        low_name = name.lower()

        if amenity == "townhall" or "câmara municipal" in low_name or "paços do concelho" in low_name:
            town_halls.append((dist_to_hero, name or "Câmara Municipal", osm_id, lon, lat))
        elif (amenity == "place_of_worship" or building in ("church", "chapel")) and dist_to_hero > 65.0:
            # Exclude the monastery abbey church & its internal chapels so it is NEVER counted twice
            if (
                "mosteiro" not in low_name
                and "abadia" not in low_name
                and "santa maria de alcobaça" not in low_name
                and "relicário" not in low_name
            ):
                churches.append((dist_to_hero, name or "Igreja local", osm_id, lon, lat))

    # Deduplicate by proximity (within 35m)
    def dedup(items: list[tuple[float, str, str, float, float]]) -> list[tuple[float, str, str, float, float]]:
        items.sort(key=lambda x: (0 if x[1] and x[1] != "Igreja local" else 1, x[0]))
        kept: list[tuple[float, str, str, float, float]] = []
        for item in items:
            if all(haversine_m(item[3], item[4], k[3], k[4]) > 35.0 for k in kept):
                kept.append(item)
        return kept

    town_halls = dedup(town_halls)
    churches = dedup(churches)

    landmarks: list[dict[str, Any]] = [hero]

    # Slot 2: Town Hall. A curated slot keeps its id/copy but is anchored on the OSM feature.
    if town_halls and city_cfg.get("townHallSlot"):
        _, th_name, th_osm, th_lon, th_lat = town_halls[0]
        slot = dict(city_cfg["townHallSlot"])
        slot["position"] = {"lat": round(th_lat, 6), "lon": round(th_lon, 6)}
        slot["officialFeatureId"] = th_osm
        landmarks.append(slot)
    elif town_halls:
        _, th_name, th_osm, th_lon, th_lat = town_halls[0]
        landmarks.append(
            {
                "id": f"{city_cfg['cityId']}-town-hall",
                "slot": "town_hall",
                "type": "town_hall",
                "name": {"pt-PT": th_name, "en": f"{th_name} (Town Hall)"},
                "position": {"lat": round(th_lat, 6), "lon": round(th_lon, 6)},
                "bearingDeg": 0,
                "scaleM": [1, 1, 1],
                "footprintRadiusM": 22,
                "officialFeatureId": th_osm,
                "assetStatus": "STYLIZED_BLOCKOUT",
                "modelUrl": None,
                "info": {
                    "pt-PT": {
                        "title": th_name,
                        "description": "Edifício municipal (modelo blockout estilizado — aguarda modelo autoral)",
                    },
                    "en": {
                        "title": f"{th_name} (Town Hall)",
                        "description": "Municipal hall (stylized blockout — awaiting authored model)",
                    },
                },
                "showMarkerOnlyOnApproach": True,
                "openInfoOnlyOnClick": True,
                "approachRadiusM": 95,
            }
        )
    elif city_cfg.get("townHallSlot"):
        landmarks.append(dict(city_cfg["townHallSlot"]))

    # Slots 3 & 4: Two independent verified churches
    for idx, slot_name in enumerate(["church_a", "church_b"]):
        if idx < len(churches):
            _, ch_name, ch_osm, ch_lon, ch_lat = churches[idx]
            landmarks.append(
                {
                    "id": f"{city_cfg['cityId']}-{slot_name}",
                    "slot": slot_name,
                    "type": "church",
                    "name": {"pt-PT": ch_name, "en": ch_name},
                    "position": {"lat": round(ch_lat, 6), "lon": round(ch_lon, 6)},
                    "bearingDeg": 0,
                    "scaleM": [1, 1, 1],
                    "footprintRadiusM": 16,
                    "officialFeatureId": ch_osm,
                    "assetStatus": "STYLIZED_BLOCKOUT",
                    "modelUrl": None,
                    "info": {
                        "pt-PT": {
                            "title": ch_name,
                            "description": "Igreja verificada no OpenStreetMap (blockout estilizado — aguarda modelo autoral)",
                        },
                        "en": {
                            "title": ch_name,
                            "description": "Church verified in OpenStreetMap (stylized blockout — awaiting authored model)",
                        },
                    },
                    "showMarkerOnlyOnApproach": True,
                    "openInfoOnlyOnClick": True,
                    "approachRadiusM": 85,
                }
            )

    return landmarks


def _building_id(ref: str) -> str:
    # way/123 -> osm_way_123 ; relation/9#1 -> osm_relation_9_1 ; overture/abc -> ovt_abc
    if ref.startswith("overture/"):
        return "ovt_" + ref.split("/", 1)[1].replace("-", "")
    if ref.startswith("lidar/"):
        return "lid_" + ref.split("/", 1)[1]
    kind, rest = ref.split("/", 1)
    return f"osm_{kind}_{rest.replace('#', '_')}"


def _min_height_m(tags: dict[str, Any]) -> float:
    mh = parse_meters(tags.get("min_height"))
    if mh is not None:
        return max(0.0, mh)
    try:
        lvl = float(str(tags.get("building:min_level", "")).split(";")[0])
        return max(0.0, lvl * 3.0)
    except ValueError:
        return 0.0


def resolve_landmark_anchors(
    landmarks: list[dict[str, Any]],
    features: list[dict[str, Any]],
) -> None:
    """
    Landmarks are info anchors on REAL footprints (Phase 11): no excluded OSM ids, no procedural
    geometry. `buildingOsmIds` -> `buildingIds`; `anchorOsmId` (or the containing footprint)
    sets the marker position to that footprint's centroid.
    """
    from shapely.geometry import Point

    by_ref = {f["osmRef"]: f for f in features}
    for lm in landmarks:
        refs = list(lm.pop("buildingOsmIds", None) or [])
        anchor_ref = lm.pop("anchorOsmId", None)
        off = lm.get("officialFeatureId")
        if not refs and isinstance(off, str) and off.startswith(("way/", "relation/")) and off in by_ref:
            refs = [off]
        if not refs:
            pt = Point(lm["position"]["lon"], lm["position"]["lat"])
            hit = next((f for f in features if f["kind"] == "building" and f["polygon"].contains(pt)), None)
            if hit is None:
                # OSM often maps a church as a node beside its building: take the nearest
                # footprint within ~20 m (degrees -> metres at this latitude).
                m_per_deg = 111319.5 * math.cos(math.radians(pt.y))
                near = [
                    (f["polygon"].distance(pt) * m_per_deg, f)
                    for f in features
                    if f["kind"] == "building" and f.get("footprintSource", "osm") == "osm"
                ]
                near = [n for n in near if n[0] <= 20.0]
                if near:
                    hit = min(near, key=lambda n: n[0])[1]
            if hit is not None:
                refs = [hit["osmRef"]]
        refs = [r for r in refs if r in by_ref]
        anchor = by_ref.get(anchor_ref) if anchor_ref else (by_ref[refs[0]] if refs else None)
        if anchor is not None:
            c = anchor["polygon"].representative_point() if not anchor["polygon"].contains(anchor["polygon"].centroid) else anchor["polygon"].centroid
            lm["position"] = {"lat": round(c.y, 6), "lon": round(c.x, 6)}
        lm["buildingIds"] = [_building_id(r) for r in refs]
        for legacy in ("excludedOsmIds", "scaleM", "bearingDeg", "footprintRadiusM"):
            lm.pop(legacy, None)
        lm["assetStatus"] = "REAL_FOOTPRINT"


def build_city_dataset(
    city_cfg: dict[str, Any],
    raw_aoi: dict[str, Any],
    out_root: Path,
    raw_regional: dict[str, Any] | None = None,
    overture_path: Path | None = None,
    lidar_gap_fill: bool = True,
) -> dict[str, Any]:
    city_id = city_cfg["cityId"]
    city_dir = out_root / city_id
    chunks_dir = city_dir / "chunks"
    chunks_dir.mkdir(parents=True, exist_ok=True)
    for stale in chunks_dir.glob("*.json"):
        stale.unlink()  # chunk set changes with the AOI; never leave orphaned chunks behind

    elements = raw_aoi.get("elements", [])
    node_coords: dict[int, tuple[float, float]] = {}
    for el in elements:
        if el.get("type") == "node" and "lat" in el and "lon" in el:
            node_coords[el["id"]] = (float(el["lon"]), float(el["lat"]))

    origin_lat = city_cfg["mapOrigin"]["lat"]
    origin_lon = city_cfg["mapOrigin"]["lon"]
    cos_lat = math.cos(math.radians(origin_lat))
    m_per_lat = 111319.5
    m_per_lon = 111319.5 * cos_lat
    chunk_size_m = float(city_cfg.get("chunkSizeM", 100))

    landmarks = discover_osm_landmarks(city_cfg, elements, node_coords)

    # Exact building footprints: ways + multipolygon relations + building:part, no exclusions.
    features, footprint_stats = extract_osm_buildings(elements, node_coords, origin_lon, origin_lat)
    for f in features:
        f.setdefault("footprintSource", "osm")
    overture_stats: dict[str, int] = {}
    if overture_path is not None and overture_path.exists():
        from import_overture import select_gap_fill

        osm_polys = [f["polygon"] for f in features if f["kind"] == "building"]
        added, overture_stats = select_gap_fill(overture_path, osm_polys, origin_lon, origin_lat)
        features.extend(added)

    # Last resort: buildings measured by DGT LiDAR (+ orthophoto vegetation mask) where
    # neither OSM nor Overture has a footprint.
    lidar_stats: dict[str, Any] = {}
    if lidar_gap_fill:
        from extract_lidar_buildings import extract_missing_buildings, fetch_orthophoto, lidar_bounds_3763

        dgt_root = Path(__file__).resolve().parent / "raw_downloads" / "dgt"
        bounds = lidar_bounds_3763(dgt_root)
        if bounds is not None:
            ortho = None
            try:
                ortho = fetch_orthophoto(bounds, dgt_root / "ortho" / "ortos2018_lidar_extent.tif")
            except Exception as exc:  # network optional: fall back to height-only
                print(f"  orthophoto unavailable ({exc}); LiDAR gap-fill without vegetation mask")
            lidar_added, lidar_stats = extract_missing_buildings(
                dgt_root, ortho, [f["polygon"] for f in features]
            )
            features.extend(lidar_added)
            print(f"  LiDAR gap-fill: {lidar_stats.get('lidarAdded', 0)} buildings")

    resolve_landmark_anchors(landmarks, features)
    if city_id == "alcobaca":
        # Site cameras, model associations and bilingual copy curated alongside CardModel.ts.
        # Keep the automatically resolved monastery complex and town hall.
        sites = json.loads(Path(__file__).with_name("alcobaca_sites.json").read_text(encoding="utf8"))
        landmarks = [lm for lm in landmarks if lm["slot"] in ("hero", "town_hall")] + sites
    hero_lm = landmarks[0]

    # Build pedestrian graph first
    walk_graph = build_pedestrian_graph(
        city_id=city_id,
        elements=elements,
        hero_lon=hero_lm["position"]["lon"],
        hero_lat=hero_lm["position"]["lat"],
        start_hint_lon=city_cfg["walkStartHint"]["lon"],
        start_hint_lat=city_cfg["walkStartHint"]["lat"],
    )

    # Extract buildings (ways with closed rings)
    chunk_buildings: dict[str, list[dict[str, Any]]] = defaultdict(list)
    chunk_trees: dict[str, list[dict[str, Any]]] = defaultdict(list)
    all_buildings: list[dict[str, Any]] = []
    all_trees: list[dict[str, Any]] = []

    park_centroids: list[tuple[float, float, str]] = []

    for el in elements:
        etype = el.get("type")
        tags = el.get("tags", {})

        if etype == "node" and tags.get("natural") == "tree" and "lat" in el and "lon" in el:
            lon, lat = float(el["lon"]), float(el["lat"])
            cx = math.floor(((lon - origin_lon) * m_per_lon) / chunk_size_m)
            cy = math.floor(((lat - origin_lat) * m_per_lat) / chunk_size_m)
            cid = f"c_{cx}_{cy}"
            h = stable_hash_int(f"node/{el['id']}")
            species_list = ["olive", "cypress", "plane", "oak", "pine"]
            tree = {
                "id": f"osm_node_{el['id']}",
                "position": [round(lon, 7), round(lat, 7)],
                "species": species_list[h % len(species_list)],
                "heightM": round(5.5 + (h % 5) * 1.1, 2),
                "canopyRadiusM": round(2.2 + (h % 4) * 0.65, 2),
                "chunkId": cid,
                "source": "measured",
            }
            chunk_trees[cid].append(tree)
            all_trees.append(tree)
            continue

        if etype != "way":
            continue
        if tags.get("leisure") in ("park", "garden"):
            nds = el.get("nodes", [])
            coords = [[node_coords[n][0], node_coords[n][1]] for n in nds if n in node_coords]
            if len(coords) < 4:
                continue
            (clon, clat), area = polygon_centroid_and_area_m2(coords, origin_lat)
            if area > 80:
                park_centroids.append((clon, clat, f"way/{el['id']}"))
            continue

    # Building records from exact footprints. Parents whose building:part children cover most
    # of them are kept only in the footprint overlay (parts carry the 3D geometry).
    footprint_only: list[dict[str, Any]] = []
    for f in features:
        poly = f["polygon"]
        tags = f["tags"]
        b_id = _building_id(f["osmRef"])
        c = poly.centroid if poly.contains(poly.centroid) else poly.representative_point()
        clon, clat = c.x, c.y
        cx = math.floor(((clon - origin_lon) * m_per_lon) / chunk_size_m)
        cy = math.floor(((clat - origin_lat) * m_per_lat) / chunk_size_m)
        cid = f"c_{cx}_{cy}"
        attrs = infer_building_attributes(f["osmRef"], tags, f["areaM2"])
        rings = polygon_to_rings(poly, origin_lat)
        if not rings:
            continue
        min_h = _min_height_m(tags)
        height = attrs["heightM"]
        if min_h > 0 and height <= min_h + 0.5:
            height = round(min_h + 3.0, 2)
        b_rec = {
            "id": b_id,
            "footprint": rings,
            "centroid": [round(clon, 7), round(clat, 7)],
            "heightM": height,
            "heightSource": attrs["heightSource"],
            "heightFromTag": parse_meters(tags.get("height")) is not None,
            "minHeightM": round(min_h, 2),
            "groundElevationM": 0.0,
            "elevationSource": "estimated",
            "floors": attrs["floors"],
            "roofType": attrs["roofType"],
            "roofPitchDeg": attrs["roofPitchDeg"],
            "roofColor": attrs["roofColor"],
            "facadeColor": attrs["facadeColor"],
            "materialVariant": attrs["materialVariant"],
            "isLandmark": False,
            "landmarkId": None,
            "chunkId": cid,
            "sourceRefs": [f["osmRef"]],
            "name": tags.get("name"),
            "footprintSource": f.get("footprintSource", "osm"),
            "osmType": f["osmType"],
            "partOf": _building_id(f["partOf"]) if f.get("partOf") else None,
            "areaM2": round(f["areaM2"], 1),
        }
        if f["kind"] == "building" and not f.get("renderParent", True):
            footprint_only.append(b_rec)
            continue
        chunk_buildings[cid].append(b_rec)
        all_buildings.append(b_rec)

    for lm in landmarks:
        for bid in lm.get("buildingIds", []):
            for b in all_buildings:
                if b["id"] == bid:
                    b["isLandmark"] = True
                    b["landmarkId"] = lm["id"]

    # Supplement genuine OSM parks/gardens with deterministic cut-paper trees if OSM lacks individual tree nodes
    for p_idx, (plon, plat, p_osm) in enumerate(park_centroids):
        h = stable_hash_int(p_osm)
        for k in range(3):
            angle = ((h + k * 127) % 360) * math.pi / 180.0
            rad = 4.0 + (k * 3.5)
            tlon = plon + (math.cos(angle) * rad) / m_per_lon
            tlat = plat + (math.sin(angle) * rad) / m_per_lat
            cx = math.floor(((tlon - origin_lon) * m_per_lon) / chunk_size_m)
            cy = math.floor(((tlat - origin_lat) * m_per_lat) / chunk_size_m)
            cid = f"c_{cx}_{cy}"
            species_list = ["olive", "cypress", "plane", "oak"]
            tree = {
                "id": f"park_tree_{p_idx}_{k}",
                "position": [round(tlon, 7), round(tlat, 7)],
                "species": species_list[(h + k) % len(species_list)],
                "heightM": round(6.0 + ((h + k) % 4) * 1.1, 2),
                "canopyRadiusM": round(2.6 + ((h + k) % 3) * 0.6, 2),
                "chunkId": cid,
                "source": "derived",
            }
            chunk_trees[cid].append(tree)
            all_trees.append(tree)

    # Write chunk files and chunk index
    all_cids = sorted(set(chunk_buildings.keys()) | set(chunk_trees.keys()))
    chunk_index_entries: list[dict[str, Any]] = []

    for cid in all_cids:
        b_list = chunk_buildings.get(cid, [])
        t_list = chunk_trees.get(cid, [])
        lons = [b["centroid"][0] for b in b_list] + [t["position"][0] for t in t_list]
        lats = [b["centroid"][1] for b in b_list] + [t["position"][1] for t in t_list]
        if not lons:
            continue
        min_lon, max_lon = min(lons), max(lons)
        min_lat, max_lat = min(lats), max(lats)
        center = [round((min_lon + max_lon) * 0.5, 7), round((min_lat + max_lat) * 0.5, 7)]
        bounds = [round(min_lon, 7), round(min_lat, 7), round(max_lon, 7), round(max_lat, 7)]

        chunk_payload = {
            "schemaVersion": "1.0.0",
            "cityId": city_id,
            "chunkId": cid,
            "bounds": bounds,
            "center": center,
            "buildings": b_list,
            "trees": t_list,
        }
        (chunks_dir / f"{cid}.json").write_text(
            json.dumps(chunk_payload, separators=(",", ":"), ensure_ascii=False),
            encoding="utf-8",
        )
        chunk_index_entries.append(
            {
                "chunkId": cid,
                "url": f"/city-data/{city_id}/chunks/{cid}.json",
                "bounds": bounds,
                "center": center,
                "buildingCount": len(b_list),
                "treeCount": len(t_list),
            }
        )

    chunk_index = {
        "schemaVersion": "1.0.0",
        "cityId": city_id,
        "chunkSizeM": chunk_size_m,
        "chunks": chunk_index_entries,
    }
    (city_dir / "chunk_index.json").write_text(
        json.dumps(chunk_index, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    (city_dir / "pedestrian_graph.json").write_text(
        json.dumps(walk_graph, separators=(",", ":"), ensure_ascii=False), encoding="utf-8"
    )

    landmark_manifest = {
        "schemaVersion": "1.0.0",
        "cityId": city_id,
        "landmarks": landmarks,
    }
    (city_dir / "landmarks.json").write_text(
        json.dumps(landmark_manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    # Export original OSM building footprints GeoJSON for ?debug=true spatial alignment verification
    osm_footprint_features = []
    for b in all_buildings + footprint_only:
        rings = []
        for ring in b["footprint"]:
            closed = list(ring)
            if closed and closed[0] != closed[-1]:
                closed.append(closed[0])
            rings.append(closed)
        osm_footprint_features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": b["id"],
                    "chunkId": b["chunkId"],
                    "heightM": b["heightM"],
                    "heightSource": b["heightSource"],
                    "footprintSource": b["footprintSource"],
                    "rendered": b in all_buildings,
                },
                "geometry": {"type": "Polygon", "coordinates": rings},
            }
        )
    (city_dir / "footprints.geojson").write_text(
        json.dumps(
            {"type": "FeatureCollection", "features": osm_footprint_features},
            separators=(",", ":"),
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    regional_overlay_url: str | None = None
    if raw_regional is not None:
        build_oeste_regional_geojson(raw_regional, city_dir / "regional_oeste.geojson")
        regional_overlay_url = f"/city-data/{city_id}/regional_oeste.geojson"

    now_iso = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    s, w, n, e = city_cfg["bbox"]
    manifest = {
        "schemaVersion": "1.0.0",
        "cityId": city_id,
        "cityName": city_cfg["cityName"],
        "regionalLabel": city_cfg["regionalLabel"],
        "countryCode": "PT",
        "isSyntheticSample": False,
        "dataDisclaimer": {
            "pt-PT": "Interpretação 3D estilizada baseada em dados OpenStreetMap (ODbL); alturas sem registo oficial são estimadas.",
            "en": "Stylized 3D interpretation based on OpenStreetMap (ODbL) data; unmeasured building heights are estimated.",
        },
        "bounds": [w, s, e, n],
        "regionalBounds": city_cfg["regionalBounds"],
        "sourceCrs": "EPSG:4326",
        "mapOrigin": city_cfg["mapOrigin"],
        "regionalCamera": city_cfg["regionalCamera"],
        "cityEntryCamera": city_cfg["cityEntryCamera"],
        "geographyVersion": f"osm-{now_iso}",
        "acquiredAt": now_iso,
        "chunkIndexUrl": f"/city-data/{city_id}/chunk_index.json",
        "walkGraphUrl": f"/city-data/{city_id}/pedestrian_graph.json",
        "landmarkManifestUrl": f"/city-data/{city_id}/landmarks.json",
        "osmFootprintsUrl": f"/city-data/{city_id}/footprints.geojson",
        "regionalOverlayUrl": regional_overlay_url,
        "overridesUrl": f"/city-data/{city_id}/overrides.json",
        "sourceCredits": [
            {
                "name": "OpenStreetMap contributors",
                "url": "https://www.openstreetmap.org/copyright",
                "license": "ODbL",
                "acquiredAt": now_iso,
                "usageRightsVerified": False,
                "notes": "Building footprints, pedestrian ways, parks, and municipal boundary extracted via Overpass API.",
            },
            {
                "name": "Direção-Geral do Território (DGT)",
                "url": "https://www.dgterritorio.gov.pt/dados-abertos",
                "license": "CC BY 4.0 (verify per dataset)",
                "acquiredAt": None,
                "usageRightsVerified": False,
                "notes": "Pipeline ready for EPSG:3763 LiDAR DTM/DSM elevation integration via tools/geo/import_terrain.py.",
            },
            {
                "name": "Património Cultural — Mosteiro de Alcobaça",
                "url": "https://imovel.patrimoniocultural.gov.pt/detalhes.php?code=70185",
                "license": "Public heritage reference (images not redistributed)",
                "acquiredAt": now_iso,
                "usageRightsVerified": False,
                "notes": "Architectural proportion reference only.",
            },
        ],
        "stats": {
            "buildingCount": len(all_buildings),
            "walkNodeCount": len(walk_graph["nodes"]),
            "walkEdgeCount": len(walk_graph["edges"]),
            "treeCount": len(all_trees),
            "chunkCount": len(chunk_index_entries),
            "osmBuildingCount": sum(1 for b in all_buildings if b["footprintSource"] == "osm"),
            "overtureBuildingCount": sum(1 for b in all_buildings if b["footprintSource"] == "overture"),
            "lidarBuildingCount": sum(1 for b in all_buildings if b["footprintSource"] == "lidar"),
            "footprintOnlyParents": len(footprint_only),
        },
    }
    if overture_stats:
        manifest["sourceCredits"].append(
            {
                "name": "Overture Maps Foundation — Buildings",
                "url": "https://docs.overturemaps.org/attribution/",
                "license": "ODbL (OSM-derived) / CDLA-Permissive-2.0 (ML-derived)",
                "acquiredAt": now_iso,
                "usageRightsVerified": False,
                "notes": "Used only for buildings missing from OpenStreetMap (gap-fill, non-overlapping).",
            }
        )
    if lidar_stats.get("lidarAdded"):
        manifest["sourceCredits"].append(
            {
                "name": "Direção-Geral do Território (DGT) — LiDAR MDS/MDT 2 m and Ortos 2018",
                "url": "https://www.dgterritorio.gov.pt/dados-abertos",
                "license": "CC BY 4.0 (verify per dataset)",
                "acquiredAt": now_iso,
                "usageRightsVerified": False,
                "notes": "Footprints of buildings missing from OSM and Overture, measured from the LiDAR "
                "surface model. The orthophoto informs vegetation, tile colours and public space details.",
            }
        )
    (city_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    # Seed empty city overrides file if not present
    overrides_path = city_dir / "overrides.json"
    if not overrides_path.exists():
        overrides_path.write_text(
            json.dumps(
                {
                    "schemaVersion": "1.0.0",
                    "cityId": city_id,
                    "updatedAt": now_iso,
                    "overrides": {},
                },
                indent=2,
            ),
            encoding="utf-8",
        )

    qa = generate_qa_report(city_dir, manifest, all_buildings, all_trees, walk_graph, landmarks)
    qa["footprints"] = {**footprint_stats, **overture_stats, "lidarGapFill": lidar_stats}
    (city_dir / "data_quality_report.json").write_text(
        json.dumps(qa, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return qa
