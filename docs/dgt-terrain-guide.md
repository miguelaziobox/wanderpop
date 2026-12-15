# DGT Terrain & LiDAR Integration Guide (Portugal Continental)

WanderPop never invents synthetic terrain or building elevations. When official **Direção-Geral do Território (DGT)** elevation data is downloaded locally, `tools/geo/import_terrain.py` validates `EPSG:3763`, handles `Float32 / NoData = -999`, mosaics `1 km × 1 km` tiles, upgrades building base elevations (`groundElevationM`), computes outlier-filtered `DSM - DTM` building heights, generates `terrain_grid.json`, and links it in `manifest.json`.

## 1. Exact Alcobaça Pilot AOI & Intersecting 1 km × 1 km Tiles
- **WGS84 (`EPSG:4326`):** `south=39.5450, west=-8.9838, north=39.5522, east=-8.9734`
- **PT-TM06/ETRS89 (`EPSG:3763`, verified via `pyproj`):**
  - Southwest corner: `X = -73124.21 m`, `Y = -13339.37 m`
  - Northeast corner: `X = -72222.76 m`, `Y = -12548.37 m`
  - Mosteiro origin: `X = -72675.87 m`, `Y = -12944.53 m`
- **Intersecting DGT `1 km × 1 km` grid cells:**
  - `X(km) ∈ {-74, -73}`, `Y(km) ∈ {-14, -13}` (4 tiles total)

## 2. Official Source Datasets & Download Options
- **DGT Collaborative Data Distribution (CDD) Portal (free account required):**  
  https://cdd.dgterritorio.gov.pt/dgt-fe
- **DGT LiDAR / DEM Portal (CC BY 4.0):**  
  https://www.dgterritorio.gov.pt/descarregamento-de-dados-lidar-de-portugal-continental
- **Required Products (GeoTIFF, `EPSG:3763`, `Float32`, `NoData = -999`):**
  - **MDT-2m** (2 m bare-earth Digital Terrain Model — start here)
  - **MDS-2m** (2 m Digital Surface Model — optional/recommended for `DSM - DTM` building heights)

### Download Pathways
1. **Web Portal (`cdd.dgterritorio.gov.pt/dgt-fe`):** Sign in → **LiDAR - Digital Elevation Models** → select **MDT-2m** & **MDS-2m** → draw bbox over Alcobaça (`39.5450, -8.9838` to `39.5522, -8.9734`) → download GeoTIFF bundle.
2. **QGIS Plugin (`DGT CDD Downloader`):** Install from QGIS Plugin Manager, authenticate with your DGT CDD account, select Alcobaça AOI, and download `MDT-2m` / `MDS-2m`.

## 3. Automated Import Procedure
1. Python GIS stack (`rasterio`, `pyproj`, `numpy`, `shapely`) is configured in `tools/geo/requirements-geo.txt`:
   ```bash
   pip install -r tools/geo/requirements-geo.txt
   ```
2. Place downloaded `1 km × 1 km` GeoTIFF tiles into:
   - `tools/geo/raw_downloads/dgt/mdt/*.tif`
   - `tools/geo/raw_downloads/dgt/mds/*.tif`
3. Run the automated importer:
   ```bash
   python tools/geo/import_terrain.py --city alcobaca
   ```
4. Every updated building receives `elevationSource: "measured"` and outlier-filtered `heightSource: "measured"`, `public/city-data/alcobaca/terrain_grid.json` is generated, and `public/city-data/alcobaca/manifest.json` is automatically updated with `"terrainGridUrl": "/city-data/alcobaca/terrain_grid.json"`.
