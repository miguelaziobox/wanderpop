# WanderPop — Alcobaça | Phase 10.3: Final Technical Fixes & Artistic Prototype Report

**Date:** 11 December 2026  
**Repository:** `E:\_apps\WanderPop`  
**Automated Tests:** `npm.cmd test` — **20 / 20 passed** across 7 test files (including `phase10_3Regression.test.ts`)  
**Typecheck & Build:** `npm.cmd run typecheck` and `npm.cmd run build` passed with **0 errors**

---

## 1. Confirmed Bug Fixes & Camera Upgrade

### 1.1 Bug 1 — Single Traveler Representation Guaranteed (`travelerVisibility.ts`, `App.tsx`, `CityWorld.ts`)
- **Root Cause:** Previously, `.wp-regional-traveler-marker` only faded `opacity` without setting `display: none` or reacting to `journeyState` changes (`LANDMARK_FOCUS` / `CITY_WALK`), letting the 2D SVG pin linger in corners or overlap monuments during city inspection.
- **Fix:** Added pure state helper `computeTravelerVisibility(zoom, journeyState)` in `src/camera/travelerVisibility.ts`:
  - Returns `{ showRegional2d: false, regionalOpacity: 0, show3dTraveler: true }` unconditionally during `CITY_WALK`, `LANDMARK_FOCUS`, or `zoom >= 15.0`.
  - Smoothly crossfades only between `14.2 <= zoom < 15.0` during regional approach.
  - `src/app/App.tsx` applies `display: 'none'`, `visibility: 'hidden'`, `pointerEvents: 'none'`, and `aria-hidden="true"` when inactive, and re-syncs on `zoom`, `move`, `moveend`, and React `journeyState` updates.
- **Verification:**
  - `phase10_3Regression.test.ts`: verified regional (`showRegional2d=true`), `Demo Street` (`zoom=18.65` / `19.25`, `CITY_WALK` -> `showRegional2d=false`), and `LANDMARK_FOCUS` (`zoom=14.5` -> `showRegional2d=false`).
  - Live Chrome DOM check: in `Demo Street (1×)` (`CITY_WALK`), `.wp-regional-traveler-marker` reported `isVisible(): false` and `boundingBox: null` across both `2.0s` and `4.5s` frames with zero duplicate pins visible.

### 1.2 Bug 2 — Steep-Slope Road-to-Terrain Clipping Eliminated (`RoadDraper.ts`, `CityWorld.ts`)
- **Root Cause:** Roads previously subdivided edges at ~5.0m spacing and lifted quads only by endpoint center terrain samples (`+0.04m / +0.07m`), letting steep hillside cross-slopes and convex contour triangles poke through road ribbons.
- **Fix:** Extracted `buildDrapedRoadVertices()` into `src/world/RoadDraper.ts`:
  - Subdivides each road edge every **~2.2 m** (`Math.max(2, Math.ceil(len / 2.2))`).
  - Samples terrain elevation **independently at all 4 quad corners** (`z0L, z0R, z1L, z1R`) plus cross-section midpoints (`z0C, z1C`) and quad midpoint (`zMid`).
  - Applies adaptive convex-ridge clearance (`Math.max(zEndBump, midBump)`) on top of `0.12 m` casing / `0.17 m` surface base offsets, paired with `polygonOffset (-3 / -4)`, while keeping **only 2 merged draw calls total**.
- **Verification:**
  - `phase10_3Regression.test.ts`: verified every casing (`>= terrain + 0.119 m`) and road surface (`>= terrain + 0.169 m`) vertex on a 25% hillside with a sharp convex ridge bump.
  - Live Chrome screenshots (`step_4_shot_1_step3_demo_street_2s.png`, `step_6_shot_1_step4_demo_street_4_5s.png`): foreground sloped roads are completely continuous with zero dashed gaps.

### 1.3 Closer Cinematic Oblique Camera (`CameraCoordinator.ts`, `CityWorld.ts`, `App.tsx`, `manifest.json`, `run_pipeline.py`)
- Raised MapLibre `maxZoom` from `19.2` to `20.2`.
- Updated `cityEntryCamera` (`zoom: 19.2, pitch: 65°`), `frameDemoStreet` (`zoom: 19.25, pitch: 65°, bearing: bearingDeg - 24`), `recenterOnTraveler` (`zoom >= 19.15, pitch: 65°`), and `CITY_WALK` look-ahead (`9.5 m`, `bearingDeg - 24`) while retaining free orbit/zoom/drag release.
- Added `focusOnPrototypeHouse()` (`zoom: 19.85, pitch: 62°, bearing: -38°`) for close inspection of the prototype house.

---

## 2. Reusable Final-Quality Prototype House (`ArtisanHousePrototype.ts`)

- **Real OSM Footprint Selected:** `osm_way_530379450` (*Hostel Rossio Alcobaça* in `public/city-data/alcobaca/chunks/c_-3_-1.json`, `4` floors, `11.03 m` DGT LiDAR height, `groundElevationM: -1.15`, corner lot directly facing the `Demo Street (1×)` avenue).
- **Artisan Construction & Choreography:**
  - **Cardboard Core Layers (`cardboard_edge`):** 2.2m slope-safe corrugated cardboard plinth + stepped base pad + interior horizontal cardboard floor trays (`floors - 1`) visible while the walls unfold.
  - **Four Separate Hinged Wall Panels (`painted_paper` + `cardboard_edge`):** Street-front wall opens first (`0.10–0.34`), side walls follow (`0.145–0.43`), back wall closes last (`0.235–0.475`), each hinged along its own real OSM footprint edge with deterministic hand-cut edge micro-jitter (`±0.015–0.018 m`) and visible inner cardboard layer.
  - **Laser-Cut Light Plywood Structural Trims (`light_wood`):** Corner finger-joint lock-posts with alternating tabs and notched top cornice eave rails (`0.42–0.58`).
  - **Split Gables, Terracotta Roof Panels & Underside Rafters (`terracotta_paper` + `light_wood`):** Two hinged triangular paper gable end-walls (`0.46–0.62`) + two separate descending/tilting terracotta roof slopes carrying exposed underside light-plywood structural rafters and ridge docking tabs (`0.54–0.84`), crowned by a notched plywood ridge cap and stepped chimney (`0.76–0.90`).
  - **Modular Windows, Shutters, Front Door & Juliet Balconies (`0.72–1.00`):** Merged by material across all 4 facades (recessed wood lintels/sills/mullions, dark glass panes, deterministically canted shutters, paneled timber entrance doorway with limestone threshold step & transom, and upper-floor Juliet balconies with balusters and handrails).
- **Duration Tuning:** `FoldScheduler.ts` gives `osm_way_530379450` a `3.4 s` unfold duration so every phase reads clearly at `1×` (`1.4 m/s`).
- **Debug Controls Added:** `Artisan House (Unfold)`, `35%`, `65%`, `100%` buttons in `PerformanceHUD.tsx` + `window.__wanderpopBench.inspectPrototypeHouse(progress?)`.

---

## 3. Geometry, Texture Memory, Draw Calls & Live FPS Validation

Verified on `http://localhost:5173/?debug=true&bench=true` (`ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 SUPER Direct3D11)`, **0 console errors**, **0 failed requests** across 50 requests):

- **Texture Memory & Shaders:** `SharedMaterialLibrary` uses **1 shared `512×512` linear RGBA packed mask (`~1.33 MiB` w/ mips)** + `1` procedural `256×256` roof tile texture; **0 unique building textures**, **0 normal maps**, `5` compiled shader program classes.
- **Prototype Draw-Call & Triangle Overhead (`c_-3_-1` unbaked for inspection):**

| View / Stage | Mode / LOD | FPS (Frame Time) | CPU 3D | Draw Calls | Triangles | Folds (Q/A) | Done / Skip | JS Heap |
|---|---|---|---|---|---|---|---|---|
| **Demo Street `2.0s` (`1×`)** | `CITY_WALK` / LOD 4 | `30` *(step transition)* | `3.58ms` | **`40`** | `106,160` | `3 / 5` | `0 / 8` | `121.2 MB` |
| **Demo Street `4.5s` (`1×`)** | `CITY_WALK` / LOD 4 | **`60` (`16.7ms`)** | `2.49ms` | **`74`** | `110,304` | `0 / 0` | `8 / 2` | `124.4 MB` |
| **Artisan House `35%`** *(hinging walls & trays)* | `CITY_WALK` / LOD 4 | **`60` (`16.7ms`)** | `2.22ms` | **`74`** | `115,328` | `0 / 0` | `19 / 0` | `108.9 MB` |
| **Artisan House `65%`** *(gables + rafters + roof panels)* | `CITY_WALK` / LOD 4 | **`60` (`16.7ms`)** | `2.48ms` | **`81`** | `116,244` | `0 / 0` | `19 / 0` | `114.6 MB` |
| **Artisan House `100%`** *(full modular assembly)* | `CITY_WALK` / LOD 4 | **`60` (`16.7ms`)** | `2.54ms` | **`88`** | `122,232` | `0 / 0` | `20 / 0` | `115.2 MB` |
| **Artisan House `100%` + OSM Overlay** | `CITY_WALK` / LOD 4 | **`60` (`16.7ms`)** | `2.42ms` | **`88`** | `122,232` | `0 / 0` | `20 / 0` | `110.5 MB` |

*(Headless mesh inspection verified **`14 <= visibleMeshCount <= 25`** and live HUD telemetry showed only **`14` delta draw calls** between `35%` (`74`) and `100%` (`88`), collapsing into chunk material batches once `c_-3_-1` bakes.)*

---

## 4. Comparison vs. V3 Handcrafted Reference Boards & Remaining Notes

- **Matches V3 Direction:** Warm paper pigment wash & micro-fiber breakup (`painted_paper`), selective cardboard corrugation on plinths/interior cores (`cardboard_edge`), laser-cut light plywood corner teeth & roof rafters (`light_wood`), slightly angled shutters, Juliet balconies, notched ridge cap, exact OSM polygon grounding (`< 1 mm`), and readable staged unfolding at `1×`.
- **Minor Notes:**
  1. `LANDMARK_FOCUS` duplicate-marker hiding was verified via unit test (`computeTravelerVisibility(14.5, 'LANDMARK_FOCUS')` -> `showRegional2d: false`) and `App.tsx` React effect; `window.__wanderpopBench.openLandmark('mosteiro-alcobaca')` could not be invoked in the live automation script because `page.evaluate` is disabled in the `webview_browser` sandbox.
  2. Now that the Artisan House prototype visually and performance-validates the reusable modular standard (`60 FPS`, `0` new textures, `<= 25` dynamic meshes), the generalized house generator can adopt these modules incrementally without mass-generating heavyweight per-building textures.
