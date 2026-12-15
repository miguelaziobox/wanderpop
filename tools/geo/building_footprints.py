"""
building_footprints.py — Exact building footprint extraction for WanderPop (Phase 11).

Turns raw Overpass JSON into validated building polygons that keep OSM's vertices
exactly (no simplification, no landmark exclusions):

  * ways tagged building=* / building:part=*
  * relations type=multipolygon tagged building=* / building:part=*  (outer + inner rings,
    so courtyards survive as holes)

Rings are written as OPEN [lon, lat] lists (first vertex not repeated), outer ring CCW,
holes CW — the format already used by chunk files.
"""
from __future__ import annotations

import math
from typing import Any, Iterable

from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.polygon import orient
from shapely.validation import make_valid

MIN_AREA_M2 = 4.0
DUPLICATE_VERTEX_M = 0.05


def _local_scale(origin_lat: float) -> tuple[float, float]:
    m_per_lat = 111319.5
    return m_per_lat * math.cos(math.radians(origin_lat)), m_per_lat


def stitch_rings(segments: list[list[int]]) -> list[list[int]]:
    """Join open node-id paths that share end nodes into closed rings (OSM multipolygon rule)."""
    pending = [list(s) for s in segments if len(s) >= 2]
    rings: list[list[int]] = []
    while pending:
        cur = pending.pop(0)
        progressed = True
        while cur[0] != cur[-1] and progressed:
            progressed = False
            for i, seg in enumerate(pending):
                if seg[0] == cur[-1]:
                    cur = cur + seg[1:]
                elif seg[-1] == cur[-1]:
                    cur = cur + list(reversed(seg))[1:]
                elif seg[-1] == cur[0]:
                    cur = seg + cur[1:]
                elif seg[0] == cur[0]:
                    cur = list(reversed(seg)) + cur[1:]
                else:
                    continue
                pending.pop(i)
                progressed = True
                break
        if cur[0] == cur[-1] and len(cur) >= 4:
            rings.append(cur)
    return rings


def _dedupe_ring(coords: list[tuple[float, float]], m_per_lon: float, m_per_lat: float) -> list[tuple[float, float]]:
    """Drop the closing vertex and consecutive vertices closer than 5 cm."""
    pts = list(coords)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    out: list[tuple[float, float]] = []
    for p in pts:
        if out:
            q = out[-1]
            if math.hypot((p[0] - q[0]) * m_per_lon, (p[1] - q[1]) * m_per_lat) < DUPLICATE_VERTEX_M:
                continue
        out.append(p)
    if len(out) > 1:
        a, b = out[0], out[-1]
        if math.hypot((a[0] - b[0]) * m_per_lon, (a[1] - b[1]) * m_per_lat) < DUPLICATE_VERTEX_M:
            out.pop()
    return out


def _to_metric(poly: Polygon, origin_lon: float, origin_lat: float) -> Polygon:
    m_per_lon, m_per_lat = _local_scale(origin_lat)

    def tf(ring: Iterable[tuple[float, float]]) -> list[tuple[float, float]]:
        return [((x - origin_lon) * m_per_lon, (y - origin_lat) * m_per_lat) for x, y in ring]

    return Polygon(tf(poly.exterior.coords), [tf(r.coords) for r in poly.interiors])


def normalize_polygon(poly: Polygon, origin_lat: float) -> list[Polygon]:
    """Repair invalid polygons without simplifying; returns CCW-outer / CW-hole parts."""
    if poly.is_empty:
        return []
    geom = poly if poly.is_valid else make_valid(poly)
    parts: list[Polygon] = []
    if isinstance(geom, Polygon):
        parts = [geom]
    elif isinstance(geom, MultiPolygon):
        parts = list(geom.geoms)
    elif hasattr(geom, "geoms"):
        parts = [g for g in geom.geoms if isinstance(g, Polygon)]
    return [orient(p, sign=1.0) for p in parts if not p.is_empty]


def polygon_to_rings(poly: Polygon, origin_lat: float) -> list[list[list[float]]]:
    m_per_lon, m_per_lat = _local_scale(origin_lat)
    rings: list[list[list[float]]] = []
    outer = _dedupe_ring(list(poly.exterior.coords), m_per_lon, m_per_lat)
    if len(outer) < 3:
        return []
    rings.append([[round(x, 7), round(y, 7)] for x, y in outer])
    for interior in poly.interiors:
        hole = _dedupe_ring(list(interior.coords), m_per_lon, m_per_lat)
        if len(hole) >= 3:
            rings.append([[round(x, 7), round(y, 7)] for x, y in hole])
    return rings


def area_m2(poly: Polygon, origin_lon: float, origin_lat: float) -> float:
    return _to_metric(poly, origin_lon, origin_lat).area


def extract_osm_buildings(
    elements: list[dict[str, Any]],
    node_coords: dict[int, tuple[float, float]],
    origin_lon: float,
    origin_lat: float,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """
    Returns (features, stats). Each feature:
      {osmRef, osmType, kind: 'building'|'part', tags, polygon (shapely, WGS84), areaM2}
    """
    ways: dict[int, dict[str, Any]] = {}
    for el in elements:
        if el.get("type") == "way":
            # Overpass returns full ways first and `out skel` copies later; keep the tagged one.
            prev = ways.get(el["id"])
            if prev is None or (not prev.get("tags") and el.get("tags")):
                ways[el["id"]] = el

    stats = {
        "osmWays": 0,
        "osmRelations": 0,
        "osmParts": 0,
        "repaired": 0,
        "droppedTiny": 0,
        "droppedUnclosed": 0,
    }
    feats: list[dict[str, Any]] = []

    def coords_of(node_ids: list[int]) -> list[tuple[float, float]] | None:
        pts = [node_coords.get(n) for n in node_ids]
        if any(p is None for p in pts):
            return None
        return [(p[0], p[1]) for p in pts]  # type: ignore[index]

    def emit(poly: Polygon, ref: str, otype: str, tags: dict[str, Any]) -> None:
        kind = "part" if "building:part" in tags and "building" not in tags else "building"
        fixed = normalize_polygon(poly, origin_lat)
        if len(fixed) != 1 or not poly.is_valid:
            stats["repaired"] += 1
        for k, p in enumerate(fixed):
            a = area_m2(p, origin_lon, origin_lat)
            if a < MIN_AREA_M2:
                stats["droppedTiny"] += 1
                continue
            feats.append(
                {
                    "osmRef": ref if len(fixed) == 1 else f"{ref}#{k}",
                    "osmType": otype,
                    "kind": kind,
                    "tags": tags,
                    "polygon": p,
                    "areaM2": a,
                }
            )

    def is_building(tags: dict[str, Any]) -> bool:
        b = tags.get("building")
        if b is not None and b != "no":
            return True
        bp = tags.get("building:part")
        return bp is not None and bp != "no"

    # Ways that are the outer ring of a building multipolygon are emitted via the relation
    # (with its holes); emitting the way too would double the building.
    relation_outer_way_ids: set[int] = set()
    for rel in elements:
        if rel.get("type") == "relation" and is_building(rel.get("tags") or {}):
            for m in rel.get("members", []):
                if m.get("type") == "way" and m.get("role") != "inner":
                    relation_outer_way_ids.add(m["ref"])

    for w in ways.values():
        tags = w.get("tags") or {}
        if not is_building(tags) or w["id"] in relation_outer_way_ids:
            continue
        nds = w.get("nodes", [])
        if len(nds) < 4 or nds[0] != nds[-1]:
            stats["droppedUnclosed"] += 1
            continue
        pts = coords_of(nds)
        if pts is None:
            stats["droppedUnclosed"] += 1
            continue
        if "building" in tags:
            stats["osmWays"] += 1
        else:
            stats["osmParts"] += 1
        emit(Polygon(pts), f"way/{w['id']}", "way", tags)

    for rel in elements:
        if rel.get("type") != "relation":
            continue
        tags = rel.get("tags") or {}
        if tags.get("type") not in ("multipolygon", None) or not is_building(tags):
            continue
        outer_segs: list[list[int]] = []
        inner_segs: list[list[int]] = []
        for m in rel.get("members", []):
            if m.get("type") != "way" or m["ref"] not in ways:
                continue
            nds = ways[m["ref"]].get("nodes", [])
            (inner_segs if m.get("role") == "inner" else outer_segs).append(nds)
        outers = [coords_of(r) for r in stitch_rings(outer_segs)]
        inners = [coords_of(r) for r in stitch_rings(inner_segs)]
        outer_polys = [Polygon(o) for o in outers if o]
        inner_polys = [Polygon(i) for i in inners if i]
        if not outer_polys:
            stats["droppedUnclosed"] += 1
            continue
        stats["osmRelations"] += 1
        for op in outer_polys:
            holes = [ip.exterior.coords for ip in inner_polys if op.contains(ip.representative_point())]
            emit(Polygon(op.exterior.coords, holes), f"relation/{rel['id']}", "relation", tags)

    # Assign building:part features to their parent building and decide whether the parent is
    # rendered (skip it when its parts cover most of it, so parts are not hidden inside it).
    buildings = [f for f in feats if f["kind"] == "building"]
    parts = [f for f in feats if f["kind"] == "part"]
    for part in parts:
        rp = part["polygon"].representative_point()
        parent = next((b for b in buildings if b["polygon"].contains(rp)), None)
        part["partOf"] = parent["osmRef"] if parent else None
        if parent is not None:
            parent.setdefault("_partsArea", 0.0)
            parent["_partsArea"] += part["areaM2"]
    for b in buildings:
        covered = b.pop("_partsArea", 0.0)
        b["renderParent"] = covered < 0.6 * b["areaM2"]

    return feats, stats


def iou(a: Polygon, b: Polygon) -> float:
    inter = a.intersection(b).area
    if inter <= 0:
        return 0.0
    return inter / a.union(b).area
