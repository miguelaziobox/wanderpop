"""
import_overture.py — Overture Maps building footprints used ONLY to fill buildings that
OpenStreetMap lacks (Phase 11).

Overture already contains OSM, so features whose sources are OpenStreetMap are ignored and
every remaining footprint must not overlap an OSM footprint (IoU < 0.20 and < 30 % of its own
area covered) to be added.

Licence: Overture buildings = ODbL (OSM-derived) + CDLA-Permissive-2.0 (ML-derived records).
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from shapely.geometry import Polygon, shape
from shapely.strtree import STRtree

from building_footprints import area_m2, iou, normalize_polygon

RAW_DIR = Path(__file__).resolve().parent / "raw_downloads"
MIN_FILL_AREA_M2 = 10.0
MAX_IOU = 0.20
MAX_COVERED_FRACTION = 0.30


def download_overture_buildings(city_id: str, bbox: tuple[float, float, float, float], force: bool = False) -> Path | None:
    """bbox = (south, west, north, east). Returns cached GeoJSON path, or None if unavailable."""
    out = RAW_DIR / f"{city_id}_overture_buildings.geojson"
    if out.exists() and not force:
        return out
    s, w, n, e = bbox
    cmd = [
        sys.executable,
        "-m",
        "overturemaps.cli",
        "download",
        f"--bbox={w},{s},{e},{n}",
        "-f",
        "geojson",
        "--type=building",
        "-o",
        str(out),
    ]
    print("[overture] downloading buildings:", " ".join(cmd[3:]))
    try:
        subprocess.run(cmd, check=True, timeout=900)
    except (subprocess.SubprocessError, FileNotFoundError) as exc:
        print(f"[overture] download failed ({exc}); continuing with OSM only")
        return None
    return out if out.exists() else None


def _sources_of(props: dict[str, Any]) -> list[str]:
    srcs = props.get("sources") or []
    if isinstance(srcs, str):
        try:
            srcs = json.loads(srcs)
        except json.JSONDecodeError:
            srcs = []
    return [str(s.get("dataset", "")) for s in srcs if isinstance(s, dict)]


def select_gap_fill(
    geojson_path: Path,
    osm_polygons: list[Polygon],
    origin_lon: float,
    origin_lat: float,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    data = json.loads(geojson_path.read_text(encoding="utf-8"))
    tree = STRtree(osm_polygons) if osm_polygons else None
    stats = {"overtureTotal": 0, "overtureOsmSourced": 0, "overtureOverlapsOsm": 0, "overtureTooSmall": 0, "overtureAdded": 0}
    added: list[dict[str, Any]] = []

    for feat in data.get("features", []):
        stats["overtureTotal"] += 1
        props = feat.get("properties") or {}
        datasets = _sources_of(props)
        if any("openstreetmap" in d.lower() for d in datasets):
            stats["overtureOsmSourced"] += 1
            continue
        geom = shape(feat["geometry"])
        polys = [geom] if isinstance(geom, Polygon) else list(getattr(geom, "geoms", []))
        for poly in polys:
            for p in normalize_polygon(poly, origin_lat):
                a = area_m2(p, origin_lon, origin_lat)
                if a < MIN_FILL_AREA_M2:
                    stats["overtureTooSmall"] += 1
                    continue
                overlaps = False
                if tree is not None:
                    for idx in tree.query(p):
                        o = osm_polygons[int(idx)]
                        inter = p.intersection(o).area
                        if inter <= 0:
                            continue
                        if iou(p, o) >= MAX_IOU or inter / p.area >= MAX_COVERED_FRACTION:
                            overlaps = True
                            break
                if overlaps:
                    stats["overtureOverlapsOsm"] += 1
                    continue
                height = props.get("height")
                floors = props.get("num_floors")
                added.append(
                    {
                        "osmRef": f"overture/{props.get('id') or feat.get('id')}",
                        "osmType": "overture",
                        "kind": "building",
                        "tags": {
                            "building": props.get("class") or props.get("subtype") or "yes",
                            **({"height": str(height)} if height else {}),
                            **({"building:levels": str(floors)} if floors else {}),
                        },
                        "polygon": p,
                        "areaM2": a,
                        "footprintSource": "overture",
                        "overtureDatasets": datasets,
                        "renderParent": True,
                    }
                )
                stats["overtureAdded"] += 1
    return added, stats
