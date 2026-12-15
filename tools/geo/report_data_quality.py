"""
report_data_quality.py — Generates a structured GIS QA & provenance report
for every generated city dataset.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any


def generate_qa_report(
    city_dir: Path,
    manifest: dict[str, Any],
    all_buildings: list[dict[str, Any]],
    all_trees: list[dict[str, Any]],
    walk_graph: dict[str, Any],
    landmarks: list[dict[str, Any]],
) -> dict[str, Any]:
    height_sources = Counter(b["heightSource"] for b in all_buildings)
    roof_types = Counter(b["roofType"] for b in all_buildings)
    highways = Counter(e["highway"] for e in walk_graph["edges"])

    # Compute guided route length
    node_map = {n["id"]: n for n in walk_graph["nodes"]}
    route_ids = walk_graph["guidedRouteNodeIds"]
    edge_len_map: dict[tuple[str, str], float] = {}
    for e in walk_graph["edges"]:
        edge_len_map[(e["from"], e["to"])] = e["lengthM"]
        edge_len_map[(e["to"], e["from"])] = e["lengthM"]

    guided_length_m = 0.0
    for i in range(len(route_ids) - 1):
        guided_length_m += edge_len_map.get((route_ids[i], route_ids[i + 1]), 0.0)

    report = {
        "schemaVersion": "1.0.0",
        "cityId": manifest["cityId"],
        "cityName": manifest["cityName"],
        "acquiredAt": manifest["acquiredAt"],
        "isSyntheticSample": manifest["isSyntheticSample"],
        "counts": {
            "buildings": len(all_buildings),
            "trees": len(all_trees),
            "walkNodes": len(walk_graph["nodes"]),
            "walkEdges": len(walk_graph["edges"]),
            "landmarks": len(landmarks),
        },
        "heightSourceBreakdown": dict(height_sources),
        "roofTypeBreakdown": dict(roof_types),
        "walkableHighwayTypes": dict(highways),
        "guidedRoute": {
            "nodeCount": len(route_ids),
            "lengthM": round(guided_length_m, 1),
            "entryNodeCoord": node_map.get(walk_graph["entryNodeId"]),
            "arrivalNodeCoord": node_map.get(walk_graph["heroArrivalNodeId"]),
        },
        "controlPoints": [
            {
                "id": lm["id"],
                "name": lm["name"]["pt-PT"],
                "slot": lm["slot"],
                "position": lm["position"],
                "assetStatus": lm["assetStatus"],
                "officialFeatureId": lm.get("officialFeatureId"),
            }
            for lm in landmarks
        ],
        "motorwayCheckPassed": not any("motorway" in h or "trunk" in h for h in highways),
        "provenance": manifest["sourceCredits"],
    }

    out_path = city_dir / "data_quality_report.json"
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report
