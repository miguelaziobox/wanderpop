"""
run_pipeline.py — End-to-end OSM extraction & chunk compilation CLI for WanderPop.
Usage:
  python tools/geo/run_pipeline.py --city alcobaca
  python tools/geo/run_pipeline.py --city obidos
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from build_city_manifest import build_city_dataset
from import_osm import fetch_city_aoi, fetch_oeste_regional
from import_overture import download_overture_buildings
from import_terrain import run_terrain_import

CITY_CONFIGS = {
    "alcobaca": {
        "cityId": "alcobaca",
        "cityName": "Alcobaça",
        "regionalLabel": "Oeste",
        # Whole built-up urban area of Alcobaça (~2.6 x 3.3 km), Phase 11
        "bbox": (39.5350, -8.9950, 39.5650, -8.9650),
        "regionalBounds": [-9.35, 39.28, -8.65, 39.74],
        "mapOrigin": {"lat": 39.548594, "lon": -8.978628},
        "regionalCamera": {
            "center": {"lat": 39.525, "lon": -8.995},
            "zoom": 10.6,
            "pitch": 0,
            "bearing": 0,
        },
        "cityEntryCamera": {
            "center": {"lat": 39.54815, "lon": -8.98130},
            "zoom": 19.2,
            "pitch": 65,
            "bearing": 34,
        },
        "walkStartHint": {"lat": 39.54813, "lon": -8.98133},
        "heroLandmark": {
            "id": "mosteiro-alcobaca",
            "slot": "hero",
            "type": "monastery",
            "name": {"pt-PT": "Mosteiro de Alcobaça", "en": "Monastery of Alcobaça"},
            "position": {"lat": 39.548594, "lon": -8.978628},
            # Marker sits on the real abbey church; the complex is its real OSM footprints.
            "anchorOsmId": "way/1120306742",
            "buildingOsmIds": [
                "way/1120306742",
                "way/1120306744",
                "way/1120306745",
                "way/1120306746",
                "way/1120306747",
                "way/1120306748",
                "way/1120308229",
            ],
            "sourceReference": "https://imovel.patrimoniocultural.gov.pt/detalhes.php?code=70185",
            "officialFeatureId": "heritage:70185",
            "assetStatus": "REAL_FOOTPRINT",
            "modelUrl": None,
            "info": {
                "pt-PT": {
                    "title": "Mosteiro de Alcobaça",
                    "description": "Mosteiro cisterciense, Património Mundial da UNESCO",
                },
                "en": {
                    "title": "Monastery of Alcobaça",
                    "description": "Cistercian monastery, a UNESCO World Heritage Site",
                },
            },
            "showMarkerOnlyOnApproach": True,
            "openInfoOnlyOnClick": True,
            "approachRadiusM": 130,
            "cameraFocus": {
                "center": {"lat": 39.54845, "lon": -8.97895},
                "zoom": 18.1,
                "pitch": 60,
                "bearing": 52,
            },
        },
        "townHallSlot": {
            "id": "camara-municipal-alcobaca",
            "slot": "town_hall",
            "type": "town_hall",
            "name": {"pt-PT": "Câmara Municipal de Alcobaça", "en": "Alcobaça Town Hall"},
            "position": {"lat": 39.55219, "lon": -8.97655},
            "officialFeatureId": "praça:joao-de-deus-ramos",
            "assetStatus": "REAL_FOOTPRINT",
            "modelUrl": None,
            "info": {
                "pt-PT": {
                    "title": "Câmara Municipal de Alcobaça",
                    "description": "Paços do Concelho — Chalet de Oriol Pena (Praça João de Deus Ramos)",
                },
                "en": {
                    "title": "Alcobaça Town Hall",
                    "description": "Paços do Concelho — Chalet de Oriol Pena (Praça João de Deus Ramos)",
                },
            },
            "showMarkerOnlyOnApproach": True,
            "openInfoOnlyOnClick": True,
            "approachRadiusM": 135,
            "cameraFocus": {
                "center": {"lat": 39.55208, "lon": -8.97665},
                "zoom": 18.2,
                "pitch": 60,
                "bearing": 28,
            },
        },
    },
    "obidos": {
        "cityId": "obidos",
        "cityName": "Óbidos",
        "regionalLabel": "Oeste",
        "bbox": (39.3578, -9.1602, 39.3642, -9.1536),
        "regionalBounds": [-9.38, 39.22, -8.85, 39.52],
        "mapOrigin": {"lat": 39.3607, "lon": -9.1571},
        "regionalCamera": {
            "center": {"lat": 39.3607, "lon": -9.1571},
            "zoom": 11.2,
            "pitch": 0,
            "bearing": 0,
        },
        "cityEntryCamera": {
            "center": {"lat": 39.3602, "lon": -9.1574},
            "zoom": 17.5,
            "pitch": 58,
            "bearing": 24,
        },
        "walkStartHint": {"lat": 39.3592, "lon": -9.1578},
        "heroLandmark": {
            "id": "castelo-obidos",
            "slot": "hero",
            "type": "castle",
            "name": {"pt-PT": "Castelo de Óbidos", "en": "Castle of Óbidos"},
            "position": {"lat": 39.3632, "lon": -9.1570},
            "bearingDeg": 10,
            "scaleM": [1, 1, 1],
            "footprintRadiusM": 32,
            "sourceReference": "https://www.openstreetmap.org",
            "officialFeatureId": "osm:obidos-castle",
            "assetStatus": "STYLIZED_BLOCKOUT",
            "modelUrl": None,
            "info": {
                "pt-PT": {
                    "title": "Castelo de Óbidos",
                    "description": "Fortaleza medieval amuralhada no coração do Oeste (conjunto de teste multi-cidade)",
                },
                "en": {
                    "title": "Castle of Óbidos",
                    "description": "Walled medieval fortress in the Oeste region (multi-city test dataset)",
                },
            },
            "showMarkerOnlyOnApproach": True,
            "openInfoOnlyOnClick": True,
            "approachRadiusM": 130,
            "cameraFocus": {
                "center": {"lat": 39.3629, "lon": -9.1571},
                "zoom": 17.9,
                "pitch": 58,
                "bearing": 20,
            },
        },
    },
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Build WanderPop city geospatial chunks from OSM.")
    parser.add_argument("--city", choices=list(CITY_CONFIGS.keys()), default="alcobaca")
    parser.add_argument("--force", action="store_true", help="Force re-download from Overpass API")
    parser.add_argument("--no-overture", action="store_true", help="Skip Overture gap-fill (OSM only)")
    parser.add_argument(
        "--no-lidar-buildings", action="store_true", help="Skip LiDAR-measured gap-fill footprints"
    )
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parents[2]
    out_root = repo_root / "public" / "city-data"
    cfg = CITY_CONFIGS[args.city]

    raw_aoi = fetch_city_aoi(args.city, cfg["bbox"], force=args.force)
    raw_regional = fetch_oeste_regional(force=args.force) if args.city == "alcobaca" else None

    overture_path = None if args.no_overture else download_overture_buildings(args.city, cfg["bbox"], force=args.force)

    qa = build_city_dataset(
        cfg,
        raw_aoi,
        out_root,
        raw_regional=raw_regional,
        overture_path=overture_path,
        lidar_gap_fill=not args.no_lidar_buildings,
    )

    # Ground every footprint and measure heights from DGT LiDAR (DTM/DSM) when tiles exist.
    terrain = run_terrain_import(args.city, None, None)
    print("\n=== DGT LiDAR terrain / heights ===")
    print(json.dumps({k: v for k, v in terrain.items() if k != "missingTiles"}, indent=2))
    qa_path = out_root / args.city / "data_quality_report.json"
    qa_full = json.loads(qa_path.read_text(encoding="utf-8"))
    qa_full["lidar"] = {k: terrain.get(k) for k in ("status", "dtmTileCount", "lidar", "uncoveredNdsmAudit", "missingTiles")}
    qa_path.write_text(json.dumps(qa_full, indent=2, ensure_ascii=False), encoding="utf-8")
    print("Footprints:", json.dumps(qa.get("footprints"), indent=2))
    if terrain.get("missingTiles"):
        print("Missing DGT 2m tiles for full AOI coverage (MDT + MDS):", ", ".join(terrain["missingTiles"]))
    print("\n=== GIS Data Quality Summary ===")
    print(json.dumps(qa["counts"], indent=2))
    print("Guided route:", qa["guidedRoute"]["lengthM"], "m,", qa["guidedRoute"]["nodeCount"], "nodes")
    print("Motorway check passed:", qa["motorwayCheckPassed"])
    print("Landmarks discovered:", [cp["name"] for cp in qa["controlPoints"]])


if __name__ == "__main__":
    main()
