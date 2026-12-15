# WanderPop — Alcobaça | Phase 10.2: Visual Experience & Unfolding Presentation Report

**Date:** 11 December 2026  
**Repository:** `E:\_apps\WanderPop`  
**Automated Tests:** `npm.cmd test` — **17 / 17 passed** across 6 test files  
**Typecheck & Build:** `npm.cmd run typecheck` and `npm.cmd run build` passed with **0 errors**

---

## 1. Summary of Phase 10.2 Improvements

1. **Closer Aerial-Oblique Guided Camera & Traveler Framing (`CameraCoordinator.ts`, `CityWorld.ts`, `manifest.json`, `run_pipeline.py`):**
   - Tightened `cityEntryCamera` to `zoom: 18.65, pitch: 63°, bearing: 34°` and `recenterOnTraveler` to `zoom >= 18.55, pitch: 63°`.
   - Tightened `CITY_WALK` look-ahead from `22 m` to `14 m` ahead of the traveler with gentle oblique bearing anticipation (`pose.bearingDeg - 18`), keeping the walking traveler and unfolding facades framed inside the viewport at `1×` (`1.4 m/s`) speed while preserving free-drag interruption.
   - Routed the guided walk entry (`walkStartHint: 39.54813, -8.98133`) onto Alcobaça's dense historic rowhouse corridor (`c_-3_-1` → `c_-2_0` → Praça 25 de Abril, `282.4 m`) so buildings on both sides and real street trees unfold immediately upon entry.

2. **Visible Multi-Part Unfolding & Frustum Guard (`BuildingGenerator.ts`, `FoldScheduler.ts`, `CityWorld.ts`, `PerformanceHUD.tsx`):**
   - Split gable roofs into **two separate descending and tilting roof-slope halves** (`leftPivot` + `rightPivot`) plus triangular paper gable end-walls, cut-wood ridge beam, and chimney — making roof assembly unmistakably readable during `0.46 → 0.86` of the animation.
   - Slowed unfold duration to `2.45 s` with a `0.26 s` forward-wave stagger, tightened trigger radii (`38 m` buildings / `34 m` trees), tightened `preOpenBehindStart` (`34 m`, `dot < -0.15`), and added a real NDC frustum check (`isLocalPointInView`, `|ndc| <= 0.92`) so foreground buildings do not silently unfold off-screen.
   - Added a repeatable **`Demo Street (1×)`** debug button (`data-testid="debug-demo-street"`) that resets unfold state, sets `1×` (`1.4 m/s`), frames the close street view, pre-opens buildings behind, and triggers the sequential wave ahead.

3. **Streak-Free Layered Paper Terrain (`MaterialPalette.ts`, `TerrainMesh.ts`):**
   - Fixed the diagonal UV stretch (`vWpLocalPos.x + vWpLocalPos.z`) in `terrain_paper` by switching to **true two-octave horizontal planar sampling** (`vWpLocalPos.xz * 0.024` + rotated `0.061`) using the existing single 512px packed RGBA mask.
   - Added smooth elevation color progression (valley parchment `#EDE0C6` → sage-olive hillsides `#9DA781`) and crisp **3.0 m stepped cardboard contour risers** (`#9E8666`) with 9% UV-border alpha feathering — 0 extra textures, 0 extra geometry.

4. **Flush, Circular-Joined Draped 3D Paper Streets (`CityWorld.ts`):**
   - Seated draped 3D street casings (`+0.04 m`) and cream paper road surfaces (`+0.07 m`) flush onto the DGT surface with `polygonOffset` (`-2 / -3`), added **10-segment circular node joint discs** at every walkable node inside the same 2 merged geometries (`2` draw calls total), and clipped edges inside `terrain.getInnerBounds(85)` to eliminate angular gaps and perimeter bridges.

---

## 2. Verified 1× (`1.4 m/s`) Guided Sequence & Performance (`1280×720`)

- **Browser / GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 SUPER Direct3D11)` (`http://localhost:5173/?debug=true&bench=true`)
- **Elevation Source:** `DGT EPSG:3763 DTM/DSM measured` (`301 / 301` grounded, `294 / 301` LiDAR heights)
- **Console Errors / Failed Requests:** **0 / 0** (50 tracked requests)

| Stage (`Demo Street (1×)` at `1.4 m/s`) | FPS (Frame Time) | CPU 3D | Draw Calls | Triangles | Folds (Q/A) | Done / Skip | JS Heap |
|---|---|---|---|---|---|---|---|
| **Stage 1 (~0.7s):** Close oblique street, behind open, walls hinging up ahead | **`60` (`16.7ms`)** | `2.66ms` | **`117`** | `88,788` | `2 / 6` | `10 / 2` | `90.6 MB` |
| **Stage 2 (~1.7s):** 3+ houses unfolding ahead (walls + split roof halves tilting down + street trees) | **`60` (`16.7ms`)** | `2.68ms` | **`143`** | `92,508` | `0 / 8` | `10 / 2` | `114.4 MB` |
| **Stage 3 (~5.5s):** Traveler walking forward at `1×`; unfolded rowhouses remain built behind | **`60` (`16.7ms`)** | `3.12ms` | **`158`** | `99,160` | `0 / 0` | `18 / 0` | `101.0 MB` |
| **Stage 4 (~12.8s + 2× zoom-out):** Aerial view of completed street, streak-free stepped DGT terrain & circular-joined roads | **`60` (`16.7ms`)** | `2.83ms` | **`158`** | `99,208` | `0 / 0` | `18 / 0` | `93.6 MB` |

*(Note: Screen video `.mp4` capture is unavailable in the `webview_browser` automation tool; sequential key-stage PNG screenshots were captured and verified instead.)*

---

## 3. Files Modified in Phase 10.2

- `public/city-data/alcobaca/` (`manifest.json`, `pedestrian_graph.json`, `chunks/*.json`, `data_quality_report.json`) via `tools/geo/run_pipeline.py` & `import_terrain.py`
- `src/camera/CameraCoordinator.ts`
- `src/world/BuildingGenerator.ts`
- `src/world/FoldScheduler.ts`
- `src/world/TerrainMesh.ts`
- `src/world/CityWorld.ts`
- `src/materials/MaterialPalette.ts`
- `src/debug/PerformanceHUD.tsx`
- `src/app/App.tsx`

---

## 4. Minor Observations Remaining

1. **Brief 2D Marker Overlap in Stage 3:** The regional SVG marker stays centered at `mapOrigin` (Praça 25 de Abril) and fades out above zoom `14.2`, so when panning near the Mosteiro at low opacity/high zoom it should remain hidden (`opacity: 0` above zoom `15.2` already handles `15.2+`; verify `syncRegionalMarkerVisibility` doesn't leave it faintly visible around zoom `14.5`).
2. **Next Milestone:** Once you visually review and approve this `Demo Street (1×)` presentation in the browser (`?debug=true`), we are ready to proceed to modeling the remaining two independently verified churches (`Capela de N. Sra. do Desterro`, `Igreja da N. Sra. da Misericórdia`).
