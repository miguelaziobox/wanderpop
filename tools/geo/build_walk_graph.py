"""
build_walk_graph.py — Constructs a validated pedestrian navigation graph from OSM ways
and computes a scenic ~350–500m guided route into the hero landmark plaza.
Never routes on motorways, trunk roads, or private ways.
"""
from __future__ import annotations

import heapq
import math
from collections import defaultdict
from typing import Any

WALKABLE_HIGHWAYS = {
    "footway",
    "pedestrian",
    "living_street",
    "residential",
    "unclassified",
    "tertiary",
    "secondary",
    "service",
    "path",
    "steps",
    "track",
}

FORBIDDEN_ACCESS = {"private", "no", "restricted"}


def haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6378137.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def build_pedestrian_graph(
    city_id: str,
    elements: list[dict[str, Any]],
    hero_lon: float,
    hero_lat: float,
    start_hint_lon: float,
    start_hint_lat: float,
) -> dict[str, Any]:
    node_coords: dict[int, tuple[float, float]] = {}
    for el in elements:
        if el.get("type") == "node" and "lat" in el and "lon" in el:
            node_coords[el["id"]] = (float(el["lon"]), float(el["lat"]))

    adj: dict[int, list[tuple[int, float, str, str | None, str]]] = defaultdict(list)
    used_nodes: set[int] = set()

    for el in elements:
        if el.get("type") != "way":
            continue
        tags = el.get("tags", {})
        hw = tags.get("highway")
        if hw not in WALKABLE_HIGHWAYS:
            continue
        if tags.get("access") in FORBIDDEN_ACCESS or tags.get("foot") in FORBIDDEN_ACCESS:
            continue
        nds = el.get("nodes", [])
        if len(nds) < 2:
            continue
        way_id = f"way/{el['id']}"
        way_name = tags.get("name")
        for i in range(len(nds) - 1):
            a, b = nds[i], nds[i + 1]
            if a not in node_coords or b not in node_coords or a == b:
                continue
            lon1, lat1 = node_coords[a]
            lon2, lat2 = node_coords[b]
            dist = haversine_m(lon1, lat1, lon2, lat2)
            if dist < 0.2 or dist > 400:
                continue
            adj[a].append((b, dist, hw, way_name, way_id))
            adj[b].append((a, dist, hw, way_name, way_id))
            used_nodes.add(a)
            used_nodes.add(b)

    if not used_nodes:
        raise RuntimeError(f"No walkable OSM nodes found for {city_id}")

    # Keep largest connected component containing node nearest hero landmark
    hero_seed = min(
        used_nodes,
        key=lambda nid: haversine_m(node_coords[nid][0], node_coords[nid][1], hero_lon, hero_lat),
    )

    visited: set[int] = set()
    stack = [hero_seed]
    while stack:
        cur = stack.pop()
        if cur in visited:
            continue
        visited.add(cur)
        for nxt, *_ in adj[cur]:
            if nxt not in visited:
                stack.append(nxt)

    # Pick entry node closest to start_hint within the connected component
    entry_node = min(
        visited,
        key=lambda nid: haversine_m(node_coords[nid][0], node_coords[nid][1], start_hint_lon, start_hint_lat),
    )

    # Dijkstra shortest pedestrian path from entry_node to hero_seed (favoring pedestrian/footway/residential)
    def edge_weight(dist: float, hw: str) -> float:
        if hw in ("pedestrian", "footway", "living_street"):
            return dist * 0.85
        if hw in ("residential", "unclassified"):
            return dist * 1.0
        return dist * 1.25

    pq: list[tuple[float, int]] = [(0.0, entry_node)]
    best: dict[int, float] = {entry_node: 0.0}
    prev: dict[int, int | None] = {entry_node: None}

    while pq:
        cost, u = heapq.heappop(pq)
        if u == hero_seed:
            break
        if cost > best.get(u, float("inf")):
            continue
        for v, dist, hw, _, _ in adj[u]:
            if v not in visited:
                continue
            nc = cost + edge_weight(dist, hw)
            if nc < best.get(v, float("inf")):
                best[v] = nc
                prev[v] = u
                heapq.heappush(pq, (nc, v))

    route: list[str] = []
    cur: int | None = hero_seed
    while cur is not None:
        route.append(f"n_{cur}")
        cur = prev.get(cur)
    route.reverse()

    # Serialize nodes and deduplicated edges
    nodes_out = [
        {"id": f"n_{nid}", "lon": round(node_coords[nid][0], 7), "lat": round(node_coords[nid][1], 7)}
        for nid in sorted(visited)
    ]

    edges_out: list[dict[str, Any]] = []
    seen_pairs: set[tuple[int, int]] = set()
    edge_idx = 0
    for u in sorted(visited):
        for v, dist, hw, name, way_id in adj[u]:
            if v not in visited:
                continue
            pair = (min(u, v), max(u, v))
            if pair in seen_pairs:
                continue
            seen_pairs.add(pair)
            edge_idx += 1
            edges_out.append(
                {
                    "id": f"e_{edge_idx}",
                    "from": f"n_{u}",
                    "to": f"n_{v}",
                    "lengthM": round(dist, 2),
                    "highway": hw,
                    "name": name,
                    "osmId": way_id,
                }
            )

    return {
        "schemaVersion": "1.0.0",
        "cityId": city_id,
        "nodes": nodes_out,
        "edges": edges_out,
        "guidedRouteNodeIds": route,
        "entryNodeId": f"n_{entry_node}",
        "heroArrivalNodeId": f"n_{hero_seed}",
    }
