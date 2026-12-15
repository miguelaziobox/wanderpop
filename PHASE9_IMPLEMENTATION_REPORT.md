# WanderPop — Alcobaça | Phase 9 (V3) Implementation Report

**Date:** 11 December 2026  
**Repository:** `E:\_apps\WanderPop`  
**Controlling Spec:** `WanderPop_ANTIGRAVITY_COMPLETE_V3/00_START_AND_PROMPTS/MASTER_ANTIGRAVITY_UPDATE_PROMPT_EN.md`  
**Status:** Stages A–E implemented, unit-tested (`15/15` passing), and verified in live WebGL browser (`0` console errors, `0` failed requests).

---

## 1. Completed Items

### A. Shared Lightweight Packed-RGBA Material System (`src/materials/MaterialPalette.ts`)
- Bundled the single **512×512** packed RGBA mask at `public/textures/packed_RGBA_shared_masks.png` (`596 KB` PNG, ~`1.33 MiB` GPU RGBA8 with mipmaps) and loaded it globally as a **linear data texture (`THREE.NoColorSpace`)** — never sRGB.
- **Zero unique per-building textures** and **0 normal maps** (`normalMapCount: 0`).
- Implemented **4 shared shader program classes** (`customProgramCacheKey`) via `onBeforeCompile`:
  1. `painted_paper`: Channel **R** (paper fibers) + Channel **G** (hand-painted wash) + Channel **B** (matte roughness breakup clamped to `[0.78, 1.0]`).
  2. `cardboard_edge`: Adds Channel **A** (corrugated cardboard edge cadence) **selectively** on exposed cut-edge plinth rims only — never blanketing walls.
  3. `light_wood`: Subtle fibrous grain for structural cornice rims, laser-cut tab joints, and cream trim.
  4. `terracotta_paper`: Hand-painted tonal breakup over terracotta roof tiles.
- Uses world-space deterministic UVs (`vWpLocalPos`) so adjacent buildings never repeat identical stain stamps, even after chunk-level static baking.
- Added a real-time **`512px RGBA masks` ON/OFF** toggle in `?debug=true` (`PerformanceHUD.tsx`) using a shared uniform (`uMaskEnabled`) for zero-recompilation A/B verification at identical camera poses.

### B. Polished Street Section & 6 Grammatical House Archetypes (`src/world/BuildingGenerator.ts`, `tools/geo/build_height_estimates.py`)
- Updated Alcobaça's 301 real OSM buildings to the V3 handmade pigment palette (`lime_white`, `ivory_warm`, `ochre_soft`, `terracotta_pink`, `pale_blue`, `sandstone_pale`) — all sharing the exact same 512px packed RGBA mask.
- Added deterministic classification for all **6 V3 house archetypes** (`A1_narrow`, `A2_standard`, `A3_shallow_wide`, `A4_deep`, `A5_corner`, `A6_civic_shopfront`), selective corrugated cardboard base seams, light-wood cornice rims with tab-joint teeth, and painted shutters (`shutter_blue`, `shutter_sage`) merged per material.
- Preserved all Phase 8 optimizations (exact `< 1mm` Mercator projection, `0.000m` wall hinge inverse, footprint-clipped roofs, chunk-level static baking, `1.4 m/s` default pace + `1×/4×/8×` toggle, and persistent `UnfoldStateStore`).

### C. Terrain LOD Hysteresis & Honest Elevation Reporting (`src/geo/terrainLod.ts`)
- Implemented 6-stage progressive `TerrainLodCoordinator` (`LOD 0 Regional` → `LOD 1 Municipal Approach` → `LOD 2 Raised Town` → `LOD 3 Walkable City` → `LOD 4 Close Details` → `LOD 5 Landmark Focus`) with `±0.18` zoom hysteresis to prevent flicker on rapid zoom.
- DEV HUD transparently reports `DGT rasters absent (flat datum 0.0m, no invented relief)` until official DGT EPSG:3763 GeoTIFFs are imported via `tools/geo/import_terrain.py`.

### D. Corrected Photographic Alcobaça Town Hall (`src/world/TownHallModel.ts`)
- Reconstructed **Câmara Municipal de Alcobaça (Paços do Concelho — Chalet de Oriol Pena)** directly from the 7 user photographs (`01_front_oblique.webp`–`07_alternate_facade.webp`), replacing the old generic blockout:
  - Salmon/dusty pink painted paper walls (`#D98E80`) sharing the 512px packed RGBA mask.
  - Light limestone base plinth, cardboard cut-edge pad, and 5 front entrance steps.
  - **Three prominent steep asymmetric front gables** with cream verge bargeboards & finials + intersecting steep terracotta roofs + 2 slender pink chimneys.
  - **Prominent cylindrical right-side corner turret** (3 stories of cream-framed windows) capped with a **flared conical terracotta roof**, dormer oculus, and pale metal spire finial.
  - **7-stage foldable assembly rig:** `BASE → WALLS → GABLES → TURRET → ROOFS → CONE_SPIRE → DETAILS`.
  - Placed at **Praça João de Deus Ramos** (`lat: 39.55219, lon: -8.97655`, beside the roundabout and park — distinct from the Mosteiro plaza), with an **Inspect Town Hall** debug button in `?debug=true`.

---

## 2. Live Browser Verification & Performance Measurements (`1280×720`)

- **Network & Console:** `/textures/packed_RGBA_shared_masks.png` loaded with **HTTP 200**; **0 console errors**; **0 failed requests** across 50 requests.
- **Texture & Shader Budget:** `1` shared 512×512 RGBA8 linear mask (`~1.33 MiB` w/ mips) + `1` procedural 256×256 roof tile texture; **`0` normal maps**; **`4` shader program classes**; `44` cached lightweight material instances.

| Camera Pose | FPS / Frame Time | Draw Calls | Triangles | Chunks (Baked) | LOD Band |
|---|---|---|---|---|---|
| **Entry Street — Masks ON** | `60 FPS (16.7ms)` | `62` | `9,688` | `19 (0)` | `LOD 3 · Walkable City` |
| **Entry Street — Masks OFF** | `60 FPS (16.8ms)` | `62` | `9,696` | `19 (0)` | `LOD 3 · Walkable City` |
| **Town Hall (`Praça João de Deus Ramos`)** | `31 FPS` (mid-camera settle) | `102` | `1,724` | `20 (0)` | `LOD 4 · Close Details` |

- **Automated Tests (`npm test`):** **15 / 15 passed** (`520ms`) across 5 test files (`geoTransform`, `chunkState`, `routeGraph`, `spatialAlignment`, `v3MaterialsAndTownHall`).
- **Build & Typecheck:** `npm run typecheck` and `npm run build` passed cleanly (`~535 kB` gzipped app bundle).

---

## 3. Files Modified / Added

- `public/textures/packed_RGBA_shared_masks.png`
- `src/materials/MaterialPalette.ts`
- `src/world/BuildingGenerator.ts`
- `src/world/TownHallModel.ts` (new)
- `src/world/MosteiroModel.ts`
- `src/world/CityWorld.ts`
- `src/geo/terrainLod.ts` (new)
- `src/camera/JourneyStateMachine.ts`
- `src/debug/PerformanceHUD.tsx`
- `src/app/App.tsx`
- `tools/geo/build_height_estimates.py`, `tools/geo/run_pipeline.py`
- `tests/unit/v3MaterialsAndTownHall.test.ts` (new)
- `vite.config.ts` (watcher ignore glob for `WanderPop_*` reference folders)

---

## 4. Open / Blocked Items for Next Pass

1. **Real DGT Elevation Rasters:** Official DGT EPSG:3763 DTM/DSM GeoTIFFs (`alcobaca_dtm.tif`, `alcobaca_dsm.tif`) are not present locally; once placed in `tools/geo/raw_downloads/dgt/`, running `python tools/geo/import_terrain.py --city alcobaca` will replace the flat 0.0m datum with measured terrain and `DSM - DTM` building heights.
2. **Authored Hero GLBs & Two Churches:** The Town Hall and Mosteiro currently run as lightweight procedural Three.js hero assemblies (matching the real silhouette with zero DCC runtime dependencies); external Blender/Houdini GLBs and verified photo-based models for the two independent churches (`Capela de Nossa Senhora do Desterro`, `Igreja da Nossa Senhora da Misericórdia`) can drop directly into their existing `landmarks.json` slots.
3. **KTX2 Texture Transcoding & Physical Mobile Profiling:** Currently delivering `512×512` PNG linear mask; KTX2/BasisU transcoding and physical Android/iOS Safari frame-time profiling remain for release packaging.
