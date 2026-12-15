"""
import_osm.py — Polite OpenStreetMap Overpass extractor for WanderPop cities.
Fetches real building footprints, walkable streets, trees/parks, and landmarks
for a configured AOI, caching locally under tools/geo/raw_downloads/.
License of extracted data: OpenStreetMap contributors (ODbL).
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
]

RAW_DIR = Path(__file__).resolve().parent / "raw_downloads"


def query_overpass(ql: str, cache_name: str, force: bool = False) -> dict[str, Any]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = RAW_DIR / f"{cache_name}.json"
    if cache_path.exists() and not force:
        print(f"[import_osm] Using cached {cache_path.name}")
        return json.loads(cache_path.read_text(encoding="utf-8"))

    data_bytes = urllib.parse.urlencode({"data": ql}).encode("utf-8")
    last_err: Exception | None = None

    for endpoint in OVERPASS_ENDPOINTS:
        for attempt in range(2):
            try:
                print(f"[import_osm] Querying {endpoint} for {cache_name} (attempt {attempt + 1})...")
                req = urllib.request.Request(
                    endpoint,
                    data=data_bytes,
                    headers={
                        "User-Agent": "WanderPop-GeoPipeline/1.0 (+https://github.com/wanderpop)",
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                )
                with urllib.request.urlopen(req, timeout=90) as resp:
                    raw = resp.read().decode("utf-8")
                    parsed = json.loads(raw)
                    cache_path.write_text(json.dumps(parsed), encoding="utf-8")
                    print(f"[import_osm] Saved {len(parsed.get('elements', []))} elements -> {cache_path.name}")
                    return parsed
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                last_err = exc
                print(f"[import_osm] Endpoint {endpoint} failed: {exc}")
                time.sleep(2.5)

    raise RuntimeError(f"All Overpass endpoints failed for {cache_name}: {last_err}")


def fetch_city_aoi(city_id: str, bbox: tuple[float, float, float, float], force: bool = False) -> dict[str, Any]:
    """bbox = (south, west, north, east)"""
    s, w, n, e = bbox
    ql = f"""
[out:json][timeout:180];
(
  way["building"]({s},{w},{n},{e});
  relation["building"]({s},{w},{n},{e});
  way["building:part"]({s},{w},{n},{e});
  relation["building:part"]({s},{w},{n},{e});
  way["highway"]["highway"!~"motorway|motorway_link|trunk|trunk_link|proposed|construction"]({s},{w},{n},{e});
  node["natural"="tree"]({s},{w},{n},{e});
  way["leisure"~"park|garden"]({s},{w},{n},{e});
  node["amenity"~"place_of_worship|townhall"]({s},{w},{n},{e});
  way["amenity"~"place_of_worship|townhall"]({s},{w},{n},{e});
  way["historic"~"monastery|castle|church"]({s},{w},{n},{e});
);
out body;
>;
out skel qt;
"""
    return query_overpass(ql, f"{city_id}_aoi", force=force)


def fetch_oeste_regional(force: bool = False) -> dict[str, Any]:
    """Fetch Concelho de Alcobaça boundary and key Oeste towns for paper-map overlay."""
    ql = """
[out:json][timeout:45];
(
  relation["boundary"="administrative"]["admin_level"="7"]["name"="Alcobaça"](39.35,-9.20,39.75,-8.75);
  node["place"~"city|town|village"]["name"~"^(Alcobaça|Nazaré|São Martinho do Porto|Caldas da Rainha|Óbidos|Batalha|Porto de Mós|Aljubarrota|Rio Maior|Foz do Arelho)$"](39.25,-9.30,39.75,-8.70);
);
out body;
>;
out skel qt;
"""
    return query_overpass(ql, "oeste_regional", force=force)
