# WanderPop — Alcobaça | Phase 10.1: Real Terrain Activation & Performance Validation Report

**Date:** 11 December 2026  
**Repository:** `E:\_apps\WanderPop`  
**Automated Tests:** `npm.cmd test` — **17 / 17 passed** across 6 test files  
**Typecheck & Build:** `npm.cmd run typecheck` and `npm.cmd run build` passed with **0 errors**

---

## 1. Confirmed Real Portuguese DGT Terrain Data Imported & Activated

- **Source & License:** Official **Direção-Geral do Território (DGT)** Centro de Dados (`https://cdd.dgterritorio.gov.pt/dgt-fe`), **LiDAR Digital Elevation Models (CC BY 4.0)**.
- **Tiles Acquired & Imported (`EPSG:3763`, PT-TM06/ETRS89, `06-2024_v01`, `Float32`, `NoData = -999`):**
  - **4 × `MDT-2m` (ground DTM):** `MDT-2m-126287-06-2024_v01.tif`, `MDT-2m-126288-06-2024_v01.tif`, `MDT-2m-127287-06-2024_v01.tif`, `MDT-2m-127288-06-2024_v01.tif` (`tools/geo/raw_downloads/dgt/mdt/`)
  - **4 × `MDS-2m` (surface DSM):** `MDS-2m-126287-06-2024_v01.tif`, `MDS-2m-126288-06-2024_v01.tif`, `MDS-2m-127287-06-2024_v01.tif`, `MDS-2m-127288-06-2024_v01.tif` (`tools/geo/raw_downloads/dgt/mds/`)
- **Python GIS Stack Installed:** `rasterio 1.4.4`, `pyproj 3.7.2`, `numpy 2.4.6`, `shapely 2.2.0` (`tools/geo/requirements-geo.txt`).
- **Import Validation Output (`python tools/geo/import_terrain.py --city alcobaca`):**
  - `status`: `"OK"` | `crs`: `"EPSG:3763"` | `dtmTileCount`: `4` | `dsmTileCount`: `4`
  - **Mosteiro Origin Elevation:** `31.81 m` (Cascais 1938 datum)
  - **Real AOI Elevation Range:** **`18.69 m` to `117.98 m`** (`99.29 m` of real Alcobaça valley & hillside relief!)
  - **Terrain Grid (`terrain_grid.json`):** `20,115` valid samples (`8 m` step, 140 m padded around AOI), **`0` NoData samples**, linked via `terrainGridUrl` in `public/city-data/alcobaca/manifest.json`
  - **Buildings Grounded onto DTM:** **`301 / 301`** (`elevationSource: "measured"`, 75th-percentile footprint sampling + 2.2 m plinth skirt)
  - **Buildings Measured via `DSM - DTM`:** **`294 / 301`** (`heightSource: "measured"`, 40th-percentile inset roof sampling rejecting vegetation/antenna outliers)

---

## 2. Visual Grounding Fixes Implemented & Verified

Initial visual verification of the live DGT terrain revealed 4 integration issues that were immediately resolved and re-verified:
1. **Draped 3D Paper Street Network (`src/world/CityWorld.ts`):** Built two merged `BufferGeometry` meshes (`2` draw calls total) from the 1,533 OSM walkable road edges subdivided every ~6 m and draped onto `terrain.sampleElevationAtLocal(x, y)` (`+0.11 m` sandstone casing, `+0.16 m` cream paper road surface), keeping every street, footpath, and plaza crisp on top of the DGT terrain.
2. **Seamless Feathered Terrain Boundary (`src/materials/MaterialPalette.ts`, `src/world/TerrainMesh.ts`, `tools/geo/import_terrain.py`):** Padded `terrain_grid.json` 140 m outward so Town Hall (`Praça João de Deus Ramos`) sits well inside the terrain mesh, hid the vertical perimeter skirt, and added a 9% UV-border alpha feather (`smoothstep`) in `terrain_paper` so the 3D relief blends smoothly into the 2D paper map.
3. **Slope-Safe Building Grounding (`src/world/BuildingGenerator.ts`, `tools/geo/import_terrain.py`):** Extended building plinths 2.2 m downward (`depth: 2.48`, `translate(0, 0, -2.2)`) combined with 75th-percentile footprint elevation sampling so uphill facades never sink and downhill corners never float.
4. **Terrain-Grounded Trees & Landmarks (`src/world/TreeGenerator.ts`, `src/world/ChunkManager.ts`, `src/character/Traveler.ts`):** Trees, landmarks, the walking traveler, and instanced footprints all sample `terrain.sampleElevationAtLocal(x, y)` dynamically.

---

## 3. Root Cause of Earlier "20 FPS (50ms)" Report & Hardware GPU Benchmarks

- **Root Cause Fixed (`src/world/CityWorld.ts`):** When MapLibre was stationary (`REGIONAL_EXPLORE`, `LANDMARK_FOCUS`, or paused), `dtSec = Math.min(0.05, ...)` clamped idle gaps between repaints (`> 100 ms`) to `0.05s`, artificially computing `1 / 0.05 = 20 FPS (50ms)`. Excluding idle gaps (`rawDtMs >= 120ms`), adding `renderCpuMs` timing, and adding `?bench=true` (`Continuous FPS`) revealed the true GPU performance.
- **Hardware GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 SUPER (0x00002783) Direct3D11 vs_5_0 ps_5_0, D3D11)` (`1280×720`)
- **Console Errors / Failed Requests:** **0 / 0** (50 tracked requests; `/city-data/alcobaca/terrain_grid.json` & `/textures/packed_RGBA_shared_masks.png` HTTP 200)

| View (`?debug=true&bench=true`, Real DGT Active) | FPS (Frame Time) | CPU 3D | Draw Calls | Triangles | Chunks (Baked) | JS Heap |
|---|---|---|---|---|---|---|
| **Regional Map (`LOD 0`)** | **`60` (`16.6–16.7ms`)** | `0.39ms` | `0` | `0` | `0 (0)` | `24.0–39.1 MB` |
| **City Entry (`LOD 3`, Draped Streets + DGT Terrain ON)** | **`60` (`16.7ms`)** | **`1.56ms`** | **`65`** | `73,560` | `19 (0)` | `88.8 MB` |
| **Town Hall (`LOD 5`, Praça João de Deus Ramos)** | **`60` (`16.7ms`)** | **`1.47ms`** | **`105`** | `66,164` | `21 (0)` | `95.2 MB` |
| **Mosteiro (`LOD 5`, 5 baked chunks, 129/301 open)** | **`60` (`16.7ms`)** | **`3.38–3.81ms`** | **`448`** | `162,692` | `35 (5)` | `97.4–102 MB` |

*(Toggle matrix at identical camera poses confirmed the shared 512px packed RGBA shader adds only `~0.09–0.21 ms` CPU/GPU time and `0` draw calls, keeping every pose under the `< 500` draw-call target at a locked `60 FPS`.)*

---

## 4. Files Modified Across Phase 10.1

- `tools/geo/import_terrain.py`, `tools/geo/requirements-geo.txt`, `docs/dgt-terrain-guide.md`
- `public/city-data/alcobaca/terrain_grid.json` (generated from 4 official DGT `MDT-2m` tiles), `manifest.json`, `chunks/*.json`
- `src/schemas/citySchema.ts`, `src/app/config.ts`, `src/app/App.tsx`
- `src/materials/MaterialPalette.ts` (`terrain_paper` 2.5 m contour bands + 9% edge feather)
- `src/world/TerrainMesh.ts`, `src/world/BuildingGenerator.ts`, `src/world/TreeGenerator.ts`, `src/world/ChunkManager.ts`, `src/world/CityWorld.ts`
- `src/character/Traveler.ts`, `src/camera/JourneyStateMachine.ts`, `src/debug/PerformanceHUD.tsx`
- `tests/unit/terrainMesh.test.ts`

---

## 5. Remaining Minor Items

1. **Distant Northern Edge Road Ribbon:** Near the far northern boundary of the 140 m terrain padding (beyond Praça João de Deus Ramos), one short road edge briefly bridges slightly above the feathered terrain border. Extending the road-draping clip or sampling terrain elevation with the same fade alpha at the perimeter will make that distant edge invisible.
2. **Release Optimization & Next Landmarks:** KTX2/BasisU mask compression, real mid-range mobile device FPS profiling, and authoring verified models for the two independent churches (`Capela de N. Sra. do Desterro`, `Igreja da N. Sra. da Misericórdia`).
