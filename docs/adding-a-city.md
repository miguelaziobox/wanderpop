# Adding Another City to WanderPop

Start with [the city playbook](CITY_PLAYBOOK.md). These historical notes cover basic registration only. Local models, scripts and cameras require city-specific review. Verify editor features before relying on them.

1. **Add a city entry in `tools/geo/run_pipeline.py`** with:
   - `cityId`, `cityName`, `regionalLabel`
   - `bbox` (`south, west, north, east` in WGS84)
   - `mapOrigin`, `regionalCamera`, `cityEntryCamera`, `walkStartHint`
   - `heroLandmark` (verified coordinates, localized title/description, cameraFocus)
2. **Run the GIS pipeline:**
   ```bash
   python tools/geo/run_pipeline.py --city <your_city_id>
   ```
   This extracts real OSM footprints, walkable pedestrian ways (excluding motorways/private ways), trees, and landmarks, splits them into ~100m spatial chunks under `public/city-data/<your_city_id>/`, and writes `data_quality_report.json`.
3. **Optional DGT LiDAR / DTM heights (Portugal):**
   Place official DGT EPSG:3763 GeoTIFFs in `tools/geo/raw_downloads/dgt/` and run `python tools/geo/import_terrain.py` to derive measured relative building heights (`DSM - DTM`).
4. **Register the city in `src/app/config.ts` (`CITY_CATALOG`):**
   ```ts
   { id: 'your-city', label: 'Your City', manifestUrl: '/city-data/your-city/manifest.json' }
   ```
5. **Refine individual buildings:**
   Open `?city=your-city&debug=true`, Alt+Click any building to adjust floors, height, roof shape, or palette, and click **Export overrides** to save into `public/city-data/<your_city_id>/overrides.json`.
