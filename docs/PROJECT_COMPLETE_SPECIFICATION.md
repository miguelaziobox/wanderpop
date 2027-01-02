# WanderPop — Alcobaça: Complete Technical & Creative Build Specification

**Updated 2027-01-02**
Read [START_HERE.md](START_HERE.md) first. Sections 10.12–10.38 describe the app and its release configuration.
**Repository root** `E:\_apps\WanderPop`  
**Status** Production build and 180 automated checks across 32 files passed. Live browser checks for Phases 38–40 are pending. The project includes measured and estimated geometry.

---

## 1. Executive Summary

**WanderPop — Alcobaça** is a browser-based interactive 3D miniature city explorer where real OpenStreetMap (ODbL) geography and official Portuguese **Direção-Geral do Território (DGT)** LiDAR/DTM/DSM elevation data (CC BY 4.0) transform into a handcrafted paper-cardboard-wood miniature world that unfolds around a walking traveler. In the default houses view, distant blocks become translucent and fold into place along scored edges when the camera approaches.

The core engine is **100% city-agnostic**: **Alcobaça** is the primary pilot city (**`2,190` building footprints** — 690 OSM incl. multipolygon courtyards, 1,285 Overture gap-fill, 215 DGT-LiDAR-measured — rendered as exact static extruded blocks; `152` trees, `5,325` walkable pedestrian nodes, `4` landmarks anchored on real footprints), and **Óbidos** (`315` real OSM buildings) is bundled as a second real-OSM dataset to prove multi-city loading purely via configuration and geospatial manifests without modifying engine code.

---

## 2. Architecture: What Was Made in 3D vs. What Was Made in Software

WanderPop uses a **single shared WebGL context** combining **MapLibre GL JS** (geographic map, vector tiles, camera projection, panning/zooming) with **Three.js** (`CustomLayerInterface`, procedural 3D models, DGT layered-paper terrain, draped 3D paper streets, unfolding animations, chunk-level static baking, instancing, lighting, and raycasting). There is **no hard cut** and **no dual-scene swap** between the 2D regional map and the 3D oblique miniature city.

| Domain | Built in 3D (Three.js / WebGL) | Built in Software (React / MapLibre / TypeScript / Python) |
|---|---|---|
| **Regional Map** | None at zoom `< 13.4` (`0` draw calls, `0` triangles) | MapLibre GL JS custom paper-styled vector map backed by OpenFreeMap tiles + bundled GeoJSON `Concelho de Alcobaça` raised paper cutout with drop shadow & edge highlight |
| **Real Terrain & Draped Streets** | `LayeredPaperTerrain` (`TerrainMesh.ts`): stride-2 coarse (`LOD2`) and stride-1 fine (`LOD3/4/5`) mesh from real DGT `MDT-2m` data with two-octave horizontal planar sampling (`vWpLocalPos.xz`), valley parchment `#EDE0C6` → sage-olive `#9DA781` elevation progression, `3.0 m` stepped cardboard contour risers (`#9E8666`), hidden perimeter skirts, & 9% UV-border alpha feather (`terrain_paper` shader); **2 merged draped 3D street meshes** built via `RoadDraper.ts` (`~2.2 m` fine edge subdivision, independent 4-corner + center/midpoint terrain sampling, adaptive convex-ridge clearance over `+0.12 m` casing / `+0.17 m` cream surface with `polygonOffset` `-3 / -4`), 10-segment circular node joint discs merged into the same 2 geometries (`2` draw calls total), & edges clipped inside `terrain.getInnerBounds(85)` | Python DGT `EPSG:3763` raster mosaicker (`tools/geo/import_terrain.py` using `rasterio`, `pyproj`, `numpy`, `shapely`) exporting `terrain_grid.json` (`20,115` valid samples, `0` NoData) + 6-stage `TerrainLodCoordinator` with `±0.18` zoom hysteresis |
| **Buildings** | Procedural 3D meshes extruded from exact OSM polygon footprints across **6 V3 house archetypes (`A1`–`A6`)**: 2.2m slope-safe cardboard cut-edge plinth (`cardboard_edge`), exact-inverse hinged paper walls (`painted_paper`), light-wood cornice rim with laser-cut tab/slot notches (`light_wood`), per-material merged windows/sills/doors/shutters/balconies, footprint-clipped terracotta roofs (`terracotta_paper`), chimneys; plus Phase 10.3 reusable **Artisan House Prototype** (`ArtisanHousePrototype.ts` on real OSM `osm_way_530379450` / *Hostel Rossio Alcobaça*) featuring 4 separate perimeter hinged wall panels with visible inner cardboard backing & hand-cut edge micro-jitter, stepped cardboard plinth + interior floor trays, laser-cut corner finger-joint lock-posts & cornice rails, 2 hinged gable end-walls, 2 descending terracotta roof slopes with exposed underside plywood rafters & docking tabs, notched ridge cap + chimney, and merged modular windows, canted shutters, paneled front door & Juliet balconies (`0` new textures, `0` normal maps); **chunk-level static geometry baking** once chunks finish unfolding | Offline Python GIS pipeline (`tools/geo/`) extracting real OSM polygons via Overpass API, footprint-based landmark exclusion (`excludedOsmIds`), 75th-percentile DTM grounding (`groundElevationM`) + 40th-percentile inset `DSM - DTM` LiDAR height derivation, ~100m JSON spatial chunking, Zod runtime validation (`citySchema.ts`), and `?debug=true` `OSM footprints overlay` |
| **Landmarks (4 Slots)** | 7-stage procedural **Mosteiro de Alcobaça** hero 3D model + photographic 7-stage **Alcobaça Town Hall (`Chalet de Oriol Pena`)** pink chalet with 3 steep gables & cylindrical turret/cone + clearly flagged stylized blockouts for 2 verified churches and Óbidos Castle — all grounded to `terrain.sampleElevationAtLocal()` | Configurable JSON landmark manifest (`landmarks.json`), automatic OSM discovery (excluding abbey church `Santa Maria de Alcobaça` so it is never counted twice), exact 7-way OSM footprint exclusion for Mosteiro, and DOM/HTML approach markers |
| **Vegetation** | Procedural crossed-blade cut-paper / slotted thin-wood 3D trees (`olive`, `cypress`, `plane`, `oak`, `pine`) grounded dynamically onto `terrain.sampleElevationAtLocal()` with full GPU disposal on chunk unload | OSM `natural=tree` node extraction + deterministic park/garden tree placement in Python pipeline |
| **Traveler** | Animated 3D miniature figure (slate-blue brimmed hat, cream coat, terracotta backpack, dark boots, walking gait) + **single `InstancedMesh`** for up to 48 dashed paper footprints (`1` draw call), both grounded dynamically to `groundZ` on real terrain slopes | Regional 2D SVG map marker (identical silhouette & colors) governed by `computeTravelerVisibility()` (`src/camera/travelerVisibility.ts`), enforcing `display: none` in `CITY_WALK`, `LANDMARK_FOCUS`, or `zoom >= 15.0` so only one traveler representation is ever visible; Dijkstra pedestrian pathfinder & route sampler (`RouteFollower.ts` at natural `1.4 m/s` pace + `1× / 4× / 8×` speed toggle) |
| **Unfolding System** | Per-frame Three.js pivot rotations (`wallPivot.rotation.x`), split gable roofs (`leftPivot` + `rightPivot` descending/tilting roof-slope halves + triangular paper gable end-walls + cut-wood ridge/chimney), Artisan House 4-wall + 2-gable + 2-rafter-roof choreography (`3.4 s`), detail pop-in, tree blade fan-out, and 7-stage hero assemblies | Logical `UnfoldStateStore` (decoupled from GPU meshes), forward-cone `FoldScheduler` (`2.45 s` standard / `3.4 s` Artisan prototype duration, `0.26 s` walk stagger, capped at `10` concurrent animations), NDC frustum guard (`isLocalPointInView`, `\|ndc\| <= 0.92`), repeatable `Demo Street (1×)` & stage-inspection controls, and lazy `ChunkManager` streaming with incremental baking & instant unbake on Replay/edit |
| **UI, Controls & Dev Tools** | Raycast building picking (`Alt+Click` in `?debug=true`, works on both dynamic & baked chunks) + `window.__wanderpopBench` deterministic pose/flag API, `window.__wanderpopBench.demoStreet()`, and `window.__wanderpopBench.inspectPrototypeHouse(progress?)` | React 19 UI overlays: top brand pill, PT-PT/EN toggle, circular `+`/`−` zoom buttons, explicit `IDLE / WALKING / PAUSED / COMPLETED` navigation state machine in `JourneyStateMachine.ts` (`startWalk`, `pauseWalk`, `resumeWalk`, `completeWalk`, `resetWalkToIdle`) + `smoothResumeFollow()` driving `❚❚ Pausar passeio` / `▶ Continuar passeio` / `↺ Repetir passeio`, `1×/4×/8×` pace & Replay (`↺`), click-only `MonumentInfoPanel`, `AboutModal` with OSM/DGT credits & city switcher, `?debug=true` `PerformanceHUD` (`FPS`, `CPU 3D`, `Draw calls`, `Heap`, `GPU`, `Terrain LOD`, `512px RGBA masks`, `Terrain mesh`, `Continuous FPS`, `OSM footprints overlay`, live **Navigation Diagnostics** [`Route`, `Paused`/`Done`, `Dist`, `WP`, `Speed`, `Follow`, `Last`], `Inspect Town Hall`, `Demo Street (1×)` [`data-testid="debug-demo-street"`], `Artisan House (Unfold)` & `35%`/`65%`/`100%` stage inspection buttons [`data-testid="debug-artisan-*"`], JSON override editor) |

---

## 3. Technology Stack & Build Specifications

- **Frontend Runtime:** Vite `6.4.6`, React `19`, TypeScript `5.8` (strict mode)
- **Mapping & 3D:** MapLibre GL JS `5.1+`, Three.js `0.174+` (`BufferGeometryUtils.mergeGeometries`, `InstancedMesh`, `onBeforeCompile` shared shaders, shared WebGL context via `CustomLayerInterface`)
- **State & Validation:** Zustand `5.0+` (`JourneyStateMachine`), Zod `3.24+` (strict schema validation for manifests, chunks, walk graphs, landmarks, terrain grids, and overrides)
- **Testing:** Vitest `3.2.7` (**27** unit, spatial alignment, persistence, terrain, V3, Phase 10.3 & Phase 10.4 pause/resume tests across 8 files)
- **Offline GIS Tooling:** Python `3.11.9` pipeline (`tools/geo/`) with `rasterio 1.4.4`, `pyproj 3.7.2`, `numpy 2.4.6`, `shapely 2.2.0` (`tools/geo/requirements-geo.txt`)
- **Typography:** `Cormorant Garamond` (editorial serif for cartographic headers & monument card titles) + `Plus Jakarta Sans` (clean UI controls)
- **Production Bundle Sizes (`npm run build`):**
  - `dist/index.html`: `1.17 kB` (`0.59 kB` gzip)
  - `CSS`: `78.13 kB` (`12.12 kB` gzip)
  - `react` chunk: `12.40 kB` (`4.37 kB` gzip)
  - `app` chunk: `394.71 kB` (`119.40 kB` gzip)
  - `three` chunk: `509.47 kB` (`129.38 kB` gzip)
  - `maplibre` chunk: `1,054.38 kB` (`285.14 kB` gzip)
  - **Total initial transfer:** **~543 kB gzip** (well within the 5–12 MB regional cold-start target)

---

## 4. Map, Projection & Real DGT Terrain Specifications

### 4.1 Coordinate Systems & Sub-Millimeter Projection (`src/geo/projections.ts`)
- **Source & Runtime CRS:** WGS84 (`EPSG:4326`) for GeoJSON/MapLibre coordinates; **PT-TM06/ETRS89 (`EPSG:3763`)** for Portuguese DGT `MDT-2m` / `MDS-2m` GeoTIFFs.
- **Exact Web Mercator Local Meter Projection (`LocalGeoProjection`):**
  - Computes normalized Web Mercator `(mx, my)` identically to MapLibre GL JS `MercatorCoordinate.fromLngLat`.
  - Divides Mercator deltas by `meterScale = 1 / (2 * π * R * cos(originLat))`, producing local meters (`+X = East`, `+Y = North`, `+Z = Up`).
  - **Automated Verification (`spatialAlignment.test.ts`):** Every vertex across all `301` Alcobaça OSM buildings (1,000+ vertices) aligns with MapLibre Mercator coordinates to **< 1 millimeter error**.
- **Exact MapLibre ↔ Three.js Matrix Registration (`src/world/CityWorld.ts`):**
  - Local Z-up geometry sits under `worldContentGroup` with `rotation.x = -Math.PI / 2`; camera projection applies `m * T(origin) * S(scale, -scale, scale) * Rx(+PI/2)`.

### 4.2 Layered-Paper MapLibre Style (`src/geo/mapLayers.ts`)
- **Tile Source:** OpenFreeMap vector tiles (`https://tiles.openfreemap.org/planet`, OpenMapTiles schema, zero API key; configurable via `VITE_VECTOR_TILE_URL`).
- **Paper Layers:** `#E8D8BC` warm cardstock ground, `#6F909C` Atlantic water with `#F2E8D5` shoreline edge, `#96A378`/`#9BA87E` sage/olive hills, `#F3E8D4`/`#F5EBDA` roads, `#D78A68` regional highway accents, `Concelho de Alcobaça` raised paper cutout (`regional_oeste.geojson`), and `?debug=true` `OSM footprints overlay` (`osm_footprints.geojson`).

### 4.3 Extracted Real OSM + Official DGT Datasets (`public/city-data/`)

| Metric | Alcobaça (`alcobaca`) | Óbidos (`obidos` — Multi-City Test) |
|---|---|---|
| **AOI Bounding Box (WGS84)** | Phase 11: `39.5350, -8.9950` → `39.5650, -8.9650` (whole urban area; was `39.5450, -8.9838` → `39.5522, -8.9734`) | `39.3578, -9.1602` → `39.3642, -9.1536` |
| **Buildings** | **2,190** = 690 OSM + 1,285 Overture + 215 LiDAR (`footprintSource`); 1,231 DGT-grounded, 1,031 LiDAR heights; 184 Overture footprints dropped (no LiDAR surface). Historic Phase ≤10 value: 301 | **315** |
| **Real DGT Elevation (`EPSG:3763`, 06-2024)** | **`18.69 m` – `117.98 m`** (`origin = 31.81 m`, `20,115` samples @ 8 m, `0` NoData) | Ready for DGT GeoTIFF import |
| **Trees** | **152** (hidden in simple-block mode) | **17** |
| **Spatial Chunks (~100m grid)** | **493 chunks** | **21 chunks** |
| **Walkable Pedestrian Graph** | **5,325 nodes / 5,730 edges** (0 motorways) | **1,193 nodes / 1,283 edges** (0 motorways) |
| **Guided Pedestrian Route** | **338.9 m, 32 nodes** (was 282.4 m / 10 nodes; from historic rowhouse corridor `39.54813, -8.98133` in `c_-3_-1` → `c_-2_0` → Praça 25 de Abril) | **551.1 m** (56 nodes to Castelo de Óbidos) |
| **Landmarks (4 info anchors, `assetStatus: REAL_FOOTPRINT`, `buildingIds` → real footprints, nothing excluded)** | Mosteiro de Alcobaça (`way/1120306742` + 6 wings), Câmara Municipal de Alcobaça (`Chalet de Oriol Pena`), Capela de N. Sra. do Desterro (`way/415374532`), Igreja da N. Sra. da Misericórdia (`node/2849416386`) | Castelo de Óbidos, Junta Freguesia (`way/299068783`), Igreja Matriz de Santa Maria (`way/147555812`), Ermida de N. Sra. do Carmo (`way/64836284`) |

### 4.4 Real DGT Terrain Mesh & 6-Stage LOD (`src/world/TerrainMesh.ts`, `src/geo/terrainLod.ts`)
- **Imported DGT Sources (`tools/geo/raw_downloads/dgt/`):**
  - `4 × MDT-2m`: `MDT-2m-126287-06-2024_v01.tif`, `126288`, `127287`, `127288` (`EPSG:3763`, `Float32`, `NoData = -999`).
  - `4 × MDS-2m`: `MDS-2m-126287-06-2024_v01.tif`, `126288`, `127287`, `127288`.
- **Pipeline (`tools/geo/import_terrain.py`):** Mosaics `1 km × 1 km` tiles via `rasterio.merge`, validates `EPSG:3763`, grounds buildings at the 75th-percentile footprint DTM sample (preventing uphill burial), derives building heights from the 40th-percentile inset `DSM - DTM` difference (suppressing trees/antennas), pads the terrain grid `140 m` outward (covering Town Hall cleanly), exports `terrain_grid.json`, and sets `terrainGridUrl` in `manifest.json`.
- **Runtime `LayeredPaperTerrain` & `TerrainLodCoordinator`:**
  - Progressive 6-stage LOD (`LOD 0 Regional` → `LOD 1 Approach` → `LOD 2 Raised Town` [stride-2 coarse] → `LOD 3 Walkable City` / `LOD 4 Close Details` / `LOD 5 Landmark Focus` [stride-1 fine]) with `±0.18` zoom hysteresis.
  - Smooth opacity crossfade (`zoom 13.8 → 15.2`), `polygonOffset` anti-z-fighting, hidden vertical perimeter skirts (`skirtMesh.visible = false`), `getInnerBounds(insetM = 85)` road clipping, and a 9% UV-border alpha feather (`smoothstep`) blending seamlessly into the surrounding 2D paper map.
  - Bilinear `sampleElevationAtLocal(x, y)` grounds the traveler, footprints, trees, draped streets, and landmarks onto actual Alcobaça slopes.

---

## 5. 3D Models & Procedural Geometry Specifications

All 3D models are generated procedurally in Three.js with right-handed local meter dimensions (`+Z` up), **zero runtime DCC dependencies**, and **zero gears or mechanical machinery**.

### 5.1 Hero 3D Model: Mosteiro de Alcobaça (`src/world/MosteiroModel.ts`)
- **Georeferenced Anchor:** `lat: 39.548594, lon: -8.978628`, bearing `-16°`, exact 7-way OSM footprint exclusion (`way/1120306742`, `1120306744`–`1120306748`, `1120308229`).
- **Semantic 7-Stage Hierarchy:** `BASE` (74m×46m parvis + 5 grand steps) → `WINGS` (symmetrical wings + 24 windows + cloister) → `WALLS` (abbey nave) → `FACADE` (Baroque portal, 4 pilasters, rose window, pediment, cross) → `TOWERS` (twin bell towers + belfries + cupolas + spires) → `ROOFS` (terracotta pitched roofs) → `DETAILS` (cloister lawn + cypresses).

### 5.2 Hero 3D Model: Alcobaça Town Hall (`src/world/TownHallModel.ts`)
- **Reconstructed from 7 Real Photographs** (`01_front_oblique.webp`–`07_alternate_facade.webp`) at **Praça João de Deus Ramos** (`lat: 39.55219, lon: -8.97655`, bearing `22°`).
- **Authentic Architecture (`Chalet de Oriol Pena`):** Salmon/dusty pink walls (`#D98E80`) sharing the 512px packed RGBA mask, light limestone plinth & 5 front entrance steps, cardboard cut-edge pad, **3 steep asymmetric front gables** with cream verge bargeboards & finials, steep intersecting terracotta roofs + 2 pink chimneys, **prominent cylindrical right-side corner turret** (3 stories of cream-framed windows) capped with a **flared conical terracotta roof**, dormer oculus, and metal spire finial.
- **7-Stage Foldable Rig:** `BASE → WALLS → GABLES → TURRET → ROOFS → CONE_SPIRE → DETAILS`.

### 5.3 Configurable Landmark Blockouts (`src/world/MosteiroModel.ts`)
- Stylized blockouts clearly flagged as provisional (`STYLIZED_BLOCKOUT`) for the 2 verified independent Alcobaça churches (`Capela de Nossa Senhora do Desterro`, `Igreja da Nossa Senhora da Misericórdia`) and `Castelo de Óbidos`, ready for artist `.glb` replacement.

### 5.4 Procedural Portuguese Houses (`src/world/BuildingGenerator.ts`)
- **6 Grammatical Archetypes:** `A1_narrow`, `A2_standard`, `A3_shallow_wide`, `A4_deep`, `A5_corner`, `A6_civic_shopfront`.
- **Slope-Safe Grounding & Exact Hinge Pivot:** Grounded to `groundElevationM` with a **2.2 m downward foundation plinth** (`cardboard_core` with Channel A corrugation) so downhill corners never float on slopes. `wallPivot` (`T(m) * R_z(a)`) and `wallContainer` (`rot = -a, pos = -R_z(-a) * m`) cancel to **0.000000 m error** when unfolded.
- **Merged Facades & Footprint-Safe Split Roofs:** Cut-wood cornice rim with tab-joint notches (`light_wood`), plus per-material merged windows, sills, doors, shutters (`shutter_blue`/`shutter_sage`), and Juliet balconies. Rectangular lots split gable roofs into **two separate descending and tilting roof-slope halves** (`leftPivot` + `rightPivot`), triangular paper gable end-walls, cut-wood ridge beam, and chimney (`0.08–0.56` wall hinge; `0.46–0.86` roof-half docking); irregular/courtyard lots (`bboxArea / polyArea > 1.38`) get footprint-exact beveled terracotta caps that never overhang streets.
- **Phase 10.3 Reusable Artisan House Prototype (`src/world/ArtisanHousePrototype.ts`):** Built directly onto real OSM corner lot `osm_way_530379450` (*Hostel Rossio Alcobaça* in `c_-3_-1.json`, `4` floors, `11.03 m` DGT height, `groundElevationM: -1.15`). Uses 4 separate perimeter hinged wall panels (`0.10–0.475`) with visible inner cardboard backing & hand-cut edge micro-jitter (`±0.015–0.018 m`), stepped cardboard plinth + interior floor trays, laser-cut light plywood corner finger-joint lock-posts & cornice rails (`0.42–0.58`), 2 hinged triangular gable end-walls (`0.46–0.62`), 2 descending terracotta roof slopes carrying exposed underside plywood rafters & docking tabs (`0.54–0.84`), notched ridge cap & stepped chimney (`0.76–0.90`), and merged modular windows, canted shutters, paneled front door + threshold step & Juliet balconies (`0.72–1.00`). Staged over `3.4 s` using `14 <= visibleMeshCount <= 25` dynamic meshes (collapsing into chunk batches when baked) and 100% shared materials (`0` new textures, `0` normal maps).

### 5.5 Cut-Paper Trees & Miniature Traveler
- **Trees (`src/world/TreeGenerator.ts`):** 5 species (`olive`, `cypress`, `plane`, `oak`, `pine`) built from slotted wooden discs and 2–3 intersecting cut-paper blades, grounded to `terrain.sampleElevationAtLocal(x, y)`.
- **Traveler (`src/character/Traveler.ts`):** `1.85×` scale silhouette (slate-blue hat `#466B83`, cream coat `#F3EBDC`, terracotta backpack `#C37F59`, dark boots `#3B3632`) + **1 single `InstancedMesh`** (48 footprints), both grounded dynamically on `groundZ`.

---

## 6. Textures, Materials & Lighting Specifications (`src/materials/MaterialPalette.ts`)

- **Single Shared 512px Packed RGBA Mask (`public/textures/packed_RGBA_shared_masks.png`):** Loaded once globally as a **linear data texture (`THREE.NoColorSpace`, `~1.33 MiB` w/ mips)**:
  - **R:** Paper fibers & micro-breakup
  - **G:** Hand-painted pigment wash
  - **B:** Matte roughness breakup (`[0.78, 1.0]`)
  - **A:** Corrugated cardboard edge cadence (applied **selectively** on `cardboard_edge` plinths only)
- **Zero unique per-building textures** and **0 normal maps**.
- **5 Shared Shader Program Classes (`customProgramCacheKey`):** `painted_paper`, `cardboard_edge`, `light_wood`, `terracotta_paper`, and `terrain_paper` (uses true two-octave horizontal planar sampling `vWpLocalPos.xz * 0.024` + rotated `0.061` eliminating diagonal streaks, valley parchment `#EDE0C6` → sage-olive `#9DA781` elevation blending, `3.0 m` stepped cardboard contour risers `#9E8666`, and 9% UV-border alpha feather). World-space UVs (`vWpLocalPos`) prevent identical stain repetition across houses even after chunk baking.
- **Shared Roof Tile Texture:** 1 procedural 256×256 `SRGBColorSpace` corrugated terracotta tile texture.
- **Lighting Rig (`CityWorld.ts`):** Warm `HemisphereLight` (`#FFFDF7` / `#D9C6A8`, `1.38`) + key sun `DirectionalLight` (`#FFF5E2`, `1.15`) + cool rim `DirectionalLight` (`#E5EFF2`, `0.38`).

---

## 7. Animation, Streaming & Optimization Specifications

- **Introductory City-Reveal, Frustum Guard & Forward-Cone Scheduler (`FoldScheduler.ts`):** On reaching `zoom >= 15.6` and `pitch >= 40°`, buildings within `34 m` (`dot < -0.15`) behind the traveler appear built while `triggerIntroReveal()` queues a staggered (`0.24 s`) wave ahead. Unfold duration is `2.45 s` (`3.4 s` for `osm_way_530379450`, `0.26 s` walk stagger), walking triggers features in a `38 m` building / `34 m` tree radius (`145 m` for landmarks) capped at **10** concurrent animations, and an NDC frustum check (`isLocalPointInView`, `|ndc| <= 0.92`) holds foreground buildings until visible. Includes `setActorProgressStatic()` / `restartSingleActorUnfold()` and a repeatable **`Demo Street (1×)`** debug action (`data-testid="debug-demo-street"`, `window.__wanderpopBench.demoStreet()`).
- **Incremental Chunk Baking & Persistence (`ChunkManager.ts`, `UnfoldStateStore.ts`):** Chunks stream within `280 m` and unload/dispose GPU geometries beyond `460 m`. Once all buildings in a chunk are `open`, `bakeNextReadyChunk()` merges them by shared `THREE.Material` (1 chunk/frame), while `unbakeChunkById()` & `ensureChunkLoaded()` allow instant single-house prototype inspection. Logical `open` state lives in `UnfoldStateStore`, surviving unload/reload without replaying unless **Replay (`↺`)** or **`Demo Street (1×)`** is clicked.
- **Walking Pace, Pause/Resume Navigation & Close Cinematic Camera (`RouteFollower.ts`, `JourneyStateMachine.ts`, `CameraCoordinator.ts`, `CityWorld.ts`, `App.tsx`):** Natural **`1.4 m/s`** strolling speed with **`1× / 4× / 8×`** exploration toggle, explicit `RouteStatus` state machine (`IDLE | WALKING | PAUSED | COMPLETED`) with exact position/waypoint/speed preservation on Pause/Resume (`▶ Continuar passeio`) and non-destructive route replay (`↺ Repetir passeio` via `restartWalkOnly()`), MapLibre `maxZoom: 20.2`, continuous `flyTo` (`3600ms`) into `cityEntryCamera` (`zoom: 19.2, pitch: 65°, bearing: 34°`), `frameDemoStreet` (`zoom: 19.25, pitch: 65°, bearing: bearingDeg - 24`), `smoothResumeFollow()` (`650ms` ease when resuming after manual pan/drag), `CITY_WALK` `9.5 m` look-ahead (`!map.isEasing()`), `focusOnPrototypeHouse` (`zoom: 19.85, pitch: 62°, bearing: -38°`), and drag-to-release / click-to-walk controls.

---

## 8. Verified Performance & Automated QA Results

### 8.1 Hardware-Accelerated Chrome GPU Benchmarks (`1280×720`, Real DGT Active)
- **GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 SUPER (0x00002783) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **URL:** `http://localhost:5173/?debug=true&bench=true`
- **Console Errors / Failed Network Requests:** **0 / 0** (50 tracked requests; `/city-data/alcobaca/terrain_grid.json` & `/textures/packed_RGBA_shared_masks.png` HTTP 200)

| View (`?debug=true&bench=true`, Real DGT Active) | FPS (Frame Time) | CPU 3D | Draw Calls | Triangles | Chunks (Baked) | JS Heap |
|---|---|---|---|---|---|---|
| **Regional Map (`LOD 0`)** | **`60` (`16.6–16.7ms`)** | `0.39ms` | `0` | `0` | `0 (0)` | `24.0–39.1 MB` |
| **City Entry (`LOD 3`, Draped Streets + DGT ON)** | **`60` (`16.7ms`)** | **`1.56ms`** | **`65`** | `73,560` | `19 (0)` | `88.8 MB` |
| **Town Hall (`LOD 5`, Praça João de Deus Ramos)** | **`60` (`16.7ms`)** | **`1.47ms`** | **`105`** | `66,164` | `21 (0)` | `95.2 MB` |
| **Mosteiro (`LOD 5`, 5 baked chunks, 129/301 open)** | **`60` (`16.7ms`)** | **`3.38–3.81ms`** | **`448`** | `162,692` | `35 (5)` | `97.4–102 MB` |

*(Toggle matrix at identical camera poses confirmed the shared 512px packed RGBA shader adds only `~0.09–0.21 ms` CPU/GPU time and `0` draw calls.)*

#### Phase 10.2 `Demo Street (1×)` Guided Sequence (`1.4 m/s`, `1280×720`)

| Stage (`Demo Street (1×)` at `1.4 m/s`) | FPS (Frame Time) | CPU 3D | Draw Calls | Triangles | Folds (Q/A) | Done / Skip | JS Heap |
|---|---|---|---|---|---|---|---|
| **Stage 1 (~0.7s):** Close oblique street, behind open, walls hinging up ahead | **`60` (`16.7ms`)** | `2.66ms` | **`117`** | `88,788` | `2 / 6` | `10 / 2` | `90.6 MB` |
| **Stage 2 (~1.7s):** 3+ houses unfolding ahead (walls + split roof halves tilting down + street trees) | **`60` (`16.7ms`)** | `2.68ms` | **`143`** | `92,508` | `0 / 8` | `10 / 2` | `114.4 MB` |
| **Stage 3 (~5.5s):** Traveler walking forward at `1×`; unfolded rowhouses remain built behind | **`60` (`16.7ms`)** | `3.12ms` | **`158`** | `99,160` | `0 / 0` | `18 / 0` | `101.0 MB` |
| **Stage 4 (~12.8s + 2× zoom-out):** Aerial view of completed street, streak-free stepped DGT terrain & circular-joined roads | **`60` (`16.7ms`)** | `2.83ms` | **`158`** | `99,208` | `0 / 0` | `18 / 0` | `93.6 MB` |

*(Console errors / failed network requests: **0 / 0** across 50 tracked requests.)*

#### Phase 10.3 Closer Camera & Artisan House Prototype (`1×` / `zoom 19.25–19.85`)

| View / Stage (`?debug=true&bench=true`) | FPS (Frame Time) | CPU 3D | Draw Calls | Triangles | Folds (Q/A) | Done / Skip | JS Heap |
|---|---|---|---|---|---|---|---|
| **Demo Street `2.0s` (`1×`):** Closer oblique framing, unbroken sloped roads | `30` *(step)* | `3.58ms` | **`40`** | `106,160` | `3 / 5` | `0 / 8` | `121.2 MB` |
| **Demo Street `4.5s` (`1×`):** Completed buildings behind, single 3D traveler | **`60` (`16.7ms`)** | `2.49ms` | **`74`** | `110,304` | `0 / 0` | `8 / 2` | `124.4 MB` |
| **Artisan House `35%`:** Hinging wall panels, inner cardboard cores & floor trays | **`60` (`16.7ms`)** | `2.22ms` | **`74`** | `115,328` | `0 / 0` | `19 / 0` | `108.9 MB` |
| **Artisan House `65%`:** Corner lock-posts, gables & descending rafter roof panels | **`60` (`16.7ms`)** | `2.48ms` | **`81`** | `116,244` | `0 / 0` | `19 / 0` | `114.6 MB` |
| **Artisan House `100%` + OSM Overlay:** Full modular assembly aligned to OSM | **`60` (`16.7ms`)** | `2.42–2.54ms` | **`88`** | `122,232` | `0 / 0` | `20 / 0` | `110.5–115.2 MB` |

*(Console errors / failed network requests: **0 / 0** across 50 requests; `osm_way_530379450` adds only `14` delta draw calls across `35% → 100%` dynamically and `0` per-building draw calls once baked.)*

### 8.2 Automated Test Suite (`npm test` — 39 / 39 Passing)
- `tests/unit/geoTransform.test.ts` (3 tests)
- `tests/unit/chunkState.test.ts` (2 tests)
- `tests/unit/routeGraph.test.ts` (2 tests)
- `tests/unit/spatialAlignment.test.ts` (4 tests)
- `tests/unit/v3MaterialsAndTownHall.test.ts` (4 tests)
- `tests/unit/terrainMesh.test.ts` (2 tests)
- `tests/unit/phase10_3Regression.test.ts` (3 tests — traveler uniqueness, steep-slope road clearance, Artisan House OSM alignment & choreography)
- `tests/unit/phase10_4PauseResume.test.ts` (7 tests — covers all 8 Pause/Resume, multi-cycle, speed, mid-unfold, manual drag, completion/replay, and landmark-panel resume cases)
- `tests/unit/fixPlanRegression.test.ts` (4 tests — no click-to-walk teleport, `prependStart` merge, no queued folds below reveal zoom, store no-op writes)
- `tests/unit/phase11SimpleBuildings.test.ts` (8 tests — footprint vertices exact ≤1 cm and no extra geometry, courtyard holes, merged chunk + per-triangle `buildingIndex`, real Mosteiro ways present/extent >200×110 m, landmarks anchored/no exclusions, source counts, LiDAR footprints never overlap mapped ones)

---

## 9. Complete Repository Inventory

```text
e:\_apps\WanderPop\
├── package.json, tsconfig.json, vite.config.ts, index.html, .env.example, README.md
├── PHASE9_IMPLEMENTATION_REPORT.md
├── PHASE10_VERIFICATION_AND_TERRAIN_REPORT.md
├── PHASE10_1_TERRAIN_AND_PERF_REPORT.md
├── PHASE10_2_VISUAL_EXPERIENCE_REPORT.md
├── PHASE10_3_PROTOTYPE_REPORT.md
├── PHASE10_4_PAUSE_RESUME_REPORT.md
├── docs/
│   ├── PROJECT_CACHE.md                          <- READ FIRST in every new chat/task
│   ├── FIX_PLAN.md                               <- 14-item inspection/fix report
│   ├── adding-a-city.md
│   ├── dgt-terrain-guide.md
│   └── PROJECT_COMPLETE_SPECIFICATION.md        <- This document
├── public/
│   ├── textures/packed_RGBA_shared_masks.png    <- Single 512x512 linear packed RGBA mask
│   └── city-data/
│       ├── alcobaca/                            <- 301 DGT-grounded buildings (294 LiDAR heights), terrain_grid.json, 61 chunks, osm_footprints.geojson, walk graph, 4 landmarks, Concelho GeoJSON, QA report
│       └── obidos/                              <- 315 OSM buildings, 21 chunks, osm_footprints.geojson, walk graph, 4 landmarks, QA report
├── src/
│   ├── app/App.tsx, config.ts
│   ├── camera/CameraCoordinator.ts, JourneyStateMachine.ts, travelerVisibility.ts
│   ├── character/Traveler.ts, RouteFollower.ts
│   ├── components/MapControls.tsx, MonumentInfoPanel.tsx, AboutModal.tsx
│   ├── debug/PerformanceHUD.tsx
│   ├── geo/mapLayers.ts, projections.ts, routeGraph.ts, terrainLod.ts
│   ├── locales/pt-PT.ts, en.ts
│   ├── materials/MaterialPalette.ts
│   ├── schemas/citySchema.ts
│   ├── world/ArtisanHousePrototype.ts, BuildingGenerator.ts, buildingGeometryUtils.ts,
│   │         ChunkManager.ts, CityWorld.ts, FoldScheduler.ts, MosteiroModel.ts, SimpleBlockBuilding.ts,
│   │         RoadDraper.ts, TerrainMesh.ts, TownHallModel.ts, TreeGenerator.ts, UnfoldStateStore.ts
│   ├── main.tsx, styles.css, vite-env.d.ts
├── tests/unit/
│   ├── fixPlanRegression.test.ts, phase11SimpleBuildings.test.ts,
│   ├── geoTransform.test.ts, chunkState.test.ts, routeGraph.test.ts,
│   └── spatialAlignment.test.ts, v3MaterialsAndTownHall.test.ts, terrainMesh.test.ts, phase10_3Regression.test.ts, phase10_4PauseResume.test.ts
└── tools/geo/
    ├── requirements-geo.txt
    ├── raw_downloads/dgt/{mdt,mds}/*.tif        <- 4 official DGT MDT-2m + 4 MDS-2m GeoTIFFs (ignored by git)
    ├── building_footprints.py, import_overture.py, extract_lidar_buildings.py   <- Phase 11/12
    ├── raw_downloads/dgt/ortho/ortos2018_lidar_extent.tif   <- DGT 2018 orthophoto (vegetation mask)
    ├── import_osm.py, import_terrain.py, build_height_estimates.py,
    └── build_walk_graph.py, build_city_manifest.py, report_data_quality.py, run_pipeline.py
```

---

## 10. Change History After Phase 10.4 (newest last)

### 10.1 Fix pass (`docs/FIX_PLAN.md`, 14 issues)
Stable zustand selectors (`useShallow`, `optimizeDeps.include: ['zustand/react/shallow']`), no-op store writes skipped, `fetchJson` with `res.ok`, DOM built with `textContent`, landmark markers rebuilt on locale change, click-to-walk teleport fixed (`RouteFollower.prependStart`, no per-frame `findNearestNode`), `ChunkManager` `disposed` guard, `FoldScheduler` no queue below reveal zoom, camera `detachFollow` on `dragstart` only for user-originated rotate/pitch, `CityWorld` removes `__wanderpopBench` and reuses temp matrices, new localized strings, `.claude/launch.json` (`wanderpop-dev`, port 5173).

### 10.2 Phase 11 — geographically exact simplified buildings
Root cause of mismatches: Mosteiro was an invented ~74×46 m model (real complex ≈231×130 m, 7 OSM ways excluded), multipolygon relations dropped, tiny import box, renderer added bevels/roofs/plinth and revealed buildings via animation. Fix: new pipeline modules (`building_footprints.py` ways + multipolygon relations + `building:part`, holes kept, 5 cm dedupe only; `import_overture.py` gap-fill IoU<0.20, covered<0.30, ≥10 m²), landmark exclusion logic removed, LiDAR height `dsm_median − ground_P5` per footprint (`import_terrain.py`), Overture footprints without LiDAR surface dropped, `footprints.geojson` + `qa_uncovered_ndsm.geojson`. Renderer `SimpleBlockBuilding.ts`: exact `ExtrudeGeometry` with holes from `groundElevationM+minHeightM` to `+heightM`, flat top, no bevel/roof/animation; `ChunkManager` `geometryMode 'simple'` (default; `?buildings=styled` restores old look) merges each chunk into one mesh + edge mesh, load 450 m / unload 700 m; `CityWorld` skips fold scheduling/intro reveal/landmark models in simple mode; picking via `buildingIndex` vertex attribute. Debug overlay colours by `footprintSource`.

### 10.3 Phase 12 — LiDAR-measured gap-fill (user asked to recreate missing buildings)
Google Maps imagery/3D view NOT used (terms forbid deriving map data). `extract_lidar_buildings.py`: nDSM>2.5 m on a 0.5 m grid, not within 1 m of existing footprints, vegetation rejected with the free DGT Ortos2018 WMS (`Ortos2018-RGB`, EPSG:3763, 0.625 m, PNG only; Ortos2021 returns blank) via normalised excess-green >0.04 plus roughness/greenness filters calibrated on known roofs, terraces split at roof steps >1.8 m, outlines snapped to the block direction (curved fronts kept), never overlap mapped footprints. Result: +215 buildings (7.2 ha) → 2,190. Schema `footprintSource` gains `'lidar'`; pipeline flag `--no-lidar-buildings`; manifest credit added.

### 10.4 Open items
12 DGT tiles still missing for full LiDAR coverage (125286–125289, 126286, 126289, 127286, 127289, 128286–128289); 928 buildings use estimated heights; row houses of equal height stay merged; ~10 raised unmapped blobs in `qa_uncovered_ndsm.geojson`; church towers not separate in OSM; `Artisan House`/replay debug buttons are no-ops in simple mode; nothing is committed (folder is not a git repo).

### 10.5 Phase 13 — Houdini procedural house kit + lightweight shared materials
Files in `assets/houdini/` (README there): HDA `wanderpop::house`, generator `wp_house_generator.py`, `wp_make_wear_mask.py` → `wp_wear_mask_512.png`, `wanderpop_materials.json`, `build_wanderpop_houses.py`, `wanderpop_houses.hip`, `exports/*.glb` (copied to `public/models/houses/`), dev preview `houdini-preview.html` + `src/debug/housePreview.ts`, tests `tests/unit/houseKit.test.ts` (3). Archetypes A1–A6 (reference board 06) + S1 shed + F1 flat; gable/hip/shed/flat roofs; LOD0 66–236 tris, LOD1 320–1,480; two shared 512² RGBA masks for the whole city (existing packed masks + new wear mask), no per-house textures, vertex tint with baked ground/eave occlusion, metre-based UVs. Not yet integrated into the app's styled mode.

### 10.6 Phase 13b — house kit v2 (closer to reference boards)
Generator rewritten for detail matching boards 06/07: real barrel-tile rows with scalloped eave ends, ridge/hip/verge roll tiles, layered eave (tiles/cardboard/wood) and soffits, recessed windows (surround, sash, bars, sill, head), louvred shutters, arched double doors with fanlight and keystone, corbelled stone balconies with iron balusters, block plinth, quoins, string courses, cornice, chimney hats, A6 baroque pediment with oculus/coping/finials, striped awnings with valance, paper-cut plants. Three LODs exported per archetype (L0 70–267, L1 444–2,388, L2 1,060–4,872 tris). Still 2 shared masks, no per-house textures. 11 material classes.

### 10.7 Phase 13c — reflections, bump and wall variation
Third shared 512² map `wp_relief_512.png` (height data: stucco/ashlar/boards + gloss variation), materials contract v2 with per-class `look` block, preview page with HDRI environment (procedural sky or user `.hdr`/`.exr`, PMREM), derivative-based bump, tone patches from a rotated second lookup, rain streaks, rising damp, roughness/gloss variation. Map budget for the city: 3 × 512² RGBA (~4 MiB GPU). Not yet wired into the app.

### 10.8 Phase 13d — papercraft style
Adapted from xikhar/papercraft (MIT, (c) 2026 Shikhar): dead-matte wrapped lighting with back-lit translucency, paper-fibre relief, soft tinted shadows, card-base diorama, post chain with silhouette cut-line, tilt-shift and grade. Contract: `papercraft` block in `wanderpop_materials.json`. Preview-only so far (`houdini-preview.html`); folding animation, paper audio and PCSS shadows not ported.

### 10.9 Phase 13e — flat opaque windows
Glass gradient removed; all panes use a single flat opaque colour and a matte material (no mirror reflection), per reference boards 06/07.

### 10.10 Phase 14 — Houdini houses on the real footprints (in the app)
- Default building mode is now `houses` (`?buildings=simple` exact blocks, `?buildings=styled` old paper look).
- Pipeline per footprint: minimum-area oriented rectangle; accepted if fill >= 0.8, short side >= 3.4 m, long side <= 26 m, area <= 450 m^2, height 2.8-17 m, no holes, no min-height, not a landmark. Long clean rectangles (14-140 m, fill >= 0.86) are split into ~7.5 m terrace units, each fitted on its own. The variant with the smallest non-uniform scale is chosen (plan 0.74-1.36, height 0.72-1.35; ties broken by building-id hash). Facade normal faces the nearest pedestrian-graph street within 45 m.
- Library: `house_library_lod0.glb` (~1 MB, far) and `house_library_lod1.glb` (~8.2 MB, near, loaded in the background), 46 sizes each, neutral plaster tinted per building from a 7-colour palette.
- Rendering: one `MeshStandardMaterial` with per-vertex class/height arrays and the 3 shared maps; one house draw call per chunk plus the block mesh; picking through the `buildingIndex` attribute.
- Honest limits: houses are fitted rectangles (near-rectangular corners deviate a little from the exact outline); 41% of buildings and all landmarks remain exact blocks; no HDRI reflections, shadows or post chain in the app; LOD1 library not yet compressed (gzip/meshopt).
- Bug record: the first integration subtracted the GLB node X translation from already-centred vertices, displacing houses up to 450 m horizontally and leaving them below the terrain; fixed in `houseLibrary.ts` and guarded by `tests/unit/houseFit.test.ts` (GLB centring test). Tests: 54/54.

### 10.11 Phase 14b — per-street house colours from Mapillary
Google Street View is not used (terms of service). `tools/geo/mapillary_fetch.py` downloads Mapillary image metadata (8,213 images, 4,976 panoramas) over the building extent; `mapillary_styles.py` picks up to 2 photos per building within 7-42 m (non-panoramas must face it within 32 degrees), projects the street-facing upper wall into the photo, masks vegetation/sky/shadow and stores median colours (exposure normalised, whites kept white) in `house_styles.json` (2,428 samples; derived colours only, photos not redistributed). The app (`houseStyles.ts`, `HouseChunkBuilder.ts`) tints each house from the nearest sample within 30 m and picks roofs from 8 terracotta/slate tones that follow 60 m street cells. Credit: Mapillary contributors, CC BY-SA 4.0 (manifest `sourceCredits`).

### 10.12 Phase 15 — Alcobaça urban paper scene, 2026-12-11

**Scope and evidence.** The app renders all 2,190 records in the existing urban study area (39.535–39.565° N, 8.995–8.965° W). Source records comprise 690 OSM, 1,285 Overture and 215 LiDAR gap fills. A recount of the delivered chunks gives 1,246 LiDAR height methods, two other records marked measured and 942 estimates. The older data quality report includes pre-filter totals. Twelve missing DGT tile pairs, unresolved raised surfaces, building changes and merged party walls preclude a completeness claim. Visual design follows the V3 boards and xikhar/papercraft repository. The X link was unavailable.

**Geography.** urban_grid.json is a 393 × 481 south-to-north local Mercator grid with 8 m spacing. It samples available DGT MDT data in EPSG 3763 and Copernicus DEM GLO-30 N39 W009 elsewhere. The nearest boundary elevation difference decays over 88 m. Copernicus is a surface model including vegetation and buildings. The outer zone has coarser native resolution and approximate datum alignment. The camera offsets the world by the local focus elevation. Road surfaces and terrain use 512 m culling cells with shared buffer attributes. extra_roads.json adds 819 unique visual segments including 497 primary segments to the original graph display. Actual routing uses the original 5,730 pedestrian edges. Widths, river widths and road elevations at bridges are approximations. The RGB shade atlas combines static footprint shadows, land cover and water from OpenFreeMap. The local z10 regional fallback covers nine tiles, so it has limited detail and extent.

**Models and interactions.** The distant indexed mesh preserves holes and omits streamed chunks above zoom 16.25. Below that level it replaces all local meshes. Near the camera, fitted Houdini houses and decorated irregular outlines share a single indexed mesh per chunk. Non-library outlines use skeleton hip roofs where available and planar caps otherwise. The offline solver produced 2,185 validated roof plans. Their pitch, wall bays, doors, arcades and towers are artistic approximations. The original fitted houses can deviate from polygon corners. Houdini FX 22.0.368 cooked assets/houdini/alcobaca_window.py in a separate hython process. The OBJ geo container /obj/Alcobaca contains Python SOP Cut_sash feeding null OUT_SASH, with 48 P points and 12 primitives carrying integer paper classes. See output/Alcobaca_sash.hip and src/world/sash.json. Blender 5.3 MCP built the abbey west front in an isolated background scene from assets/blender/monastery.py. The returned polygons are stored in src/world/abbey.json. Buildings fold around their local centres in a distance-delayed shader wave. Replay resets it and reduced motion skips it. The debug fold counters refer to the older styled scheduler. Click a nearby building to inspect it or a landmark to focus it. Ground taps raycast the terrain before resolving a walk. Unreachable destinations show a localized message.

**Rebuild.** After the existing geo:extract pipeline, run node tools/geo/urban_cover.mjs, python -I tools/geo/alcobaca_web.py and python -I tools/geo/roof_planes.py from the repository root. The first step reads the cached output/14-X-Y.pbf tiles for X 7782–7784 and Y 6228–6230 from OpenFreeMap planet 20261122_124456_pt. The second uses output/copernicus.tif from the Copernicus DEM 30 m public S3 bucket and local DGT rasters. It regenerates the GLB gzip copies too. The third uses py_straight_skeleton 0.1.0 in output/roof-tools. The static regional fallback lives in public/city-data/alcobaca/region with z10 sheets X 485–487 and Y 388–390, Noto Sans Regular glyphs 0–255 and the OFL notice. Serve .glb.gzip as raw binary bytes. The browser decompresses them with DecompressionStream and falls back to original GLBs if necessary.

**Verification.** npm run build and all 59 tests passed. Vite warns about chunks above 500 kB. Combined compressed house downloads measured 1,542,402 bytes versus 9,240,232 original. Chrome on an RTX 4070 SUPER at 1080 × 720 reported about 60 fps, 64 draws and 518,995 triangles at the sampled walking pose after tiling. This is a desktop sample. The 390 × 844 check emulated mobile layout and reduced motion on the desktop GPU. The external tile service was blocked in sandboxed Chrome, which exercised the bundled regional sheets. Production checks covered replay, selection of Loja CTT and opening the Mosteiro panel. Screenshots are in output/region.jpg, walk.jpg, abbey.jpg, overview.jpg, street.jpg and mobile.jpg.

### 10.13 Phase 16 — Paper atlas and city architecture, 2026-12-12

**Evidence and scope.** The same 2,190 urban records and street graph as §10.12 remain in use. The project references in WanderPop_ANTIGRAVITY_COMPLETE_V3/01_REFERENCE_IMAGES, cached Mapillary panoramas, the local town hall photos and the [main square photographs](https://www.rental-retreats.co.uk/alcobaca-portugal/to-drink/) informed proportions, palette, glazing, shutters, railings and café details. This is an interpretation. Neither façade details nor furniture positions are surveyed. No Google imagery was used. The [Short](https://youtube.com/shorts/k2OClDV532c) and [papercraft reference](https://github.com/xikhar/papercraft) informed the camera, focus band, matte paper lighting and staggered folding.

**Architecture.** tools/geo/paper_profiles.py uses a buffered footprint interior and the available 2 m DGT surface model to compare height dispersion and fitted slopes along each principal axis. It accepts candidate roofs with bounded residuals and prioritizes explicit supported OSM shapes. profiles.json has 121 single-pitch roofs with direction, 107 lengthwise ridges, 63 transverse ridges, 84 hips and 20 flat candidates. The other 1,795 records use procedural choices. Terrain, occlusions, terraces, linked structures and missing coverage can confound the estimates. There are also 784 estimates of trim palette from nearby panorama patches and building use tags where available. A profile describes inputs. The selected asset, artistic pitch limits and landmark rules can change the rendered result.

Architecture.ts clips roof triangles along ridges, preserves cutouts and adds timber verges and parapets. Existing hip skeletons and the Houdini library supply other roofs. The square frontage has narrow upper bays, shutters, balconies, shop windows and canvas shades. The CTT building uses a parapet. The town hall uses the existing photo-based TownHallModel assembly, rescaled and rotated for its site, with recessed roof ends, attic windows and transoms. It joins the shared house batch. The café and lantern geometry was exported by local Blender 5.3 from assets/blender/terrace.py to src/world/terrace.json in background mode. The interactive MCP connection was down and its CLI wrapper could not resolve the Blender executable. Run Blender with --background --factory-startup --python assets/blender/terrace.py from the project directory. The square adds one batched mesh at zoom 17 and above.

**Relief and performance.** The atlas uses two precomputed Web Mercator sheets of [Mapzen elevation data](https://registry.opendata.aws/terrain-tiles/), with paper edges at 155 m and 46 m intervals. The country view covers mainland Portugal. At the urban scale the hybrid 8 m grid uses 4.5 m paper bands. The canopy pipeline uses available DGT vegetation colour, surface and terrain measurements, a local maxima filter and exclusions near buildings and existing trees. It produces 5,184 candidate crowns in groves.json and vegetation.webp. These are visual approximations. The instanced geometry shares a cut-paper template grouped in 300 m cells. Shadow updates run only above zoom 16.9 with 1536 px maps on desktop and 768 px on small viewports. The light transition uses emissive windows and eight analytic lantern pools. The browser uses masked blur around the close-up scene. Animation and shadow passes share deformation code.

**Controls.** Views.tsx adds Portugal, Oeste, Alcobaça, monastery, town hall and old town camera positions. Close views scale with viewport width. Choosing a camera pauses the traveler and detaches the camera. Resume follows the walk again. A street or landmark visit cues the unfolding wave on arrival. The orbit button sweeps 96 degrees and the moon/sun button changes the light. The walking camera eases in with a small bearing variation and a 4.8 m lead. Reduced motion skips flights, unfolding and the dusk transition. Locale, credits, replay, speed, zoom, picking, walking and return controls remain available.

**Rebuild and checks.** After §10.12, run python -I tools/geo/paper_profiles.py and python -I tools/geo/canopy.py with the project DGT, OSM and Mapillary caches. Run python -I tools/geo/relief_sheets.py with Terrarium PNGs in output/demZ-X-Y.png from https://s3.amazonaws.com/elevation-tiles-prod/terrarium/Z/X/Y.png for z7 x57–64 y46–50 and z11 x970–975 y776–781. The offline map adds two OpenFreeMap z6 sheets at x30 y23–24. The offline geographic extent and text coverage are limited. npm.cmd run build succeeded with the Vite large-chunk warning. npm.cmd test passed 65 tests across 14 files. Production Chrome at 1080 × 720 reported around 60 fps for settled street, chalet and monastery views on the local desktop. The sampled street view submitted 35 draws and 411,883 triangles. Cold starts and rapid LOD swaps can take longer. A 390 × 844 check exercises portrait layout and reduced motion on the desktop GPU. See output/controls16.cjs and output/scenes16.cjs for the local Playwright checks.

### 10.14 Phase 17 — Public spaces and animated streets, 2026-12-12

**Evidence and scope.** The current Alcobaça scene uses 2,190 records. The new landmark assemblies replace generic models on existing sites. The design combines [OpenStreetMap](https://www.openstreetmap.org/copyright), cached Mapillary street panoramas, DGT Ortos 2018 and the elevation sources in §10.12. The two churches are Nossa Senhora da Conceição and Misericórdia. The Capela de Nossa Senhora do Desterro is a separate destination. See the [Desterro portal description](https://www.municipiosefreguesias.pt/ponto-de-interesse/2147/capela-de-nossa-senhora-do-desterro), the [parish inventory](https://www.jf-alcobacaevestiaria.pt/freguesia/locais-a-visitar) and [local sports facilities](https://www.jf-alcobacaevestiaria.pt/freguesia/3-equipamentos-publicos/0). Street imagery and ortho pixels remain offline. Phase 17 adds geometry, masks and sampled colours to the browser assets.

**Buildings.** Run `hython assets/houdini/alcobaca_portals.py` from the workspace with Houdini 22.0.368 and a writable output directory. The Python SOP Cut_portals writes church and paper primitive attributes to OUT_PORTALS. The checked cook produced 1,712 points and 475 primitives. The script saves output/Alcobaca_portals.hip and src/world/portals.json. CardModel.ts adds nave volumes, window lights, cornices, crosses, pinnacles and steps. For Misericórdia the merged LiDAR footprint lid_109 is an approximate anchor. Conceição and Desterro use osm_way_497480587 and osm_way_415374532. HouseChunkBuilder.ts merges the assemblies into house batches. PaperFootprint.ts attaches the eight-tread stair, figures and bells to the existing Blender monastery front. The Blender MCP server on port 9876 was unavailable. The square retains the Blender assets in §10.13. The church assemblies and decorative figures are interpretations. The models do not claim surveyed dimensions.

**Ground and street detail.** PublicRealm.ts groups geometry in 320 m cells. It builds short runs of ruined castle masonry following the aerial view, garden paths and beds, a well, seating, tree grates, bollards, 161 crossing records, 21 mapped bridge ways and seven artwork points. These include São Bernardo, a column, the Pedro and Inês seats and three abstract forms. The stadium has a pitch, track, stands, floodlights and goals. A single mapped club outline is split into four courts based on the orthophoto. Three other mapped tennis outlines are rendered separately. Walking ground interpolates bridge decks and steps. RoadDraper.ts preserves walking routes across the square while suppressing their raised ribbons. Road materials use way IDs for asphalt, timber, earth and stone. Missing tags use road class. The city terrain uses RGB vegetation, lawn and water masks, limestone bands and paper and wood detail. The country and Oeste views use the coarser pregenerated relief sheets from §10.13 with additional grain and layered edges.

**Interaction.** Vistas / Views offers 16 cameras including the three map scales. The optional `?view=1` through `?view=16` parameter opens the corresponding numbered camera on load, e.g. [Praça 25 de Abril](http://localhost:4187/?view=15). The eight cards are the monastery, Town Hall, two churches, Desterro, castle, stadium and tennis club. The last three use a radius from the terrain pick. The others use building IDs. The 06:00–22:00 slider sets an artistic sky, key direction, lighting colour and evening glow in 15-minute steps. It does not calculate the solar position for a date. CityWorld.ts coordinates the building reveal and the bending of upright public geometry in both colour and shadow passes. StreetLife.ts updates two instance batches within 221 m of the focus, capped at 180 instances each. They use 325 mapped road and path segments plus eight short authored walks, parked vehicles and shader-driven leg and arm movement. These are ambient loops with no traffic or collision simulation. The motion control is independent of the guided walk. Reduced motion suppresses autonomous movement. Public geometry starts at zoom 15, groves above 15.45 and animated street life at 16.7. These layers target the default houses mode.

**Rebuild.** For a full extraction, build_city_manifest.py combines automatic monastery and town hall associations with tools/geo/alcobaca_sites.json. Recheck footprint IDs if the source dataset changes. Follow §§10.12–10.13 first, including the urban road extension, paper profiles, canopy and regional relief sheets. Save the [OSM map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-8.996,39.534,-8.963,39.567) as output/city17.json. Run `python -I tools/geo/public_realm.py` last with NumPy, Shapely 2, PyProj, rasterio, Pillow and the cached DGT orthophoto. This updates realm.json, extra_roads.json, profiles.json, groves.json and landscape.webp. The shipped snapshot contains 291 tagged surfaces, 839 candidate roof colours, 5,221 supplemental crowns plus 122 measured and 30 derived chunk trees. Some crowns were traced manually. The orthophoto is historical and has incomplete spatial coverage. Street colours, roof forms and tree positions include estimates.

**Verification.** Run `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build`, then serve dist with `npm.cmd run preview -- --port 4187`. The Phase 17 build passed all 70 tests in 15 files. Vite still warns about large JS chunks. tests/unit/realm.test.ts covers geometry, terrain contact, movement, pause, portals and road materials. Local production checks in output/play17.cjs and output/prod17.cjs exercise the slider, motion control, landmark selection and portrait layout. In Chrome at 910 × 660 the settled square reported approximately 60 fps with 47 draw calls and 482,000 triangles at 07:30, 14:00 and 22:00. This is a desktop sample. The 390 × 844 check exercises layout on the desktop GPU. Cold loads, transitions and mobile hardware can differ.

### 10.15 Phase 18 — Street façades and building transitions, 2026-12-12

**Coverage.** The [street audit](STREET_COVERAGE.md) covers the Phase 17 OSM extract, including footpaths and unnamed ways. Each of 936 ways was sampled at intervals of 10 m or less. A camera was within 18 m of at least one sample for 639 ways and 57 of the 65 names. The remaining names are Praceta da Guiné, Rua 7 de Julho, Rua Assunção Correia, Rua C, Rua da Aliceira, Rua de Quinta da Caçapa, Rua do Eucalipto and Rua do Vale da Cuva. Proximity does not establish visibility or complete coverage. This is an automated audit with visual review of selected locations.

**Evidence.** The local Mapillary cache contained 3,360 usable images including 2,280 panoramas. The script tests line of sight against mapped footprints. It projects 1,452 candidate wall planes on 704 buildings into panoramic or perspective views and uses image contrast to estimate opening widths and centres. The result contains 435 candidate rows on 187 buildings before manual corrections. Only 18 rows had support from multiple views. Reflections, trees, parked cars, camera pose, height estimates and irregular footprints can mislead detection. The 95 reviewed overrides take precedence on their primary walls. They are artistic interpretations. Thirty also have automatic estimates, giving 252 distinct buildings in the two sets. For 103 entries the spacing comes from at least three examples along a street. Elsewhere the renderer uses wall length, floors, building use and deterministic variation. No claim of exact counts across the city is supported.

**Data flow.** Complete §§10.12–10.14 first. Keep tools/geo/frontage_reviews.json (68 additional hand-adjusted profiles alongside 27 in the script), output/city17.json, the building chunks and tools/geo/raw_downloads/mapillary/images.json with its thumbs directory. To extend the local cache when the stored URLs are valid, run `python -I tools/geo/frontage_views.py --fill` then `python -I tools/geo/frontage_views.py --perspective --fill`. Omit `--fill` to preview. Run `python -I tools/geo/frontages.py` with NumPy, SciPy, Pillow and Shapely 2. This writes public/city-data/alcobaca/frontages.json, docs/STREET_COVERAGE.md and the local output/street-audit.json. Keep source imagery and image IDs out of the web bundle. Recheck IDs, vertex order and wall indices after footprint changes.

**Rendering.** HouseChunkBuilder.ts and PaperFootprint.ts use Frontage.ts for individual bay spacing, shutters, blinds, ironwork, balcony depth, door widths and storefronts. Likely shared walls are blank. Shops draw on use tags, nearby businesses and overrides. Striped awnings are opt-in on two shopfronts. The data now identify 17 canopies and carports, 11 utility structures, six greenhouses, three warehouse fronts, the fire station and the petrol kiosk. Open canopies have polygonal slabs and terrain-grounded supports. The two tall roof ways in the monastery cloister are excluded from this rule. The filling station includes paired pump units under the two mapped shelters. Housing rows on Rua João de Deus Ramos and Rua Maestro Belo Marques have distinct balcony groups and coloured bands. The monastery wings have framed windows with a short arcade at the museum end. The opposite bank, coral shop and green-shuttered house use specific ground-floor layouts and aligned terracotta ridges. StreetLife.ts instantiates cars with sloped card bonnets, framed glazing, layered wheels and contrasting folded roof panels.

**Destinations.** Vistas / Views adds three cameras for 19 total. The [market](http://localhost:4187/?view=17) uses osm_way_276655844 with three vaults, grilles, mural and lettering. The [courthouse](http://localhost:4187/?view=18) uses osm_relation_17309086 with wings, courtyard, steps, red plaster and IVSTITIA lettering. Civic.ts emits both into the existing batches. They retain ordinary building selection. The [square façade view](http://localhost:4187/?view=19) faces the row opposite the museum. Sources include cached street views, DGT aerials, [market photographs](https://commons.wikimedia.org/wiki/Category:Mercado_Municipal_de_Alcoba%C3%A7a) and the [court directory](https://comarcas.tribunais.org.pt/comarcas/mp.php?com=leiria&id_nucleo=111&nucleo=ALCOBA%C3%87A).

**Detail transitions.** ChunkManager.ts uses a translucent wide overview and distant blocks with depth writes disabled. The transition from wide to local occurs at zoom 16.25 and back at 16.12. Detail enters within 170 m and persists out to 230 m, measured per chunk. An outgoing ghost fades for 0.94 seconds. The assembly clock shared by the colour and shadow shaders drives a 1.08 second unfold staggered by up to 0.19 seconds. Reduced motion skips both. CityWorld resets the viewport to the drawing buffer size on resize.

**Checks.** Typecheck, 80 tests across 16 files and production build passed. Vite warns about JS chunks above 500 kB. tests/unit/frontages.test.ts checks wall indices, finite geometry, party walls, opening positions, the square row, civic assemblies, arcade extent, canopy clearance, reviewed balcony and door indices and ghost material. output/rows18.cjs checks the apartment row, petrol station, warehouses, fire station and square in the production preview. Local QA scripts output/prod18.cjs and output/final18.cjs exercise Chrome on port 4187. In a normal-motion flight to the court, detailStats() showed eight fading batches and then zero at rest. The settled market and court reached about 60 fps at 910 × 660 on the test desktop. Portrait checks at 390 × 844 used the same desktop GPU. Mobile performance and cold loads can differ.

### 10.16 Phase 19 — Rino villa, monastery and street detail, 2026-12-12

**Evidence and scope.** The two supplied images show Palacete Rino. The mapped manor is osm_way_1120313963. See the [parish chalet route](https://www.jf-alcobacaevestiaria.pt/ficheiros/fic268_1682074034.pdf#page=2), [additional Rino photographs](https://commons.wikimedia.org/wiki/Category:Palacete_da_Fam%C3%ADlia_Rino) and the [national heritage inventory of the monastery](https://imovel.patrimoniocultural.gov.pt/detalhes.php?code=70185). The models use observed features with interpreted dimensions, colours and ornament. Neither screenshot is shipped in the app. A further 129 views projected from other camera positions in the Mapillary cache informed 45 manual adjustments. The 113 entries in tools/geo/frontage_reviews.json augment 27 in frontages.py. The new totals are 140 reviewed fronts, 187 buildings with machine estimates, 44 overlapping and 283 unique buildings across both groups. Street spacing is available for 229 plans. Sixteen entries give explicit roof forms. Keep the data and rebuild commands in §10.15. These additions do not establish full photographic coverage.

**Architecture.** Run `hython assets/houdini/rino.py` from the workspace. The isolated commercial Houdini 22.0.368 cook built the OBJ geo container /obj/Palacete_Rino. The Python SOP Carve_window_surrounds feeds OUT_RINO, a null with integer primitive attributes pattern and paper. It emitted 1,288 points and 338 polygons without cook warnings. Outputs are output/Palacete_Rino.hip and src/world/rinoWindows.json. Palacete.ts fits four reusable designs to an angled blue façade, tower, polygonal bay and dormers. The rear and side elevations are approximations. The wall in PublicRealm.ts leaves a gap for the mapped service road. Ten garden crowns are estimated in public_realm.py and groves.json. Run public_realm.py after the canopy rebuild.

Run assets/blender/west_front.py in a fresh background Blender 5.3 process, using the file path so its project-relative exports resolve. The verified build used Blender MCP on a temporary local background instance. The exported West_Front mesh has a paper face attribute, 2,466 polygons and 10,114 vertices. The script writes output/WestFront19.blend and src/world/abbey.json, superseding assets/blender/monastery.py. The west doorway has stepped pointed arches, niches, a rose with radial tracery and a central tabernacle. PaperFootprint.ts applies AbbeyGallery.ts to the mapped cloister edges on osm_way_1120421641 and osm_way_1120540577, and to church walls outside the west façade. The arcades are layered relief with shaded openings. Vistas / Views now has 21 cameras. The palace is 20, the cloister 21 and the revised west front 4.

**Street surfaces.** RoadDraper.ts collects paths separately. RoadClip.ts indexes convex road patches and junctions in 16 m cells, subtracts them from path and border triangles and interpolates elevation at each cut. The geometry is rebuilt with the terrain. The graph, street motion, deliberate crossing markings and bridge models remain independent. This is a planar treatment and does not infer vertical separation at untagged overpasses.

**Motion.** houseMaterial.ts uses one camera-relative transform around each footprint pivot, including the roof, with identical movement for depth and colour and rotated lighting normals. Each stable building seed varies the delay from 0.04 to 1.46 seconds, duration from 0.94 to 1.48 seconds and backward angle from about 33 to 56 degrees. The shape catches forward and rocks back briefly. A distance wave can add 1.34 seconds. ChunkManager.ts allows 3.01 seconds for local arrivals. Outgoing ghosts fade after a short hold and are released at 2.03 seconds. CityWorld.ts requests frames through the full wave. Reduced motion skips the effect.

**Verification.** Typecheck, 85 tests across 17 files and production build passed. Vite still warns about large JS bundles. tests/unit/phase19.test.ts checks sloped pedestrian crossings in both input orders, Rino model placement, Blender geometry and the shared shader transform. Local checks in output/motion19.cjs and output/final19.cjs cover wide view re-entry, successive animation frames, the new cameras and a portrait layout. The test desktop reached approximately 60 fps at 910 × 660 during re-entry. This does not predict mobile hardware performance.

### 10.17 Phase 20 — North arcade, street coverage and plywood animation, 2026-12-12

**Museum stairs.** View 22 frames the five arches at the north end of osm_relation_15257346. The old steps sampled the midpoint of the entire wing. Frontage.ts now samples the toe, landing and individual strips over five bays and extends each riser below its lowest local sample. gradeArcade corrects twelve 8 m grid points in memory to separate the forecourt from the raised threshold. CityWorld applies this local interpretation before terrain, roads and models are built. PublicRealm uses the same tread profile for walkers. The central Gothic staircase is separate.

**Reference evidence.** See [street coverage](STREET_COVERAGE.md). The eight named streets lacking nearby Mapillary cameras now have DGT Ortos2018 aerial review. The earlier central cache and five additional 0.625 m tiles yielded 98 estimated roof tones for 104 outlines. Aerial patterns informed the three roof lights at Praceta da Guiné and repeated terrace units near Quinta da Caçapa. Adjusted window spacing, railings, shutters, paint, estimated heights and balcony positions are illustrative. No new street-facing survey is claimed. The 140 manual reviews are counted independently.

**Rebuild.** After the earlier city, urban grid, canopy and public realm passes, run python -I tools/geo/outer_streets.py and then python -I tools/geo/frontages.py. Inputs under tools/geo/raw_downloads include alcobaca_east.geojson (Overture buildings 2026-11-18.0), dgt/dgt20-0.png through dgt20-4.png and the original core mosaic. The tile centres and radii are in outer_streets.py. output/dgt20.py records the WMS request. Output includes outer_plans.json and outer_counts.json, chunk data, overview, footprint QA, supplemental roads and inferred groves. Keep the 54 new heights marked estimated. Total 2,244 buildings in 503 chunks. The route graph remains unchanged. Two narrow eastern lanes are traced from aerial imagery and have no OSM way ID. The eastern model ends at the terrain boundary.

**Motion and material.** Plywood.ts returns solid wall, roof, floor, frame and balcony pieces with birch cut edges, batched by HouseChunkBuilder. Four signed bytes per vertex encode motion in sixteenths of a metre and phase offset. Both shader passes apply the same staggered backward lean and exploded separation, then settle to original geometry. Picking replays a shorter separation. Small decorative strips remain surface details. Special models group ornaments and caps, and the fitted library uses material groups. Reduced motion skips the animation.

**Public spaces.** GardenDetails.ts adds four landscaped roundabouts, including the tree island near Rino, column at the Câmara and a fountain east of the centre. Park furnishings include flower tubs, play frames, pergolas and a second pool. Locations use mapped sites, aerial planting and cached panorama comparisons. Ornamental details and individual plantings are artistic approximations. Views 23–25 cover the three central islands, 26 the apartments, 27 the eastern extension.

**Checks.** Typecheck, 90 tests across 18 files and production build passed. Vite warns about large bundles. Chrome runs in output/check20.cjs and output/final20.cjs checked active transitions, resting frames, 910 × 660 and 390 × 844 layouts. The portrait viewport is an emulation. No physical phone performance claim is made.

## 10.18 Phase 21 - Garden cafe, street clearance, camera approach and light

**Street placement.** RoadDraper.ts registers each visible segment including the 0.42 m casing in a 24 m grid in StreetClearance.ts. PublicRealm.ts registers the supplementary garden walks before the trees and furnishings are built. Placement tests include the footprint radius. The square lamps and benches move to the plaza side. Tree bases near paving can shrink while retaining the canopy. Through roads take priority over service drives and both take priority over paths when RoadClip trims the draped paving. These checks cover modelled surfaces and props, with no claim that every location has been visually surveyed.

**Sites.** View 28 shows the low glazed Esplanada do Artur next to the garden pond. Its single-pitch roof, red trim, tables, parasols and planters use the shared public-space batch. The position follows the mapped site and local panoramas, with [additional cafe photographs](https://pt.restaurantguru.com/Esplanada-do-Artur-Alcobaca). Dimensions, terrace furniture and nearby foliage are interpreted. View 29 frames the Rino entrance at local (154.33, 61.09), where way 863622273 intersects the wall. Open iron leaves flank the drive. The duplicate opening and pergola are gone. View 30 looks down the cleared walk near the north arcade.

**Reveal.** ChunkManager.ts promotes detailed chunks inside 260 m from the map focus and demotes beyond 325 m. Overview transition thresholds are zoom 15.85 in and 15.72 out. Short view flights replay on departure. The common vertex and shadow transform adds 6.8 m of camera-relative retreat at peak spread plus a height-dependent term. Tap replays use 1.4 m. Reduced motion still resolves immediately.

**Light.** CityWorld.ts uses Three neutral tone mapping at exposure 1.08. The lower key angle, sky and ground fill, rim colour and shadow weight respond to the time slider or camera scale. Cafe glass glows at twilight. Canvas contrast and saturation plus an elliptical CSS vignette leave the controls ungraded and require no extra Three render target.

**Verification.** Typecheck, 95 tests across 19 files and production build. The phase21 suite checks the real road graph, gate and cafe. output/check21.cjs and output/final21.cjs exercise active transitions, reduced motion, day and night, desktop and emulated portrait Chrome. The Vite bundle size warning remains.

## 10.19 Phase 22 - Continuous traffic, campus models and paper folding

**Vehicles.** tools/geo/traffic.py computes directed cycles from output/city17.json and the rendered graph edges. It uses OSM one-way and roundabout directions, excludes private ways and immediate U-turns, and penalises tight turns. Run after rebuilding the road graphs. The generated realm.json contains 85 closed car routes plus the existing pedestrian paths. StreetLife.ts offsets cars to the right, rounds the corners, interpolates by distance and allocates enough instances for every circuit. Car size is independent of route progress. The culling range follows viewport size and zoom. Traffic is decorative and does not simulate signals or collision avoidance.

**Buildings.** Campuses.ts emits scored card for the pool complex, curved sports halls, classroom blocks and ancillary buildings. Existing chunk records still drive picking and low-detail views. Views 31 and 32 cover the municipal swimming pools and sports hall. Views 33 to 38 show Frei Estêvão Martins, D. Pedro I, Centro Escolar de Alcobaça, D. Inês de Castro, Escola Profissional de Agricultura e Desenvolvimento Rural de Cister and Adães Bermudes. The reconstruction combines OSM, Overture and LiDAR outlines, DGT Ortos2018, available 2024 surface heights and cached street panoramas. D. Pedro I has five teaching blocks as described by the [school group](https://www.aecister.pt/escolas/eb-23-d-pedro-i). Colour, glazing rhythm, some roofs, entrances and landscaping are interpretations. These meshes are generated inside the shared browser batch.

**Courts.** SchoolGrounds.ts uses ways 497484187 and 495217727 and aerial measurements of two further playing surfaces. A [2024 report on the EPADRC court](https://regiaodecister.pt/2024/07/25/novo-campo-de-jogos-da-epadrc-pronto-para-o-novo-ano-letivo/) confirms a multi-sport area newer than the available imagery. Its placement on the cleared area, footprint, paint and equipment are estimated. The terrain grid is levelled locally before mesh construction. The nearest court takes precedence where transition margins overlap.

**Folding.** The house batch packs the fold normal, signed distance to the crease and hinge height in four signed 16-bit components per vertex. The colour and depth shaders rotate sheets about their base, raise the floor inserts and close the roof. Large roofs use a smaller opening angle. Wall trim follows the wall crease. Fitted and imported details infer their supporting edge where no crease was authored. Selecting a building replays the fold. Reduced motion resolves directly to the finished pose. This supersedes the part trajectories in 10.18.

**Verification.** Typecheck, 100 tests in 20 files, production bundle, Chrome with normal and reduced motion and a portrait emulation. tests/unit/phase22.test.ts covers closed cycles, full-size movement across the seam, capacity, court grading and crease data. Visual checks are in output/review22.cjs, output/finalQA22.cjs and output/last22.cjs. The bundle-size warning remains.

## 10.20 Phase 23 - Street-level Alcobaça

**Viewing the model.** Views 39–41 show the west entrance, the main square at street level and the skyline across the square. The road control looks for a clear camera position and remembers the overhead view. Close presets compensate for viewport height. Manual zoom reaches 22.35 and pitch reaches 85.5°. Manual panning or orbiting at this height can still place the camera inside geometry. The macro blur fades out for low angles. `PaperSky.ts` draws a compass-aligned panorama with three layers of cream-edged clouds, paper grain and solar and lunar glows in one background pass. The 0–100% slider affects the clouds and softens direct lighting towards overcast. The time slider controls colour and glow. The sun path is art directed.

**References and geometry.** The visual review used 60 rectified views from the cached Mapillary survey, including partial and obstructed views. Contact sheets are in `output/photo23-0.jpg` and `output/photo23-1.jpg`. Additional comparisons included [Praça 25 de Abril 75–78](https://commons.wikimedia.org/wiki/File%3AAlcoba%C3%A7a%2C_Pra%C3%A7a_25_de_Abril_75-78.jpg) and [Rua Alexandre Herculano](https://commons.wikimedia.org/wiki/File%3AAlcoba%C3%A7a%2C_Rua_Alexandre_Herculano.jpg). `ObservedFronts.ts` applies 27 interpretations by footprint ID on top of the existing plans. Sash types include paired, hung, tall, screened, arched and ribbon windows. Projecting galleries, stone balusters, iron rails, panelled doors, slatted shutters, fanlights and dormers follow the paper folds. Other buildings still use the existing measurements and seeded variations. Storeys, colours and hidden openings remain estimates. This pass uses procedural Three.js geometry and existing model assets.

**Grounding and materials.** `AbbeyEntrance.ts` corrects a small mound at the surveyed west wall on the urban elevation grid. The landing, eight steps, solid supports and walking profile share a reference to the toe of the staircase. The north gallery uses its separate profile. The shared house shader adds paper tooth, birch grain and overlapping pantile courses. Road ribbons carry lane coordinates on long, wide asphalt segments. The shader adds aggregate, limestone setts, mortar and painted edges and dashes. These are illustrative markings, not a lane survey. `PavingHeight.ts` indexes the same draped triangles for contact with feet and tyres.

**Simulation.** `WalkSpace.ts` indexes footprint boundaries and interiors, courtyards, sampled vertical furniture faces, terrace tables, trees, parked cars and stair sides. It builds two-way pedestrian circuits and uses bounded A* for detours on requested routes. Regenerate `src/world/treePositions.json` with `node tools/geo/tree_positions.mjs` after changing tree data. `Traffic.ts` maintains speed and distance per agent, bins neighbours in 24 m cells, checks oriented body envelopes along curves in 0.16 s increments up to 3.04 s ahead, slows cars for bends and yields to conflicting movements. Simulation substeps are at most 50 ms. The two instanced batches remain camera culled. Reduced motion and the street pause control stop ambient movement. These are synthetic agents on precomputed circuits. Traffic counts, signals and legal turn rules have not been surveyed. Very narrow passages, unusual corners and user-driven route changes may still produce conflicts.

**Verification.** Typecheck, 107 tests in 21 files and production build passed. Vite still warns about large JS bundles. `tests/unit/phase23.test.ts` covers yielding, following, static clearance, the guided route, stair geometry, lane attributes and façade keys. A separate 40 s test with the local obstacle fixture in `output/bounds23.ts` sampled 332 vehicles and 678 pedestrians at 10 Hz. It recorded zero overlapping pairs or blocked pedestrian samples using approximate body rectangles. This is a finite smoke test. Chrome checks included 390 × 844 and desktop layouts, reduced motion, moving traffic, street and overhead switching, the three new views, day, night and both slider extremes.

<!-- task 2026-12-13-city-memory -->
### 2026-12-13 · all · done · Reusable city workflow and project memory

Added the project skill, startup cache, city playbook, historical summary and closeout helper. Corrected city isolation guidance. App unchanged.

**Checks** Skill validation and four-document checkpoint check passed.

**Next** Use the routing table for the next requested task. Real-device profiling remains open.

**Files** AGENTS.md, CLAUDE.md, .agents/skills/wanderpop-city, docs, tools/task-memory.mjs


## 10.21 Phase 24 environmental surprises

The bilingual Play menu frames nine local scenes and counts distinct triggers during the session. CityWorld compares terrain and prop hits, tree instances and visible cars. Ordinary selection and routing remain available outside the targets. Surprises uses one transient instanced batch and synthesized Web Audio cues, disabled by default. Reduced motion shows fixed poses. The castle is an imaginative paper reconstruction. The boat follows one mapped Baça reach. Observed court positions, tree transforms and moving vehicle references drive local effects. House selection briefly lights the windows during the existing fold. Chrome QA used output/live24.cjs and output/move24.cjs.

<!-- task phase24-surprises -->
### 2026-12-13 · alcobaca · done · Interactive environmental surprises

Added nine replayable scenes, map taps, house window glows, session discovery count and optional sound.

**Checks** 120 tests passed. Build passed with chunk size warning. Chrome checked direct fountain tap, scenes and small-screen menu.

**Next** Physical device performance and audio listening checks remain unverified.

**Files** Surprises, CityWorld, Groves, StreetLife, PublicRealm, houseMaterial, App, Views, styles, surprises.test.ts


## 10.22 Phase 25 direct interaction
ObjectHints projects bilingual buttons using the shared camera and world matrices. Fixed locations appear from zoom 16.25. Cars, grove trees and detailed houses enter at 17.8, 18.3 and 18.6 respectively. Overlapping markers are suppressed. Screen-space hints have no per-pixel occlusion check. Direct mesh taps remain supported. Web Audio starts on user activation, with a speaker toggle. This supersedes the Play menu and session counter.

<!-- task phase25-direct-hints -->
### 2026-12-13 · alcobaca · done · Direct object targets and sound

Replaced Play and its submenu with projected rings, tap-triggered audio and mute.

**Checks** 121 tests and build passed. Chrome checked target taps and oscillator starts with mute on and off. Bundle warning remains.

**Next** Physical device audio and performance remain unverified.

**Files** ObjectHints, Surprises, CityWorld, ChunkManager, StreetLife, Views, App, styles, surprises.test.ts


## 10.23 Phase 26 proximity hints
ObjectHints tracks pointer proximity during camera and object motion. The closest projected anchor within 84 CSS pixels displays a translucent white 28 px ring and Portuguese or English caption with a 42 px hit area. Keyboard focus reveals hints and touch taps temporarily show the caption. This supersedes persistent coloured markers.

<!-- task phase26-proximity -->
### 2026-12-13 · alcobaca · done · Proximity hints

Replaced persistent targets with larger translucent white rings and bilingual captions on approach.

**Checks** 122 tests passed. Chrome checked reveal, caption, exit, activation and emulated touch. Build passed with bundle warning.

**Next** Physical device testing remains open.

**Files** ObjectHints.ts, styles.css, surprises.test.ts


## 10.24 Phase 27 whole-asset hover
CityWorld.traceScreen resolves mesh hits and existing interactive site zones for hover and click. ObjectHints shows a pointer-transparent ring and caption at the cursor. Hover has no playback or navigation side effects. Touch and keyboard retain projected buttons. This supersedes mouse proximity in 10.23.

<!-- task phase27-hover -->
### 2026-12-13 · alcobaca · done · Whole-asset hover

Shared surface picking between mouse hover and clicks. The captioned ring follows the pointer across the asset.

**Checks** 123 tests passed. Chrome checked monastery facade, stairs, square, houses and fountain audio. Build passed with bundle warning.

**Next** Benchmark hover on low-end hardware.

**Files** CityWorld.ts, ObjectHints.ts, styles.css, surprises.test.ts


## 10.25 Phase 28 WanderPop Passport
The Alcobaça header opens a bilingual stamp book. Each unique Surprises key earns one stamp on playback. Navigation alone never awards stamps. Go there uses the city projection and existing camera controls. Browser storage falls back to memory on write failure. No account or device sync. The book supports repeat visits, keyboard controls and reduced motion.

<!-- task phase28-passport -->
### 2026-12-13 · alcobaca · done · WanderPop Passport

Added nine illustrated stamps, Portuguese and English clues, camera shortcuts, discovery notifications and browser storage.

**Checks** 126 tests passed. Build passed with bundle warning. Chrome verified all nine destinations and awards, duplicate prevention, reload, language switch and portrait layout.

**Next** Check on physical phones. Progress is browser-local.

**Files** src/components/Passport.tsx, passport.css, App.tsx, tests/unit/passport.test.ts


## 10.26 Phase 29 folding cardboard passport
Supersedes 10.25. Map centre on moveend or clicks at zoom 16.9+ discover entrance, ruins and Town Hall garden. Castle interaction also qualifies. At zoom 18+ ObjectHints projects apple near market and heart in Garden of Love. Heart opens the Pedro and Inês story. Historical reference [Visit Portugal](https://www.visitportugal.com/pt-pt/regioes-e-localidades/alcoba%C3%A7a). Night requires map exploration at 19:45 or later. Ring bells via monastery. PNG postcard uses the next map render and awards on successful creation. Local Explorer counts ten distinct street names within 13 m at zoom 17.3+, excluding squares. Storage v2 preserves matching v1 castle and bells. No cloud sync. Ink seals, queued impact audio respecting mute and reduced-motion CSS.

<!-- task phase29-exploration -->
### 2026-12-13 · alcobaca · done · Folding exploration passport

Nine discovery stamps with distinct illustrations, ink texture, sound, street tracking, golden apple, story, night and postcard creation. Migrates matching legacy progress.

**Checks** 129 tests passed. Build passed with bundle warning. Chrome verified collection and reload in desktop and portrait, ten distinct streets, PNG download, animation and mute.

**Next** Physical device testing and future city collections remain open.

**Files** Passport.tsx, passportData.ts, Keepsake.tsx, passport.css, App.tsx, CityWorld.ts, ObjectHints.ts, streetIndex.ts, Surprises.ts, passport.test.ts


## 10.27 Phase 30 Pedro and Inês
The monastery bells or garden heart reveal the wax-sealed letter. Opening launches the lazy Story component. BookLeaves splits the 3D west front at the seam, reserving signed travel.w bytes -126 and -124 for folding in colour and shadow shaders. Stairs stay still. StoryNave adds one decorative paper arch mesh. A layered SVG book follows the approach. The five chapters run for 62 seconds, with manual page turns, pause, notes, reduced motion and optional narration. Closing restores camera and lighting. Only the final stamp button awards love. Existing awards remain valid. This replaces the instant heart award in 10.26.

Historical references include [Coimbra and the channel legend](https://www.visitportugal.com/en/NR/exeres/D1DC48D4-1C95-4484-ABFD-9F8D10D1AF2A), [University of Coimbra on 1355](https://ap1.sib.uc.pt/bitstream/10316.2/2848/1/cronicashistoriacultura.pdf#page=123), [the tombs](https://www.visitportugal.com/pt-pt/node/134885) and [the reunion legend](https://www.visitportugal.com/pt-pt/regioes-e-localidades/alcoba%C3%A7a). Art is interpretive. The ten MP3s in public/stories/pedro-ines were synthesized offline with Piper 1.9.1, [pt_PT tugão](https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_PT/tug%C3%A3o/medium) and [en_US LJSpeech](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ljspeech/medium), encoded with lameenc at 64 kbps. Temporary tools and models in output/story-tools are excluded from the build. Regenerate audio when chapter text changes.

<!-- task phase30-letter -->
### 2026-12-13 · alcobaca · done · Pedro and Ines paper story

Added wax letter, cinematic camera, hinged monastery, pop-up scenes, optional PT and EN audio, history notes and completion stamp.

**Checks** 132 tests passed. Chrome checked opening, pages, stamp, portrait, audio, pause, language and early exit. Build passed with bundle warning.

**Next** Physical device and native speaker checks remain open. Other stories are future options.

**Files** App.tsx, Story.tsx, PaperStage.tsx, storyChapters.ts, story.css, styles.css, Passport.tsx, Keepsake.tsx, BookLeaves.ts, StoryNave.ts, PaperFootprint.ts, CityWorld.ts, houseMaterial.ts, public/stories/pedro-ines, story.test.ts


## 10.28 Phase 31 The Founding of the Monastery
The monastery offers two letters. The green crown seal launches founding. Its passport entry also opens the charter in town. The shared player shows the hinged façade with a dawn crown, the royal charter, water channels, a rising pointed arch and the church. Only final confirmation awards founding. Existing local v2 saves retain all nine previous stamps and street progress. Five chapters run for 67 seconds. Ten Piper MP3s under public/stories/founding use the Phase 30 voices and total 745635 bytes. Dates are written out for speech. Illustrations interpret the story. Sources include the [monastery heritage page](https://mosteiroalcobaca.gov.pt/unesco) for the 1153 donation, waterworks, limestone and UNESCO inscription, and the [national heritage inventory](https://imovel.patrimoniocultural.gov.pt/detalhes.php?code=70185) for the 1178 construction start and 1252 consecration.

<!-- task phase31-charter -->
### 2026-12-13 · alcobaca · done · The Founding of the Monastery

Added a crown-sealed 67-second charter story, dawn portal, four paper scenes, PT and EN narration and tenth stamp. Existing v2 progress retained.

**Checks** 135 tests passed. Chrome checked both stories, PT and EN playback, desktop and portrait, early exit and persistence from nine to ten stamps. Build passed with bundle warning.

**Next** Physical device and native speaker checks remain open.

**Files** App.tsx, Story.tsx, foundingChapters.ts, FoundingScene.tsx, PaperStage.tsx, PaperTree.tsx, styles.css, story.css, passport.css, Passport.tsx, passportData.ts, StoryNave.ts, CityWorld.ts, public/stories/founding, story.test.ts


## 10.29 Phase 32 Graded streets and building clearance

RoadNetwork joins compatible vehicle links from both graphs, retains junction anchors, and uses quadratic bends with a maximum nominal 0.44 m midpoint deviation and stations at most 2 m apart. RoadGrade constrains a shared cubic height field along and across roads, then grades the loaded terrain under the deck. This is a visual approximation. Steep peripheral cuts can substantially change local terrain elevations. Raw survey files stay unchanged. RoadClip removes lower priority surfaces at overlaps. Pedestrian paths retain RoadDraper. CityWorld.sampleDrivingSurface(x,y) queries the vehicle triangles in local metres for StreetLife. Bridges with paving follow the deck. A separate fallback supports unmapped spans. Phase 33 uses this surface for player driving.

The 140,790 vehicle triangles were checked against 2,244 mapped buildings. StreetLots uses the generated Alcobaca table for 315 adjusted footprints and 224 additional exact footprint placements. Original records remain on disk. A symbol carries setbacks through LOD swaps. Frontage observations follow the closest new edge. Cut roofs regenerate against the new boundary. The overview and pedestrian obstacles share these changes. Adjusted the Conceicao and Misericordia model anchors and selected a courtyard entrance on a school wing. These placements and setbacks are estimated for clearance. The audit covers resting geometry, excludes unfolding motion, and does not prove physical vehicle clearance at every approach.

<!-- task phase32-roads -->
### 2026-12-13 · alcobaca · done · Graded roads and roadside building clearance

Joined and graded vehicle roads. Traffic samples the vehicle deck. Applied 315 footprint setbacks and protected nearby lots, including distant silhouettes and walking obstacles. See playbook for rebaking.

**Checks** 139 tests passed across 25 files. Typecheck and build passed with a bundle warning. 191 footprint conflicts reduced to zero across 2244 buildings. Checked 539 roadside meshes at both LODs, 220263 centreline samples and Chrome views 8, 23 and 27.

**Next** Rebake after road layout or chunk changes. Check steep outer slopes with a driving prototype and benchmark on physical mobile hardware.

**Files** src/world RoadGrade, RoadNetwork, RoadClip, RoadDraper, PavingHeight, TerrainMesh, CityWorld, PublicRealm, StreetLife, StreetLots, alcobacaSetbacks.json, ChunkManager, HouseChunkBuilder, PaperFootprint, Campuses, CardModel. tools/geo/alcobaca_setbacks.py and tests/unit roads32 and realm.


## 10.30 Phase 33 Driving in Alcobaça

The car icon in Views mounts Drive from App at city zoom. It pauses the walker and spawns on a clear vehicle segment near the map center. WASD or arrows control direction, with braking before reverse. Space brakes, R repositions facing back along a nearby available segment, Esc returns to the city at the current position. Touch buttons support simultaneous input. The dashboard shows km/h, trip metres, road name if available and obstacle notices. Traffic runs during driving. Nearby buildings stay assembled for visibility.

Driver uses a 2.46 m wheelbase bicycle model, 10 ms maximum physics steps, a 50 km/h forward cap, 18 km/h reverse cap, slope acceleration, drag and four wheel height samples. The player model reuses the paper car with roof stripes, wheel spin and steering, and brake lamps. CityWorld adjusts chase bearing, pitch, speed-dependent distance and terrain origin. A three-disc body tests WalkSpace. Traffic uses oriented rectangles and checks predicted and actual motion against the player. Contact stops the car. This is free exploration without enforcement of traffic laws or damage physics.

The road regression drives short individual stretches in both directions with static scenery, reserving end margins for wheelbase. Dynamic interactions have separate tests. The suite does not exhaust junction turn combinations or simultaneous traffic situations. Bridge rails stop at cross streets and the stadium apron clears the service road. Browser checks included the steep area around local (-633,-195), view 23 and portrait touch emulation.

<!-- task phase33-drive -->
### 2026-12-13 · alcobaca · done · Drive a cardboard car

Added PT/EN driving with keyboard and touch, slope physics, chase camera, collision stops, traffic yielding, speed and trip display. Cleared bridge rail and stadium obstructions.

**Checks** 145 tests passed across 26 files. Typecheck and production build passed with a bundle warning. 9652 isolated passes on 4826 in-bounds vehicle segments including approximately 18.5% grade. Chrome keyboard and touch emulation passed.

**Next** Benchmark physical mobile devices and exercise extended live traffic journeys through complex junctions.

**Files** src/app/App.tsx, src/components Views, Drive and drive.css, src/world Driver, CityWorld, StreetLife, Traffic, streetObstacles and PublicRealm, tests/unit driver and roads32.


## 10.31 Phase 34 Terrain details

Alcobaça uses an additional terrain layer at road scale. The local OpenStreetMap extract contains 42 parking areas, 32 individual spaces, 10 parks or gardens, 30 grass or meadow areas and 18 agricultural areas. Preserve explicit sidewalk tags. Some sidewalks, verge widths, planted yards in outer residential blocks, garden plantings, parking bay layouts and occupancy are estimated. The generator fits 1,708 estimated bays, skips marked spaces and the existing monastery row, and reserves planted tree pits. Ground finish 1 is limestone, 2 park, 3 grass, 4 cultivated ground, 5 parking, 6 garden border, 7 tagged parking spaces, 8 bay paint, 9 yards and 10 tree pits.

GroundInlays reads a 2.95 MB binary mesh asynchronously, reconstructs the graded elevations and shares indexed vertices across culling tiles. The shader uses the same fibre masks, lamp wash and ground shade as the city. StreetLife fits instanced cars to slopes and reserves parked positions before pedestrian routing. PublicRealm filters shrub candidates by slope and collision clearance. These assets do not expand the driving surface to parking bays. The generator checks the compressed coordinate grid against the full vehicle triangle index. Tests verify the shipped geometry and all isolated road passes with the added obstacles.

<!-- task phase34-terrain -->
### 2026-12-13 · alcobaca · done · Parking, gardens and pavement

Integrated terrain-following paved sidewalks, parking and markings, planted tree pits, lawns, cultivated ground and paper shrub groups. Parking layouts and untagged sidewalks are estimated. Added parked car obstacles.

**Checks** All 145 tests passed in 26 files including 9652 driving passes. Typecheck and production build passed with a bundle warning. Zero terrain inlay intersections with the vehicle deck. Chrome checked four city views.

**Next** Rebake after changes to roads or sites. Verify estimated parking and sidewalks against newer surveys and measure loading on physical phones.

**Files** tools/geo/alcobaca_ground.py, public/city-data/alcobaca/ground34.bin and ground34.json, src/world GroundInlays, CityWorld, PublicRealm, StreetLife, src/materials/MaterialPalette.ts, tests/unit/roads32.test.ts


## 10.32 Phase 35 Alcobaça places and paper stories

Views → Places (Vistas → Locais) lists 39 destinations. The map uses the same building IDs for cards, hover, keyboard targets and selection. Existing surprise actions take priority. Ordinary houses keep their manual unfold action. Automatic detail transitions still occur. Ten three-page stories add about 39 seconds each, with optional synthetic narration in Portuguese and English. The garden leads to Pedro and Inês. The health centre has a description. The hospital, Cine-Teatro and Panorama have individual stories. No new passport entries.

Venues.ts uses corrected footprints and estimated dimensions for four public buildings. Hospital way 278570744 is the site, building 509684682 is the clickable structure. Health centre way 278570740 is separate. The cinema has three west-facing doors. Panorama uses the renovated rust finish. Retail.ts replaces five generic blocks and dresses the ground floors of SPAR, My Auchan and Despensa. Signs, loads, roofs, openings and plant are illustrative. Lidl and Despensa have limited visual evidence. Selected Mapillary references in tools/geo/raw_downloads/mapillary/thumbs include 1057156498147526, 205655427896547, 5450993748303947, 222310246016284, 813845206231507, 332337161646975, 1975747822578283, 823268768599430, 223364799220033 and 1190664734691367. Historical views of MercoAlcobaça predate refurbishment.

- [Hospital history](https://scmalcobaca.pt/patrimonio/) and [health centre](https://www.ulsrl.min-saude.pt/cuidados-saude-primarios/centro-saude-alcobaca-2/)
- [Cine-Teatro](https://www.rtcp.pt/pt/espacos/cine-teatro-de-alcobaca/) and [anniversary](https://regiaodecister.pt/wp-content/uploads/2024/11/Edicao-nr.-1629-2.pdf#page=4)
- [Municipal renovation](https://www.portaldomunicipe.cm-alcobaca.pt/50787/projetos-co-financiados-pela-uniao-europeia) and [Panorama exterior](https://www.jornaldeleiria.pt/noticia/alcobaca-acolhe-finais-da-taca-de-portugal-de-andebol)
- [Market](https://portaldomunicipe.cm-alcobaca.pt/73686/maio-mes-dos-mercados), [parish mansion guide](https://www.jf-alcobacaevestiaria.pt/ficheiros/fic268_1682074034.pdf), [castle](https://www.fortalezasmultimidia.ufsc.br/impressao.php?ct=fortaleza&id_fortaleza=1423), [chapel](https://artsandculture.google.com/asset/capela-do-desterro/4wG5j4EBrhtF_g?hl=pt-PT) and [garden](https://regiaodecister.pt/2015/05/14/produtos-de-alcobaca-embalados-nos-cofres-do-amor/)
- [ALDI](https://pt.linkedin.com/posts/aldi-portugal_fazadiferen%C3%A7a-activity-6986976372275449856-2KRF), [Lidl](https://www.lidl.pt/s/pt-PT/pesquisa-de-loja/alcobaca/rua-de-leiria-1/) and [Continente](https://cntfeed-prd-as-ne.azurewebsites.net/lojas/continente-modelo-alcobaca)

<!-- task phase35-places -->
### 2026-12-15 · alcobaca · done · Places, supermarkets and local stories

Added 39 bilingual places, ten short stories with 60 voice clips, eight shop façades and four civic models. Place clicks bypass house unfolding. Architectural details are estimates.

**Checks** 148 tests across 27 files, typecheck and production build passed. Bundle warning remains. Checked shops and portrait layout in Chrome and venue clicks, cards and story controls in Codex.

**Next** Verify inferred shop details against newer photos. Check performance on real phones.

**Files** Places.ts, Retail.ts, Venues.ts, HouseChunkBuilder.ts, CityWorld.ts, ObjectHints.ts, Campuses.ts, App.tsx, Views.tsx, PlaceCard.tsx, Story.tsx, PaperStage.tsx, LocalScene.tsx, localStories.json, CSS, public/stories/places, tests/unit/places.test.ts

## 10.33 Phase 36 Driving, camera clearance and level parking

- Alcobaça's Drive selector pauses ambient motion. Selecting Cherry, Pine, Honey or a visible vehicle starts driving immediately. A traffic vehicle yields its instance, position and heading when clear. Traffic reclaims it in a free slot after exit. Parked cars start on a nearby clear road with the original instance hidden while driving.
- C or the camera button alternates a chase view with a local perspective lens 1.34 m above the road, displaced towards the left seat. The paper dashboard follows steering and speed. MapLibre continues to stream the city around the driver.
- On contact with the boundary, the driver estimates the inward normal from the local driving surface and tries tangent motion plus small inward corrections, including in reverse. The footprint uses axle and midpoint samples. Rigid obstacles, people, traffic and corners without a valid pose still stop the vehicle.
- CameraGuard indexes the 2,244 fitted overview records in 24 m cells, including courtyard rings. Near the city, it tests the path of a manual drag, leaves 1.6 m beside walls and adjusts pitch or distance for tours. The chase arm rises when blocked. Roof clearance uses estimated massing and may differ from detailed ornaments.
- The square and southern parking share one estimated local height of −0.51 m. Panorama and its western lot use −5.72 m. Both blend into the surrounding survey over 42 m after a 12 m buffer. The road solver propagates these heights along access roads. Surface layers retain their small render offsets. No survey or city data was regenerated.

<!-- task phase36-drive -->
### 2026-12-15 · alcobaca · done · Car selection, cockpit, sliding, camera collision and level parking

Pick a map car or model, switch view with C and slide along road edges. Added camera clearance and shared terrain and road heights for the square, its parking and Panorama. Roof and site heights are estimates.

**Checks** 154 tests in 28 files passed including 9,652 isolated road runs. Typecheck and build passed with a size warning. Browser checked garage, parked and moving cars, camera switch, slide, exit and both locations.

**Next** Check low-end phones and refine roof clearance for detailed landmark towers.

**Files** App.tsx, Garage.tsx, Drive.tsx, drive.css, Driver.ts, Traffic.ts, StreetLife.ts, CameraGuard.ts, CityWorld.ts, RoadGrade.ts, LevelGround.ts, driver.test.ts, cameraGuard.test.ts, roads32.test.ts

## 10.34 Phase 37 Public spaces, road geometry, stories and playable sports

- Alcobaça has 40 place cards. Parque Verde is selectable on its polygon and from Locais. The project DGT orthophoto and mapped grounds guide placement. See the [Oeste guide](https://turismodocentro.pt/wp-content/uploads/2024/03/Guia-Subregional-Oeste.pdf#page=33). The court garden includes a shallow animated fountain, trees, hedges and tiered seats. [O ALCOA](https://www.oalcoa.com/aguas-passadas-alcobaca-vai-crescendo-2/) provides historical context. Pool shape, positions and furniture are interpretive. The generator proposes 977 sites subject to slope and obstruction checks at runtime.
- The temporary paper castle follows an irregular perimeter, with seven turrets, an external tower, elevated passage, keep and cistern. [Românico Digital, pp. 214–215](https://www.romanicodigital.com/sites/default/files/pdfs/files/Alcobac%CC%A7a.pdf#page=4) provides the external tower width of 11.3 m and the 14.3 × 8 m keep. The [1826 Taylor engraving catalogue](https://www.gravuras-antigas.com/product_info.php?products_id=64621) describes ruins. Only the catalogue description was available. Heights, apertures and reconstructed profiles are estimates.
- StreetLots refits six damaged lots, including lid_185 moved beside the bank row. lid_112 and lid_208 are bridge surfaces excluded from building rendering. Original source records stay intact. Crossfall corrections taper through intersections and sharp bends. On the reference network 90% of 61,263 sampled sections had less than 0.8% lateral grade. Residual banking remains at junctions. Driver shows a nearby named road with a qualifier when the current segment lacks a name.
- Ten local stories have new illustrated second spreads. At the stadium and tennis club, visitors can watch the miniature animation or start a separate lazy-loaded canvas match against the computer. Tennis uses directed strokes and bounces to five points. Football has one field player per side with automated goalkeepers to three goals. Both use simplified rules, audio, pause, replay and keyboard or touch controls. The 3D previews share a sphere mesh.

<!-- task phase37-parks-sports -->
### 2026-12-15 · alcobaca · done · Parks, castle, roads, stories and playable sports

Added Parque Verde, court pond, park and parking details, castle reconstruction, illustrated stories, tennis and football. Fixed terrain startup, six cut lots and two bridge returns. Reduced road tilt and added driving street labels.

**Checks** 161 tests in 29 files passed including 9,652 road runs. Typecheck and build passed with a size warning. Browser checked sports, castle, driving labels, story and terrain.

**Next** Review residual tilt near junctions and test touch performance on a low-end phone. Castle heights, pond and moved lots are estimates.

**Files** Parks.ts, alcobaca_parks.py, alcobacaParks.json, alcobacaStreetNames.json, PublicRealm, ObjectHints, Surprises, CityWorld, Places, Castle, StreetLots, ChunkManager, RoadGrade, RoadNetwork, Drive, Driver, App, PlaceCard, StoryDetails, LocalScene, Sports, match, matchArt, sports.css, unit tests and docs

## 10.35 Phase 38 Cultural venues, games and display adaptation

### Cultural places
- The Armazém das Artes (way 280914516) faces Rua Engenheiro Duarte Pacheco. Its illustrated story moves from barrels by the Baça to a sculpture and a gallery. See [Cistermúsica](https://www.cistermusica.com/2014/armazem-das-artes) and the [Portuguese contemporary art network](https://rpac.pt/equipamentos/armazem-das-artes/).
- The Museu do Vinho site (OSM 281953886) is an enclosure. Eight wings (500523782 through 500523789) share the card, with the primary entrance interpreted on 500523787. Whitewash, red shutters, lettering, circular openings and a jar refer to [museum imagery](https://whichmuseum.es/museo/museu-do-vinho-de-alcobaca-47491). The story follows grapes through the press and into the collection. [Local parish history](https://www.jf-alcobacaevestiaria.pt/freguesia/locais-a-visitar/museu-nacional-do-vinho).
- Montebelo (1120306745) has its own hit target in the monastery complex. The arch rhythm, window spacing and portal are interpretive. The paper story shows the cloister, architectural drawing and illuminated guest rooms. See [the rehabilitation project](https://stonebyportugalawards.assimagra.pt/nomeados/recuperacao-historica-hotel-montebelo-mosteiro-de-alcobaca/) and [hotel opening](https://www.grupovisabeira.com/assets/pr-inauguracao_montebelo-mosteiro-alcobaca.vf.pdf).
- Use the existing DGT and OSM ground plans and roof network as geometry sources. The arts centre and hotel have road setbacks. Project eaves onto the fitted walls. Decorative details are estimates. The local orthophoto did not cover the museum. New art is authored SVG. Each of the nine pages has Portuguese and English Piper narration. Audio is fetched only with narration enabled.

### Sports, sky and responsive behaviour
Rita and Diogo replace the generic scoreboard opponent. Easy tennis offers ball tracking, slower exchanges and larger hit tolerance. Easy football reduces pressure and assists aim. Challenge retains manual play. Players can change level after pausing or finishing, starting a fresh match. Key and pointer inputs are tracked by source. Drag between buttons within one group while holding a second touch in the other group.

Map resolution is limited to the lower of device pixel ratio and the display budget, with a floor of one CSS pixel per physical sample on high-density devices. Touch and low-core configurations have lower caps. Three cloud layers advance at separate speeds only when visible with cloud cover and animation enabled. Reduced motion stops their drift. Games, cards, garage, cockpit, toolbar and stories use responsive layouts or safe-area offsets. These changes do not constitute a frame rate guarantee.

Static projections, rendered SVG spreads, match simulations, local MP3 responses, density calculations and automated checks were verified. Browser interaction, rotation and sustained performance on physical devices remain to be tested.

## 10.36 Phase 39 Craft Paper Explorer

The main traveler draws on WanderPop_ANTIGRAVITY_COMPLETE_V3/01_REFERENCE_IMAGES/Craft Paper Explorer Character Sheet.png. A wide corrugated hat, blue ribbon, layered white hair and moustache, warm cheeks, waistcoat, stitches, satchel with an abbey emblem and rolled map distinguish the close view. The regional SVG marker echoes this design.

One indexed SkinnedMesh uses vertex colours and the shared paper grain. Ten bones animate the head, body, sleeves, legs and boots. Foot angles and hip height compensate for the stride. Reduced motion keeps a neutral pose. Footprints remain a separate instance batch of up to 48 and the ground shadow is separate.

Zoom 19 builds and caches the close model. Zoom below 18.65 restores the distant model. Both use the same skeleton. The traveler releases geometry, skeleton, shadow and footprint resources on teardown. The palette owns the paper material. The Blender preview uses posed vertices and studio lighting. Verify the app lighting separately.

## 10.37 Phase 40 Free walk

The Alcobaça city toolbar offers A pé / Walk. A free tour starts at the traveler when within 12 m of the map centre. Otherwise it searches for an open spot near the centre, falling back to the traveler if needed. The tour pauses the existing route. On exit the hero remains where the walk ended. Tap a street to plan from there or replay to restore the guided itinerary.

W/S or up/down advance and back up. A/D or left/right turn. Touch pads accept simultaneous movement and steering. Drag to turn and drag vertically in eye view to look up or down. C switches between elevated rear, front and first person. Buttons or 1–3 choose 0.8, 1.5 or 3.6 m/s. R or Auto keeps walking forward until stopped, blocked or focus is lost. Escape or Exit returns to the map. The distance display counts actual movement including reverse.

The walker uses local metres and steps of at most 25 ms. Terrain bounds leave a 3 m margin. WalkSpace, including mapped trees, street furniture and parked cars, plus moving traffic constrain movement. PublicRealm supplies pavement, bridge and stair elevations. The exterior camera lifts beside buildings. The hero uses human scale in this mode and the eye is 1.61 m above the walking surface. MapLibre follows the hero while the Three.js perspective lens renders the view. Automated simulations check all three views at 39 city presets. Coverage is limited to the sampled paths.

## 10.38 Phase 41 GitHub and Vercel

The static site builds with Node 24 and the npm lockfile. Vercel installs with `npm ci` and serves Vite's `dist/` directory. The city and language are selected through query parameters on the root page. Published city assets include both sets of chunk files, geometry, textures and local story audio. The OpenFreeMap service supplies the default map. The optional variables in `.env.example` are public build inputs.

<!-- task phase38-culture-devices -->
### 2026-12-15 · alcobaca · done · Cultural places, difficulty levels, clouds and device controls

Added three cultural models and bilingual stories. Rita and Diogo offer Easy and Challenge. Added cloud drift, sliding multi-touch controls, safe areas and display budgets.

**Checks** 168 tests in 30 files, typecheck and build passed with a bundle warning. Inspected static projections and nine spreads. All 18 audio responses matched. Live browser unavailable.

**Next** Check touch, story playback, cockpit, clouds and rotation in a browser and on phones and tablets. Facade details are estimates.

**Files** src/world/Culture.ts, Places, Venues, Retail, HouseChunkBuilder, PaperSky, CityWorld, App, display, CultureScene, StoryDetails, LocalScene, Story, localStories.json, public/stories/places, Drive, Sports, match, padInputs, CSS, index.html, tests/unit/phase38.test.ts, docs

<!-- task phase39-explorer -->
### 2026-12-15 · alcobaca · done · Craft Paper Explorer traveler

Rebuilt the traveler and map marker from the character sheet. One skinned mesh, two detail levels, shared paper grain, articulated boots and stitched pack.

**Checks** 171 tests across 31 files, typecheck and build passed with a bundle warning. Inspected Blender render and verified foot contact for 135 frames.

**Next** Check WebGL appearance and profile physical phones and tablets.

**Files** src/character/Explorer.ts, src/character/Traveler.ts, src/character/explorer.svg, src/app/App.tsx, src/world/CityWorld.ts, src/materials/MaterialPalette.ts, tests/unit/explorer.test.ts, docs

<!-- task phase40-free-walk -->
### 2026-12-15 · alcobaca · done · Free walk with the traveler

Added A pé beside Conduzir. Three cameras, three paces, continuous walking, touch and keyboard movement, off-road collisions and return to the last position.

**Checks** 180 tests in 32 files, typecheck and build passed with a bundle warning. Simulated 39 city views. HTTP checks passed. Browser unavailable.

**Next** Verify WebGL framing, simultaneous touch and rotation on phones and tablets.

**Files** src/app/App.tsx, src/components/Views.tsx, Walk.tsx, walk.css, src/world/FootTour.ts, CameraGuard.ts, CityWorld.ts, src/character/RouteFollower.ts, Traveler.ts, tests/unit/footTour.test.ts, roads32.test.ts, docs

<!-- task phase41-publish-prep -->
### 2026-12-15 · all · done · Prepare GitHub and Vercel release

Configured Vercel and Node 24, documented the first Git push, and excluded local files, backups and the unused HDRI.

**Checks** Remote returned no refs. Clean copy built and passed 180 tests and 551 HTTP checks. Vite still warns about large JS bundles.

**Next** Push to GitHub and import into Vercel when publication is requested.

**Files** .gitignore, package.json, package-lock.json, vercel.json, README.md, docs

<!-- task phase42-github-upload -->
### 2026-12-15 · all · done · Publish the app to GitHub

Initialized Git on main and uploaded the validated source and both city datasets to miguelaziobox/wanderpop. Vercel deployment remains pending.

**Checks** Initial commit 47e3a62 created the remote main branch. Audited all 976 staged files against the clean release copy.

**Next** Import the GitHub repository into Vercel when requested.

**Files** Application source, public assets, tests, project docs and release configuration

<!-- task phase43-vercel-production -->
### 2026-12-15 · all · done · Deploy GitHub main to Vercel production

Linked the Vercel project to miguelaziobox/wanderpop and deployed GitHub main at d723b7c. Production domain is https://wanderpop-lemon.vercel.app.

**Checks** Vercel Ready. 180 automated tests and 654 public HTTP checks passed. Browser access unavailable for interactive WebGL QA.

**Next** Run a browser interaction check when browser access is available.

**Files** docs and local verification script in output

<!-- task phase44-context-tools -->
### 2026-12-16 · all · done · Compact context and workflow for new cities

Updated the skill, startup context and archive. Added a Node command for city instructions and short, targeted history searches.

**Checks** Verified the startup budget, city sections, archive search limits, missing results and synchronized checkpoints.

**Next** For new cities, start with the skill and the city command.

**Files** .agents/skills/wanderpop-city/SKILL.md, docs, README.md, tools/project-context.mjs

<!-- task phase45-driving -->
### 2026-12-16 · alcobaca · done · Child-friendly driving and traffic recovery

Drag to orbit, pinch or scroll for range. Cockpit wheel and pedals, H horn, assisted following, queue detours, checked U-turns, walker reversal and stable paint with simpler shading on ≤4 cores.

**Checks** 187 tests, types and build passed. Local browser tested orbit and pedals in phone layouts. No physical device test.

**Next** Verify paint and multitouch on a low-end phone before release.

**Files** src/components/{Drive.tsx,driveGestures.ts,drive.css}, src/world/{Traffic,Driver,StreetLife,CityWorld}.ts, tests/unit/flow45.test.ts, docs/START_HERE.md

<!-- task phase46-wheel -->
### 2026-12-16 · alcobaca · done · Shared steering controls

Exterior and cockpit share a larger wheel, centered gauges, horn hub (H) and three pedals. Exterior scene drags still orbit. Keep wheel and orbit pointer ownership separate.

**Checks** 187 tests, types and build passed. Checked desktop layout and both views at 360×700. Drove, steered and braked outside.

**Next** Verify multitouch and paint on a low-end phone.

**Files** src/components/Drive.tsx, src/components/drive.css

<!-- task phase47-head-on -->
### 2026-12-16 · alcobaca · done · Clear head-on driving blocks

Oncoming traffic reverses along its lane when clear, signals queued cars to back up and retries mapped exits after 6 m. Preserve signed speed for walker checks.

**Checks** Types, build and 193 tests passed, including six head-on and clearance scenarios.

**Next** Check real-device traffic on narrow streets, paint and multitouch.

**Files** src/world/Traffic.ts, tests/unit/headOn.test.ts, docs/START_HERE.md

<!-- task phase48-production -->
### 2026-12-16 · all · done · Publish driving update to production

Pushed aeba93c to GitHub main. The linked Vercel deployment serves the new driving build at wanderpop-lemon.vercel.app.

**Checks** 193 tests and 654 production HTTP checks passed. Served assets match the local build.

**Next** Continue real-device driving checks when available.

**Files** Release commit aeba93c and project closeout documents

<!-- task phase49-mobile -->
### 2026-12-16 · all · done · Manual walk start and mobile controls

Enter the city idle. Added fullscreen, independent horn touches, draggable sports balls and racket or shot controls.

**Checks** 194 tests, types and build passed. Browser verified idle entry, fullscreen and both sports. Simulated horn plus pedal.

**Next** Check Android system bars and multitouch on hardware.

**Files** src/app/App.tsx, src/camera/CameraCoordinator.ts, src/components/{MapControls,Drive,Sports,FullscreenButton}.tsx, sports.css, src/styles.css, src/locales, tests/unit/phase38.test.ts

<!-- task phase50-production -->
### 2026-12-16 · all · done · Release the mobile controls update

Pushed 18be75d to GitHub main and verified the linked Vercel production deployment.

**Checks** 194 tests passed. 654 production HTTP checks passed. Served assets match the local build.

**Next** Verify Android system bars and multitouch on a physical device.

**Files** Release commit 18be75d and the project closeout documents

<!-- task phase51-balloon -->
### 2026-12-16 · alcobaca · done · Fly a balloon from Monastery Square

Voar or a tap swaps the supplied balloon art. Flight follows terrain and roof meshes with 0–6 m manual lift. Nearby footprints bound travel.

**Checks** 198 tests and build passed with a bundle warning. Chrome checked PT/EN, direct boarding, touch, return, drive and walk.

**Next** Check on physical phones. Local only.

**Files** App, Views, styles, Flight, flight.css, Balloon, BalloonFlight, CityWorld, ObjectHints, ChunkManager, balloon.test.ts, public/city-data/alcobaca/balloon*.webp, docs

<!-- task phase52-balloon-3d -->
### 2026-12-16 · alcobaca · done · 3D balloon and flight controls

Textured mesh and Explorer board at (-157,-77). Floor 27 m above ground and 7 m above roofs, plus 0–22 m lift. Drag to orbit, C to reset, Shift or 2× for 108 km/h.

**Checks** 201 tests passed. Build passed with size warning. Chrome checked picking, orbit, zoom, boost and touch.

**Next** Physical device QA. Local only.

**Files** Balloon.ts, BalloonFlight.ts, CityWorld.ts, driveGestures.ts, Flight.tsx, flight.css, balloon.test.ts, docs

<!-- task phase53-flight-steering -->
### 2026-12-16 · alcobaca · done · Balloon steering and house animation

Drag steers by default. V toggles free orbit. Up and down advance and reverse. Added 30 m around roofs and restored in-flight unfolding unless reduced motion is on.

**Checks** 203 tests and build passed with a size warning. Chrome checked steering, reverse and folding at 2×.

**Next** Physical device QA. Local only.

**Files** BalloonFlight.ts, CityWorld.ts, Flight.tsx, flight.css, balloon.test.ts and docs

<!-- task phase54-balloon-range -->
### 2026-12-16 · alcobaca · done · Extend balloon range

Flight reaches 150 m from building cells, up from 30 m. Terrain bounds still apply. Overlapping margins connect neighbourhoods.

**Checks** 205 tests and build passed with a size warning. Southeast from the square reached 2 km vs 158 m.

**Next** Local only. Check on a phone.

**Files** BalloonFlight.ts, balloon.test.ts and docs

<!-- task phase55-terrain-flight -->
### 2026-12-16 · alcobaca · done · Fly to every terrain edge

Removed footprint limits. Full terrain bounds, 120 m lift above automatic clearance, 12 m/s vertical control and a longer camera range for steep views.

**Checks** 208 tests and build passed with a size warning. Chrome verified tilt and zoom at 148 m above the square.

**Next** Local only. Physical phone QA pending.

**Files** BalloonFlight.ts, CityWorld.ts, Flight.tsx, balloon.test.ts and docs

<!-- task phase56-balloon-production -->
### 2026-12-16 · alcobaca · done · Release balloon flights

Pushed b78cc93 to GitHub main and verified the linked Vercel production deployment.

**Checks** 208 tests and 656 production HTTP checks passed. Served assets including both balloon textures match the local build.

**Next** Physical phone QA pending.

**Files** Balloon release b78cc93 and four project records

<!-- task phase57-tablet-camera -->
### 2026-12-16 · all · done · Tablet camera controls

Added tap and hold arrows for rotation and tilt on the map and in flight. Flight respects steering mode.

**Checks** 208 tests and build passed. Emulated tablet checks confirmed stable zoom and center.

**Next** Physical tablet QA pending. Local only.

**Files** src/app/App.tsx, src/components/{MapControls,CameraAxes,Flight}.tsx, src/components/cameraAxes.css, docs/START_HERE.md

<!-- task phase58-tablet-production -->
### 2026-12-16 · all · done · Release tablet camera controls

Pushed 0d2f8cb to GitHub main and verified the linked Vercel deployment.

**Checks** 208 tests and 656 production HTTP checks passed. Served assets match the local build.

**Next** Physical tablet QA pending.

**Files** Tablet camera release 0d2f8cb and four project records

<!-- task phase59-child-driving -->
### 2026-12-17 · alcobaca · done · Child-friendly driving and street signs

Clear moving cars within 32 m while driving. Show named roads on hover in map and car views. Added pedal, camera, walking and menu icons.

**Checks** 209 tests and build passed. Chrome checked named streets, driving and mobile icons.

**Next** Local only. Physical tablet QA pending.

**Files** Traffic, StreetLife, Driver, CityWorld, ObjectHints, Drive, Views, Walk, drive.css, walk.css, flow45.test.ts and project records

<!-- task phase60-yielding-traffic -->
### 2026-12-17 · alcobaca · done · Coordinate traffic around the driver

Replaced car removal with steering and reverse prediction. Two nearby cars take priority. Others slow or back up along their lane when clear.

**Checks** 212 tests and build passed. Chrome counted 332 traffic cars before, during and after driving.

**Next** Local only. Physical tablet QA pending.

**Files** Traffic.ts, StreetLife.ts, Driver.ts, tests/unit/flow45.test.ts, project records

<!-- task phase61-street-labels -->
### 2026-12-17 · alcobaca · done · Label every road

Map and dashboard use mapped names or local WP codes with nearby names. Vehicle pavement takes priority over paths.

**Checks** 213 tests and build passed. Chrome checked named and unnamed roads at different zoom levels and in driving mode.

**Next** Local only. WP codes are game references.

**Files** Driver.ts, CityWorld.ts, ObjectHints.ts, Drive.tsx, drive.css, phase37.test.ts and project records

<!-- task phase62-camoes -->
### 2026-12-17 · alcobaca · done · Correct Rua Luís de Camões

Assigned Rua Luís de Camões to way/119965897 using the reported street and postal location. Unnamed roads show only their WP code.

**Checks** 214 tests and build passed. Chrome checked Camões and Vieira Natividade separately and the driving label.

**Next** Local only. Full street boundaries inferred from the mapped way.

**Files** src/world/Driver.ts, tests/unit/phase37.test.ts and project records

<!-- task phase63-abbey -->
### 2026-12-17 · alcobaca · done · Monastery interior

Ten stylised 3D rooms, guided walks, 30 finds, PT/EN stories and separate stamps.

**Checks** 217 tests and build passed. Chrome checked progress, guide, re-entry and full EN kitchen.

**Next** Local only. Verify FPS and memory on devices.

**Files** src/abbey, public/stories/abbey, App.tsx, CityWorld.ts, Walk.tsx, PlaceCard.tsx, Passport.tsx, passport.css, styles.css, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md

<!-- task phase64-abbey-plan -->
### 2026-12-18 · alcobaca · done · Rebuild abbey from references

Remodelled ten interiors, mapped reciprocal passages and routed visits via the cloister.

**Checks** 218 tests and build passed. Chrome checked rooms, walking, guide and 30 finds.

**Next** Local only. Approximate dimensions, virtual Cardinal access.

**Files** src/abbey/{layout,architecture,masonry,paper,interior}.ts, Visit.tsx, visit.css, details.json, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/ABBEY_PLAN.svg, docs/START_HERE.md

<!-- task phase65-abbey-card -->
### 2026-12-18 · alcobaca · done · Cardboard interiors

Shared exterior fibres, curved ribs, layered piers, window light, contact shadows and detailed furnishings.

**Checks** 220 tests and build passed. Chrome checked ten rooms, 30 finds and emulated touch.

**Next** Local only. Measure on physical tablets.

**Files** src/abbey/{cardStock,mouldings,architecture,masonry,paper,interior}.ts, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md

<!-- task phase66-abbey-entry -->
### 2026-12-18 · alcobaca · done · Abbey entrances

78 m model nave, central pews only, solid dorm landing and animated arrivals.

**Checks** 223 tests and build passed. Chrome checked stairs, door transitions and 30 finds.

**Next** Local only. Verify on tablet.

**Files** src/abbey/{layout,interior,masonry,architecture,cardStock}.ts, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md

<!-- task phase67-ui-concepts -->
### 2026-12-20 · alcobaca · done · Four UI concepts

Reference images only. Travel bar, fan, paper tabs and backpack. App unchanged.

**Checks** Reviewed tablet and phone mockups. 223 tests last passed in phase 66.

**Next** Await design choice before implementation.

**Files** Preview images in Codex generated_images. No source changes.

<!-- task phase68-travel-bag -->
### 2026-12-20 · alcobaca · done · Traveller backpack UI

Animated fan, paper and wood controls, compact compass and contextual monastery menu.

**Checks** 227 tests and build passed. Chrome checked PT/EN, touch, reduced motion and vehicles.

**Next** Local preview. Physical device QA pending.

**Files** public/travel-kit.png, src/app/App.tsx, src/components/{TravelBag,Views,CameraAxes,MapControls,FullscreenButton,Story,Drive,Passport,PlaceCard,Walk}.tsx, src/components/travelBag.css, src/abbey/Visit.tsx, src/styles.css, tests/unit/travelBag.test.ts, docs/{ABBEY_VISIT,START_HERE}.md

<!-- task phase69-brand-concepts -->
### 2026-12-20 · alcobaca · done · Brand previews

Four boards. Monastery plaque, luggage tag, tile and pop-up book.

**Checks** Reviewed tablet and phone concepts.

**Next** Implement selected pop-up book.

**Files** Codex generated_images folder. No app changes.

<!-- task phase70-book-logo -->
### 2026-12-20 · alcobaca · done · Pop-up book logo

City ribbon on desktop and tablet. Compact artwork on phones.

**Checks** 228 tests and build passed. Chrome checked both cities and six screen sizes.

**Next** Local preview. Physical device QA pending.

**Files** BookLogo.tsx, App.tsx, styles.css, travelBag.css, passport.css, public/pop-up-book*.webp, travelBag.test.ts

<!-- task phase71-market-district -->
### 2026-12-20 · alcobaca · done · Camões, Brilhante and Gafa

Eight villas, split market frontage, Gafa and blue neighbour. Shared collision plan.

**Checks** 231 tests passed, build OK, five Chrome views.

**Next** Confirm any other missing houses with local photos.

**Files** src/world/MarketDistrict.ts, MarketDetails.ts, StreetLots.ts, ChunkManager.ts, CityWorld.ts, HouseChunkBuilder.ts, Places.ts, Retail.ts, src/schemas/citySchema.ts, tests/unit/{marketDistrict,roads32,phase37}.test.ts. DGT Ortos2018, 2 m MDS/MDT, Mapillary frames 331380318336534, 495398781886683, 153791763423048, 812876886301890, 199326865369931, 221786689408676, 430342035036298, 308460057542607. Estimated villa near (38,582) from street views only. Market parcel divided into five volumes with eaves estimated at 6.15–23.6 m. Gafa estimate 24.6 m. Check overview slots after regeneration.

<!-- task phase72-nave-concepts -->
### 2026-12-20 · alcobaca · done · Abbey nave concepts

Four concept images. Ivory paper, birch, kraft and pop-up.

**Checks** Visually checked four views.

**Next** Await art direction choice.

**Files** output/mosteiro72/*.png and prompts.txt. No app changes.

<!-- task phase73-kraft-abbey -->
### 2026-12-20 · alcobaca · done · Abbey concept gallery

Selected kraft nave 03 and nine new room images. No app changes.

**Checks** Ten 1536 × 1024 PNGs and gallery packaged.

**Next** Use kraft as visual reference.

**Files** output/mosteiro73/galeria.html, prompts.txt, 01–10 PNG, output/WanderPop-Mosteiro-Kraft.zip. The images are visual interpretations, not a survey.

<!-- task phase74-kraft-rooms -->
### 2026-12-20 · alcobaca · done · Kraft rooms

Ten rooms in layered kraft and birch. Furniture unfolds on entry.

**Checks** 234 tests, build, 10 rooms, touch guide and gallery passed.

**Next** Check on physical tablet.

**Files** src/abbey/{reveal,furnishings,azulejo,architecture,cardStock,interior,layout,masonry,mouldings,paper}.ts, tests/unit/abbey.test.ts, docs/{ABBEY_VISIT,START_HERE}.md, output/Mosteiro-WanderPop.html

<!-- task phase75-church-map -->
### 2026-12-20 · alcobaca · done · Abbey map and church

One church, nine chapels, distinct tombs, St Bernard and map jumps.

**Checks** 235 tests, build, 10 jumps, walking and guide passed.

**Next** Check tablet performance.

**Files** src/abbey/{church,masonry,architecture,layout,interior,cardStock,furnishings,Visit,visit.css,Collection,details.json,stories.json}, tests/unit/abbey.test.ts, docs/{ABBEY_VISIT,START_HERE}.md

<!-- task phase76-map-hints -->
### 2026-12-20 · alcobaca · done · Map hints

Pinned full screen and added grouped, tappable arrows for city activities.

**Checks** 238 tests and build passed. Chrome desktop and emulated touch checked.

**Next** Check full screen on physical tablets.

**Files** src/app/App.tsx, src/components/{FullscreenButton,Views,Story,Sports,Keepsake,Passport}.tsx, src/components/{mapTools,drive,travelBag}.css, src/styles.css, src/world/{ObjectHints,CityWorld}.ts, tests/unit/{surprises,travelBag}.test.ts, docs/START_HERE.md

<!-- task phase77-detail -->
### 2026-12-20 · alcobaca · done · Hints and clarity

No tree or folding house arrows. Gentle contrast and sharpening.

**Checks** 239 tests, build, Chrome and touch emulation passed.

**Next** Check on physical tablets.

**Files** index.html, src/styles.css, src/world/ObjectHints.ts, src/components/mapTools.css, tests/unit/surprises.test.ts, docs/START_HERE.md

<!-- task phase78-colour -->
### 2026-12-20 · alcobaca · done · Colour and hints

No horn arrows. Cool shadows, warm highlights, soft vignette.

**Checks** 239 tests, build and Chrome touch checks passed.

**Next** Check on physical tablets.

**Files** index.html, src/styles.css, src/world/ObjectHints.ts, src/components/mapTools.css, tests/unit/surprises.test.ts, docs/START_HERE.md

<!-- task phase79-focus -->
### 2026-12-20 · alcobaca · done · Depth of field

Dim macro blur with the same masks. Focus stays bright.

**Checks** 239 tests, build, Chrome and touch emulation passed.

**Next** Check on physical tablets.

**Files** src/styles.css, docs/START_HERE.md

<!-- task phase80-pedro-quarter -->
### 2026-12-20 · alcobaca · done · D. Pedro I block

Two wings, shops, passage, parking and trees by the school.

**Checks** 240 tests, build and six Chrome views passed.

**Next** Verify estimated heights on site.

**Files** src/world/{PedroQuarter,MarketDistrict,MarketDetails,CityWorld,PublicRealm,SchoolGrounds,CameraGuard}.ts, tests/unit/{marketDistrict,phase37,roads32}.test.ts. DGT Ortos2018 EPSG:3763 and Mapillary 5617659791609885, 778945542677847, 534194427576891, 333270611547682, 1428226100863620, 1164919270637337, 867087347567535, 531093894723231, 1085000092025157. Estimated five floors, eaves 14.95–16.05 m. Manual layout (800,170) rotated 10 degrees, 4.5 m raised link above way/281953897. c_7_1 slot 1 and c_8_1. No source rebuild.

<!-- task phase81-ic9 -->
### 2026-12-20 · alcobaca · done · EN 8 to IC9

Two slips and 790 m of access to the east edge, cars only.

**Checks** 241 tests, build and four Chrome views passed.

**Next** IC9 junction beyond terrain.

**Files** tools/geo/{alcobaca_ic9,outer_streets,alcobaca_ground}.py, public/city-data/alcobaca/{extra_roads.json,ground34.bin}, src/schemas/citySchema.ts, src/world/{RoadNetwork,RoadDraper,Driver}.ts, tests/unit/roads32.test.ts. OSM city17 ways 849054031, 255788781, 849054030, 849054504, 849054505, 581290539. Run alcobaca_ic9 after outer_streets or use its integrated import before deck export and ground bake. Clip at x=1449. Widths estimated from lanes. Use only finishes 1,3,9 within 20m by 8m cell centre for a local ground patch. Retain prior ground34.json. 17 links, no walk graph change.

<!-- task phase82-open-preview -->
### 2026-12-20 · alcobaca · done · Open local preview

Opened WanderPop in the Codex browser.

**Checks** Verified title and interactive map controls.

**Next** IC9 junction beyond terrain.

**Files** No application files changed.

<!-- task phase83-production -->
### 2026-12-20 · all · done · GitHub and Vercel release

Published d6320ca with the abbey visit, menus and IC9 access.

**Checks** 241 tests and 780 production HTTP checks passed.

**Next** IC9 junction beyond terrain.

**Files** GitHub main at d6320ca12bab4a2c0819e8d50bb0e6360bee04c1 and four local project records.

<!-- task alcobaca-front-mesh -->
### 2026-12-26 · alcobaca · partial · West front from photos

Rebuilt the west front mesh and generated its JSON before interruption.

**Checks** 5719 faces exported, integration pending.

**Next** Align palette and steps, remove old figures, test.

**Files** assets/blender/west_front.py, src/world/abbey.json

<!-- task alcobaca-west-front -->
### 2026-12-26 · alcobaca · done · West front and square

Integrated photo-based stonework, belfries, rose, portal, wings, stair and walking bounds. Reframed view 39.

**Checks** 244 tests passed. Build passed with chunk size warning. Matching exports. Chrome 1280x850 and 390x844 verified.

**Next** Keep photographed proportions distinct from surveyed dimensions.

**Files** assets/blender/west_front.py, src/world/{abbey.json,PaperFootprint,AbbeyEntrance,PublicRealm,CardModel,Frontage,HouseChunkBuilder}, src/app/App.tsx, src/components/Views.tsx, tests/unit/westFront.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md

<!-- task phase84-tablet-release -->
### 2026-12-26 · all · done · Tablet performance and release

Published 8bd9fcc with open backpack, responsive controls, lighter touch rendering and Alcobaça west front.

**Checks** 245 tests, build, 777 production HTTP checks and four Chrome touch layouts passed.

**Next** Measure on physical tablet if available.

**Files** src/app, src/components, src/world, src/styles.css, public/travel-kit.webp, tests/unit, docs, assets/blender/west_front.py

<!-- task phase85-north-square -->
### 2026-12-26 · alcobaca · done · North façade and backpack

Added north wing masonry and view 42. Touch shortcuts dock by orientation.

**Checks** 246 tests and build passed. Six emulated layouts checked.

**Next** Physical device QA.

**Files** AbbeyNorth.ts, Frontage.ts, PaperFootprint.ts, HouseChunkBuilder.ts, App.tsx, Views.tsx, travelBag.css, frontages.test.ts, ABBEY_VISIT.md

<!-- task phase86-north-reference -->
### 2026-12-26 · alcobaca · done · North square

Modelled portal, fountain, oculus and stepped terrace from three photos.

**Checks** 246 tests and build passed. Checked view 42 in Chrome.

**Next** Check on tablet.

**Files** AbbeyNorth.ts, HouseChunkBuilder.ts, PublicRealm.ts, Views.tsx, frontages.test.ts, realm.test.ts, ABBEY_VISIT.md

<!-- task phase87-release -->
### 2026-12-26 · alcobaca · done · Production release

Published 068f87e to GitHub main and Vercel.

**Checks** View 42 HTTP 200. JS and CSS identical to dist.

**Next** Physical tablet QA.

**Files** Phase 85 and 86 changes

<!-- task phase88-mobile -->
### 2027-01-01 · alcobaca · done · Mobile rendering

Cull traffic and surface tiles on touch. Reuse stationary chunk scans.

**Checks** 247 tests and build passed. Chrome touch emulation, same view, 35% fewer triangles.

**Next** Verify FPS on physical devices.

**Files** CityWorld, StreetLife, TerrainMesh, terrainTiles, ChunkManager, phase22 and chunkState tests, START_HERE

<!-- task phase89-release -->
### 2027-01-01 · all · done · Mobile release

Published ca5ebc0 to main and Vercel.

**Checks** HTTP 200. JS, CSS and both manifests match dist.

**Next** Physical device QA.

**Files** Phase 88 code, tests and project records

<!-- task phase90-mobile -->
### 2027-01-01 · all · done · Mobile performance

Cull faces and trees. Optimize traffic.

**Checks** 251 tests and build OK. Chrome 3x CPU, phone 29 to 38 FPS, tablet 22 to 29.

**Next** Local only. Device QA.

**Files** src/world/{DrawRuns,BalloonFlight,ChunkManager,CityWorld,Groves,ObjectHints,PaperFootprint,PaperSky,StreetLife,Traffic}.ts, tests/unit/mobileRendering.test.ts, docs/START_HERE.md

<!-- task phase91-release -->
### 2027-01-01 · all · done · Mobile release

Published 1aace77 to main and Vercel.

**Checks** HTTP 200. JS, CSS and both manifests match dist.

**Next** Physical device QA.

**Files** Phase 90 code, tests and project records

<!-- task phase92-startup -->
### 2027-01-01 · all · done · Faster startup

Inline loader. Start map before 3D. Skip debug data.

**Checks** 254 tests and build OK. Simulated slow map 5.4s to 2.4s. Retry OK.

**Next** Local only. Device QA.

**Files** index.html, main, mount, startup, App, Flight, BalloonFlight, Campuses, campusKeys, cityZoom, ChunkManager, CityWorld, Places, startup tests and START_HERE

<!-- task phase93-release -->
### 2027-01-01 · all · done · Startup release

Published b603cc9 to main and Vercel.

**Checks** HTTP 200. Loader and 14 JS/CSS files verified.

**Next** Physical device QA.

**Files** Phase 92 startup code, tests and docs

<!-- task phase94-streets -->
### 2027-01-01 · alcobaca · done · Street review

Views 43–45. Castelo, Afonso Lopes Vieira and Carolino streets and facades from Oct 2019 panoramas.

**Checks** 256 tests and build OK. Touch layouts checked locally.

**Next** Check on devices. Review Miguel Bombarda.

**Files** docs/ALCOBACA_STREETS.md, src/world/{AlcobacaRows,AlcobacaStreets,RowDetails,MarketDistrict,MarketDetails,ObservedFronts,PublicRealm,StreetLots,RoadNetwork,CityWorld}.ts, src/components/Views.tsx, tests/unit/{marketDistrict,roads32,phase37}.test.ts

<!-- task phase95-hillside -->
### 2027-01-01 · alcobaca · done · Hillside streets

Views 46–48. Miguel Bombarda, Cândido dos Reis and Maria e Oliveira. Fronts, walls, walks and markings.

**Checks** 257 tests and build OK. Touch views checked locally.

**Next** Check against recent street photos.

**Files** docs/ALCOBACA_STREETS.md, src/world/{AlcobacaRows,AlcobacaStreets,PublicRealm,RowDetails}.ts, src/components/Views.tsx, tests/unit/{marketDistrict,roads32}.test.ts

<!-- task phase96-release -->
### 2027-01-01 · alcobaca · done · Street release

Published b9b0fdd to main and Vercel. Views 43–48.

**Checks** 257 tests and build OK. 14 live assets matched. Checked both touch layouts.

**Next** Physical device QA.

**Files** Phase 94 and 95 streets, buildings, views, tests and docs

<!-- task phase97-terminal -->
### 2027-01-01 · alcobaca · done · Combatentes

Added four buildings in front of the terminal and view 49. Local only.

**Checks** 258 tests and build OK. Checked 390 and 960 px.

**Next** Live remains b9b0fdd.

**Files** AlcobacaRows, RowDetails, MarketDistrict, Views, marketDistrict and phase37 tests, ALCOBACA_STREETS, START_HERE

<!-- task phase98-release -->
### 2027-01-01 · alcobaca · done · Combatentes release

Published e5090e1 to main and Vercel. View 49.

**Checks** 14 live assets matched. Four buildings visible at 390 and 960 px.

**Next** Physical device QA.

**Files** Production release of phase 97

<!-- task phase99-cemetery -->
### 2027-01-01 · alcobaca · done · Cemetery and controls

View 50, pinned bag, centred entry, map tools, touch compass, crossing and turning fixes.

**Checks** 262 tests, build and touch emulation OK.

**Next** Physical device QA. Live e5090e1.

**Files** Cemetery, PublicRealm, AlcobacaRows, RowDetails, Driver, Traffic, CameraCoordinator, App, TravelBag, Views, MapControls, FullscreenButton, CameraAxes, CSS, tests, street review

<!-- task phase100-release -->
### 2027-01-01 · alcobaca · done · Cemetery release

Published 2e9d1e8 to main and Vercel. View 50, touch and driving.

**Checks** 14 assets matched. Touch, view 50 and throttle OK at 390 and 960 px.

**Next** Physical device QA.

**Files** Production release of phase 99

<!-- task phase101-panorama -->
### 2027-01-02 · alcobaca · done · Panorama

West garden and entrance, east parking by Continente. Views 51–52.

**Checks** 263 tests and build OK. Checked 390 and 960 px.

**Next** Local only. Live 2e9d1e8.

**Files** Panorama.ts, CityWorld, PublicRealm, GroundInlays, LevelGround, Places, Venues, Views, roads32 tests, street review
