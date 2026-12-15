# WanderPop — Alcobaça | Phase 9 Verification & Phase 10 Terrain Report

**Date:** 11 December 2026  
**Repository:** `E:\_apps\WanderPop`  
**Automated Tests:** `npm.cmd test` — **17 / 17 passed** across 6 test files (`geoTransform`, `chunkState`, `routeGraph`, `spatialAlignment`, `v3MaterialsAndTownHall`, `terrainMesh`)  
**Typecheck & Build:** `npm.cmd run typecheck` and `npm.cmd run build` passed with **0 errors**

---

## 1. Phase 9 Visual Verification Results

Live browser verification was executed on `http://localhost:5173/?debug=true` (`1280×720`) with **0 console errors** and **0 failed network requests** across 50 requests.

### Implemented & Visually Verified
- **Regional Map & Continuous Camera Transition:** Oeste regional layered-paper map (`LOD 0 · Regional Map`) with `Concelho de Alcobaça` paper cutout and slate-blue/cream/terracotta traveler marker transitions seamlessly (`0` hard cuts) into the 3D oblique city.
- **Street Unfolding at 1× Speed (`1.4 m/s`):** Introductory wave unfolds houses (hinging paper walls, descending terracotta roofs, laser-cut wood cornice tabs, shutters/balconies) and crossed-blade cut-paper trees ahead of the traveler while completed houses stay built behind.
- **Shared 512px Packed RGBA Material System:** `public/textures/packed_RGBA_shared_masks.png` loaded with `HTTP 200` as a linear (`NoColorSpace`) data texture. Live **Masks ON vs. OFF** comparison at the same camera confirmed visible paper fiber/wash breakup with `Masks ON` vs. flat uniform tints with `Masks OFF`, using **45 cached materials**, **5 shader program classes**, and **0 normal maps**.
- **Alcobaça Town Hall (`Chalet de Oriol Pena`):** Reconstructed from the 7 user photographs with pink walls, limestone base & entrance stairs, 3 steep asymmetric front gables with cream verge trims, 2 chimneys, and the cylindrical right-side turret with tall conical terracotta roof + finial at **Praça João de Deus Ramos** (distinct from the Mosteiro plaza).
- **Mosteiro de Alcobaça & Click-Only Card:** Correctly placed at Praça 25 de Abril with exact 7-way OSM footprint exclusion, discreet approach marker, and click-only info panel (`Mosteiro de Alcobaça` / `Mosteiro cisterciense, Património Mundial da UNESCO`).

### Partially Implemented / Missing
- **MP4 Video Recording:** Not supported by the automated `webview_browser` tool in this sandbox (only static PNG screenshots were captured; interactive walkthroughs were verified live frame-by-frame).
- **KTX2 Texture Compression:** Shared mask currently ships as a `512×512` PNG (`596 KB`); KTX2/BasisU transcoding remains an optional release optimization.
- **Two Verified Churches (`Capela de N. Sra. do Desterro`, `Igreja da N. Sra. da Misericórdia`):** Intentionally kept as clearly flagged stylized blockouts until dedicated photo surveys/models are approved.
- **Real DGT Elevation Rasters:** Not present on disk (see Section 2 below).

---

## 2. Phase 10: Real Terrain & LOD Integration

### DGT Elevation Data Availability
- **On-Disk Status:** **Absent** (`tools/geo/raw_downloads/dgt/` does not exist; `rasterio` and `pyproj` are not yet installed in Python `3.11.9`, only `numpy 2.4.6`).
- **Honest Behavior:** The app **never invents fake terrain elevations** and transparently reports `DGT rasters absent (flat datum 0.0m, no invented relief)` in the DEV HUD.
- **Exact Required Datasets & Acquisition (`docs/dgt-terrain-guide.md`):**
  - Portal: **DGT Collaborative Data Distribution (CDD)** — `https://cdd.dgterritorio.gov.pt/dgt-fe` (free account required)
  - Collection: **LiDAR - Digital Elevation Models** (`CC BY 4.0`, `EPSG:3763` PT-TM06/ETRS89)
  - Files: **MDT-2m** (`alcobaca_dtm.tif`) and **MDS-2m** (`alcobaca_dsm.tif`) covering `39.5450, -8.9838` to `39.5522, -8.9734`
  - Import command: `pip install -r tools/geo/requirements-geo.txt` → `python tools/geo/import_terrain.py --city alcobaca` (generates `terrain_grid.json`, updates `manifest.json` with `terrainGridUrl`, and tags buildings `elevationSource: "measured"` / `heightSource: "measured"`).

### Implemented Runtime Terrain & LOD System
- **`src/world/TerrainMesh.ts` (`LayeredPaperTerrain`):** Builds progressive stride-2 coarse (`LOD2`) and stride-1 fine (`LOD3/4/5`) terrain meshes plus a `cardboard_edge` perimeter skirt from validated `TerrainGridSchema` (`terrain_grid.json`), with bilinear `sampleElevationAtLocal(x, y)`, smooth zoom crossfade (`13.8 → 15.2`), `polygonOffset` to prevent MapLibre z-fighting, and full GPU `.dispose()`.
- **`src/materials/MaterialPalette.ts` (`terrain_paper` shader class):** Renders subtle 2.5m layered-paper elevation contour bands on the terrain mesh using the **existing single 512px packed RGBA mask** (zero heavy terrain textures).
- **Terrain-Aware Grounding:** `Traveler.ts` (`groundZ` on character + instanced footprints) and `CityWorld.ts` (landmark elevation grounding) sample `terrain.sampleElevationAtLocal(...)` every frame.
- **`src/geo/terrainLod.ts`:** 6-stage `TerrainLodCoordinator` (`LOD 0`–`LOD 5`) with `±0.18` zoom hysteresis.

---

## 3. Live Browser Performance Measurements (`http://localhost:5173/?debug=true`, 1280×720)

*(Measured under headless/webview browser rendering in this session — note `FPS` reflects software/sandboxed webview compositing; `Draw calls`, `Triangles`, `Heap`, and `0` errors/failures are exact.)*

| Camera Pose | LOD Band | Draw Calls | Triangles | Chunks (Baked) | JS Heap | FPS (Frame Time) |
|---|---|---|---|---|---|---|
| **Regional Map (`REGIONAL_EXPLORE`)** | `LOD 0 · Regional Map` | `0` | `0` | `0 (0)` | `26.1 MB` | `20 FPS (50.0ms)` |
| **City Entry — Masks ON (`1×` walk)** | `LOD 3 · Walkable City` | `37–40` | `3,288–3,692` | `19 (0)` | `53.5–57.4 MB` | `21–22 FPS (46.2–47.3ms)` |
| **City Entry — Masks OFF (A/B)** | `LOD 3 · Walkable City` | `62` | `9,680` | `19 (0)` | `56.9 MB` | `28 FPS (35.7ms)` |
| **Town Hall (`Praça João de Deus Ramos`)** | `LOD 5 · Landmark Focus` | `102` | `1,740` | `20 (0)` | `50.2 MB` | `20 FPS (50.0ms)` |
| **Mosteiro (`Praça 25 de Abril`)** | `LOD 5 · Landmark Focus` | `310–318` | `56,320–57,176` | `34 (4)` | `72.1–76.0 MB` | `20 FPS (49.4ms)` |

---

## 4. Files Modified / Added in Phase 10

- `src/world/TerrainMesh.ts` (new)
- `src/materials/MaterialPalette.ts` (`terrain_paper` shared shader class + `getTerrainPaperMaterial()`)
- `src/schemas/citySchema.ts` (`TerrainGridSchema` + `terrainGridUrl`)
- `src/character/Traveler.ts` (`groundZ` elevation grounding for character & footprints)
- `src/world/CityWorld.ts` (`LayeredPaperTerrain` integration, landmark/traveler grounding, `jsHeapMb` metric)
- `src/camera/JourneyStateMachine.ts` & `src/debug/PerformanceHUD.tsx` (`jsHeapMb` display)
- `tools/geo/import_terrain.py` (writes `terrainGridUrl` into `manifest.json`)
- `docs/dgt-terrain-guide.md` (updated with DGT CDD portal & `MDT-2m`/`MDS-2m` selection steps)
- `tests/unit/terrainMesh.test.ts` (new — 2 unit tests verifying bilinear sampling, LOD switching & disposal)

---

## 5. Remaining Tasks

1. Download official DGT `MDT-2m` (`alcobaca_dtm.tif`) and `MDS-2m` (`alcobaca_dsm.tif`) GeoTIFFs from `https://cdd.dgterritorio.gov.pt/dgt-fe` and run `python tools/geo/import_terrain.py --city alcobaca` to activate measured terrain relief and `DSM - DTM` building heights.
2. Perform a real-device desktop/mobile GPU profiling pass (and optional KTX2 mask transcoding).
3. Author verified architectural models for the two independent churches (`Capela de N. Sra. do Desterro`, `Igreja da N. Sra. da Misericórdia`) once photographic references are confirmed.
