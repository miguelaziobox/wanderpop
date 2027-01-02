# WanderPop project archive

Read [START_HERE.md](START_HERE.md) first. For a short extract run `node tools/project-context.mjs find "phase 40"` from the project root. This archive preserves past decisions and checks. Use the latest checkpoint and the referenced code to confirm current behaviour.
> **Maintenance rule:** after every task/update/creation, update this file (sections 3–9 as needed + append a line to §8 History) and the full specification. Last updated: 2027-01-02.

## 1. What it is
Browser app "WanderPop — Alcobaça": MapLibre GL map + Three.js (CustomLayer, shared WebGL context) 3D miniature of Alcobaça, Portugal, built from real data. Stack: Vite 6, React 19, TypeScript strict, zustand 5 (`useShallow` from `zustand/react/shallow`), MapLibre 5, Three 0.174, zod, vitest. Languages pt-PT / en (`src/locales`). The Git remote is [miguelaziobox/wanderpop](https://github.com/miguelaziobox/wanderpop).

## 2. Commands & settings
| What | Value |
|---|---|
| Dev server | `npm run dev` → http://localhost:5173 (`.claude/launch.json` name `wanderpop-dev`, `npm.cmd`) |
| Debug HUD | `?debug=true` (OSM/footprint overlay toggle, QA layers, `window.__wanderpopBench` with `setPose(lon,lat,zoom,pitch,bearing)`, `getMetrics()`, `setFlags`) |
| Building style | default `houses` (mapped outlines with façade plans, folded roofs and civic models, plus fitted Houdini assets on selected sites); `?buildings=simple` = exact blocks only; `?buildings=styled` = old procedural paper look |
| Checks | `npx tsc --noEmit`, `npx vitest run` (180 tests / 32 files), `npx vite build` |
| Data rebuild | `npm run geo:extract` (= `python tools/geo/run_pipeline.py --city alcobaca`; flags `--no-overture`, `--no-lidar-buildings`, `--force`). Run python reading untrusted data with `-I`. |
| Vite | `optimizeDeps.include: ['zustand/react/shallow']` (prevents duplicate-React "Invalid hook call") |
| Map origin | lat 39.548594, lon -8.978628 (`mapOrigin`); local frame East=+X, North=+Y, Z up; `worldContentGroup` rotated -π/2 |
| AOI bbox | `39.5350,-8.9950,39.5650,-8.9650`; chunks 100 m `c_{cx}_{cy}` by centroid vs mapOrigin |
| Camera | Maximum zoom 22.35 and pitch 85.5°. Walking speed is 1.4 m/s with 1×/4×/8× playback. Terrain fades in at zoom 13.8–15.2. |
| Profiling | Measure the current view with `?debug=true`. Initial chunk loading and steady movement have different CPU costs. |

| MCP (DCC tools) | `.mcp.json`: `houdini` → `C:\Users\b550xe\Desktop\Houdini_mcp\.venv\Scripts\houdinimcp-bridge.exe` (needs Houdini 22.0.368 running; plugin pkg `~/Documents/houdini22.0/packages/houdinimcp.json`); `blender` → `...\Python311\Scripts\mcp-for-blender.exe` (`BLENDER_MCP_DISABLE_TELEMETRY=true`; needs Blender 5.3 running with the `mcp` extension enabled and its server started). Restart the Claude session after editing `.mcp.json`. |

## Phase 43 Vercel production

- Production runs at [wanderpop-lemon.vercel.app](https://wanderpop-lemon.vercel.app). The Vercel project tracks the GitHub `main` branch. The mobile controls release at `18be75d` was verified on the production domain.
- The release built locally and passed 194 tests. The public domain passed 654 HTTP checks. City data, compiled assets, a house model, terrain data and story audio matched the local build.

## Phase 41 GitHub and Vercel preparation

- During the release preparation audit the intended remote [miguelaziobox/wanderpop](https://github.com/miguelaziobox/wanderpop) returned no refs. See the latest checkpoint for publication status.
- `vercel.json` selects Vite, `npm ci`, `npm run build` and `dist`. Node 24 is declared in the package and lockfile. Runtime resources for both cities are bundled from `public/` and the regional map uses OpenFreeMap.
- Release checks ran from a clean copy of Git candidates. The scan found 976 files totalling 59.7 MiB. The largest was 7.85 MiB. The ignore rules cover local settings, raw downloads, secrets, backups, working packages and the unused HDRI.

## Phase 40 Free walk in Alcobaça

- A pé / Walk beside Conduzir starts near the traveler or the chosen map centre. Arrow keys, WASD, touch pads and dragging work off-road. C cycles elevated rear, face-on and eye views. Keys 1–3 choose 0.8, 1.5 or 3.6 m/s. R toggles continuous walking. Esc returns to the map at the final position.
- FootTour.ts checks terrain bounds, WalkSpace, traffic bodies, crossings and CameraGuard. CityWorld.ts follows the same location for streaming, discovery and rendering. Eye view hides the model. RouteFollower.standAt retains the endpoint for later routes.
- Automated checks include all 39 city-scale view origins. Browser access was unavailable. Check WebGL framing, touch layout and performance on hardware.

## Phase 39 Craft Paper Explorer

- The main traveler and regional marker follow Craft Paper Explorer Character Sheet.png. Explorer.ts builds one animated mesh using the shared paper mask. The crowd remains separate.
- Traveler.ts keeps the same ten bones when zoom changes. Distant geometry has 579 triangles (13,978 bytes). Close geometry has 4,501 triangles (140,184 bytes) and is built once on first approach. Counts cover attribute and index arrays only.
- See tests/unit/explorer.test.ts for memory limits, foot contact, reduced motion and resource release. Blender proof at output/explorer39.png. Browser lighting and physical device performance remain unchecked.

## Phase 38 Cultural places, sport levels and responsive controls
- Vistas → Locais → Património includes Armazém das Artes, Museu do Vinho de Alcobaça and Montebelo Mosteiro de Alcobaça Historic Hotel. 43 places, 13 local paper stories, 78 PT/EN MP3 clips plus the two separate monastery stories. The hotel is no longer an abbey hit target. Its roof and the arts centre roof use eaves corrected for the street setback.
- Rita plays tennis and Diogo plays football. Both have Fácil / Easy and Desafio / Challenge, with a level change from pause or the final score. A new level restarts the match. The touch buttons support sliding within a pad and simultaneous presses.
- Sky layers move at three rates. Display density and shadow budgets respond to device characteristics. See specification 10.35 for sources and remaining browser and device tests.

## Phase 37 Parks, streets, castle and sport
- Vistas → Locais includes Parque Verde. The court garden has an interactive pool. Parks and parking details use generated Alcobaça candidates with runtime clearance. Camera protection waits for both map and data to avoid aborting the terrain load.
- Six fitted lots replace badly cut houses, including lid_185 beside the bridge. Ignore two bridge decks in both building layers. Road sections taper into shared junction surfaces. Drive distinguishes a nearby name from the current street.
- The castle uses the surviving plan and two documented tower widths. Heights and garden layouts are estimates. Ten local story spreads include site-specific paper details.
- Tennis and football offer a 3D preview with a spherical ball and a separate on-demand 2.5D match. Arrow keys or WASD, Space for action, P for pause, Esc to exit and touch buttons. See specification 10.34.

## Phase 36 Driving and camera

Conduzir pauses ambient movement during selection. Click a map vehicle or a garage model to drive. Use C for the interior view, R to invert direction and Esc to exit. Road contact guides the car along the edge. Occupied space still blocks movement. The overview polygons guard the camera. LevelGround and RoadGrade share local elevation estimates for the monastery square, adjoining parking and Panorama. See specification 10.33.

## Phase 35 Places

39 bilingual cards including four new civic venues. Ten short paper stories use 60 on-demand clips in public/stories/places. Existing monastery stories retain their stamps. See specification 10.32.

## Phase 34 Terrain details
Mapped parking and green spaces, inferred pavement, yards and verges use ground34.bin and ground34.json. Rebuild after road or site layout changes. See specification 10.31 and playbook.

## Phase 33 Driving
Alcobaca city toolbar starts driving at the nearest clear road. See specification 10.30 for controls, collision and camera behavior, and network test scope. Driving temporarily activates traffic and finishes building folds.

## Phase 32 Roads and building clearance
Alcobaca vehicle roads share a graded surface. CityWorld.sampleDrivingSurface returns a local height or undefined. StreetLots applies the Alcobaca setbacks to chunk records and the overview. Run the bake in the playbook after geometry changes. See specification 10.29.

## Phase 31 Founding Charter
Five chapters, 67 seconds, Portuguese and English MP3s on demand. New tenth stamp founding in v2. See 10.28.

## Phase 30 Pedro and Inês
Five chapters, 62 seconds. Finish via the final stamp button. Portuguese and English MP3s load on demand. See specification 10.27.

## Phase 29 exploration passport
Replaces phase 28. Local wanderpop:alcobaca:passport:v2 migrates bells and castle. See specification 10.26 for conditions and sources.

## Phase 28 WanderPop Passport
Alcobaça has nine stamps, bilingual clues and camera shortcuts. Progress saves to wanderpop:alcobaca:passport:v1. See specification 10.25.

## Phase 27 whole-asset hover
Mouse hover shares 3D picking with clicks, independent of projected markers. The 84 px proximity check remains for touch only. See 10.24.

## Phase 26 proximity hints
Only the nearest white ring and localised caption appear within 84 CSS pixels, on keyboard focus or briefly on touch. 122 tests passed. See specification 10.23.

## Phase 25 object targets
Direct rings replace the Play menu and counter. Audio starts on interaction. See specification 10.22. 121 tests passed.

## Phase 24 interactive surprises
Play / Brincar launches nine scenes and tracks discoveries in memory. Direct taps also work in city mode. Audio is opt-in. See specification 10.21.

## Phase 23 background
- 41 views. Open the [west portal](http://localhost:4187/?view=39), [street-level square](http://localhost:4187/?view=40) or [light across the square](http://localhost:4187/?view=41). The road button lowers the camera. The up arrow returns overhead. Cloud cover adjusts the cut-paper sky and softens direct light.
- 60 rectified street views informed 27 individual façade treatments in `ObservedFronts.ts`. Unseen details still use procedural estimates. `Frontage.ts` varies the joinery, balcony and door types. The shared shaders add more wood grain, coloured paper, pantiles, asphalt, limestone and paint on larger roads.
- `AbbeyEntrance.ts` grades the west entrance and defines the eight treads and walking surface. The five-arch gallery has its own profile. `PavingHeight.ts` samples the drawn road triangles.
- `WalkSpace.ts` handles clearance and local detours. `Traffic.ts` forecasts motion on the 85 vehicle circuits and two-way footpaths. Inspect `window.__wanderpopBench.trafficStats()` with debug enabled. Regenerate the 152 tree positions with `node tools/geo/tree_positions.mjs` after rebuilding chunks.
- 107 tests across 21 files passed. Production build and desktop and portrait Chrome previews verified. See specification 10.20 for the simulation check and remaining limitations.

## Phase 22 background
- 38 camera views. Open [the municipal pools](http://localhost:4187/?view=31) or [the sports hall](http://localhost:4187/?view=32). Views 33 through 38 cover Frei Estevão Martins, D. Pedro I, Centro Escolar, D. Inês de Castro, EPADRC and Adães Bermudes.
- Campus models are procedural Three.js geometry in Campuses.ts. SchoolGrounds.ts levels five sports courts and places nets, basketball and futsal equipment, lights, paths and planting. The EPADRC court position and dimensions are approximate.
- HouseChunkBuilder.ts supplies a packed crease attribute. Walls fold along their bases, floors stack and roofs swing into place in houseMaterial.ts. This replaces the earlier exploded reveal while preserving the 260/325 m thresholds and reduced motion.
- StreetLife.ts uses 85 continuous vehicle loops from realm.json. Rebuild with python -I tools/geo/traffic.py after the street graphs or run public_realm.py with NetworkX installed. Vehicle paths must close. See section 10.19 for sources and limitations.
- Typecheck, 100 tests across 20 files, production build and Chrome previews verified. Vite still warns about large JS bundles.

## Phase 21 background
- 30 cameras. The new views are [Esplanada do Artur](http://localhost:4187/?view=28), [Palacete Rino gate](http://localhost:4187/?view=29) and [Monastery Square walk](http://localhost:4187/?view=30).
- StreetClearance.ts indexes the rendered road widths, trim and garden walks for placement checks. RoadDraper.ts clips service drives against through roads. The palace wall has one entrance at the mapped driveway. GardenCafe.ts models the kiosk beside the pond. The footprint, furniture and planting are estimates from map and photo references.
- House detail enters at 260 m and exits at 325 m. The reveal begins at zoom 15.85. Short camera moves start assembly immediately. The shared renderer uses neutral tone mapping, warm sunlight with cool fill, a changing rim light and a CSS vignette. See section 10.18 of the full specification.


## Phase 20 background
- Phase 20 shipped with 27 cameras. Open [the five-arch staircase](http://localhost:4187/?view=22), roundabouts 23–25, [Praceta da Guiné](http://localhost:4187/?view=26) or [Rua Assunção Correia](http://localhost:4187/?view=27).
- [Street coverage](STREET_COVERAGE.md) reports 104 additional building plans on eight streets without nearby street photography. 98 roof colours come from aerial samples. The eastern edge gained 54 Overture outlines. Façade layouts and wall paint on those streets are estimates.
- Plywood.ts and houseMaterial.ts handle thick pieces with staggered separations, backward motion and individual landings. Frontage.ts grades the forecourt and builds the north stairs. GardenDetails.ts adds the planted islands, fountains and park furnishings.
- For data rebuilds see §10.17. Run outer_streets.py after public_realm.py and before frontages.py.

## Phase 19 history
- The default city has 21 cameras. Open [Palacete Rino](http://localhost:4187/?view=20), [the monastery](http://localhost:4187/?view=4) and [the cloister](http://localhost:4187/?view=21). Palacete.ts uses the actual manor site and a set of Houdini window surrounds. PublicRealm.ts adds the entrance wall and iron gate. The revised Blender front is in src/world/abbey.json. AbbeyGallery.ts adds the cloister and church sides.
- The [street audit](STREET_COVERAGE.md) records 140 adjusted façades, 187 buildings with automatic opening estimates and 44 in both groups. Another 45 fronts were adjusted after inspecting 129 alternate camera views. The 3,360-image source cache remains incomplete. The eight names without nearby photography are listed in §10.15. Most window positions remain inferred.
- RoadClip.ts cuts visible path paving and borders at carriageways. The walking graph remains connected. House material animation now leans each model backward as one piece with variation in start time, angle and duration. Colour and shadow passes share the movement. Check after roughly three seconds for detail changes or 4.36 seconds for the full wave.
- See §10.16 for rebuild paths. Typecheck, 85 tests in 17 files, Vite production build and Chrome checks passed. The large JS chunk warning persists.

## Phase 18 history
- Vistas / Views has 19 destinations. Open [Mercado Municipal](http://localhost:4187/?view=17), [Tribunal](http://localhost:4187/?view=18) or [Fachadas da praça](http://localhost:4187/?view=19). The market and court use dedicated assemblies in Civic.ts. Frontage.ts models street walls and the monastery wings. StreetLife.ts uses folded card vehicles with paper edges.
- The [street coverage report](STREET_COVERAGE.md) lists all 65 names and groups unnamed ways by class. Of 936 ways, 639 had a sample near a cached image. Eight named streets lack nearby imagery. The 2,190 plans include 95 manually adjusted fronts and image estimates on 187 buildings, with 30 buildings in both sets. The default scene also distinguishes open canopies, utility buildings, greenhouses, warehouses, a fire station and a filling station. Most window positions remain inferred. See §10.15 before reprocessing. Run `python -I tools/geo/frontages.py` after the Phase 17 rebuild, using the local photo cache and output/city17.json.
- Distant blocks and the wide overview are translucent. Zoom in above 16.25 and pan between sites to see new blocks unfold. Reduced motion skips the transition. With `?debug=true` use `window.__wanderpopBench.detailStats()` for current batches. Typecheck, 80 tests, production build and Chrome checks passed. Vite still warns about large JS bundles.

## Phase 17 history
- Production preview [WanderPop](http://localhost:4187/) runs from dist. Use `npm.cmd run build` then `npm.cmd run preview -- --port 4187`. In Vistas / Views there are 16 destinations. The optional `?view=1` through `?view=16` parameter opens the corresponding numbered camera on load, e.g. [Praça 25 de Abril](http://localhost:4187/?view=15). Try 07 Conceição, 08 Misericórdia, 10 Castelo, 11 Jardim da Câmara, 12 Estádio, 13 Ténis, 14 Jardim do Amor, 15 Praça 25 de Abril or 16 São Bernardo. City controls include a 06:00–22:00 slider in 15-minute increments, a dusk shortcut, orbit and street motion. These are artistic lighting presets. Reduced motion suppresses street movement, folding and camera transitions.
- Default houses mode uses CardModel.ts, HouseChunkBuilder.ts and Houdini portals.json for three church/chapel assemblies and monastery stairs. PublicRealm.ts batches the gardens, castle ruins, 21 mapped bridge ways, seven artworks, stadium, courts and crossings. StreetLife.ts uses two moving instance batches above z16.7. CityWorld.ts drives the light and shared unfolding clock. Eight landmark cards use building IDs or a geographic hit radius.
- See §10.14 in the complete specification for data sources and rebuild order. Run `python -I tools/geo/public_realm.py` **after** regenerating urban roads, canopy and profiles. Keep output/city17.json locally. The script updates extra_roads.json, profiles.json, groves.json, landscape.webp and realm.json. tools/geo/alcobaca_sites.json supplies curated landmark overrides to build_city_manifest.py. Check the lid_109 association if the LiDAR extraction changes.
- Evidence includes OSM, Mapillary and DGT. There are 839 aerial roof colours, 291 road surface tags and 5,221 supplemental crowns. Most models remain stylized. Tree positions and untagged surfaces are estimates. Phase 17 QA included 70 tests, desktop Chrome and a phone-sized viewport on a desktop GPU.

## Phase 16 history
- Vistas / Views opens six map and landmark cameras. In town use the moon/sun to change light and the orbit button to move the camera. Manual zoom into Alcobaça enables selection at z16.25. Reduced motion skips flights and paper movement.
- src/world/Architecture.ts combines urban profiles with procedural roof and façade designs. See profiles.json for 395 roof hypotheses and 784 trim samples across the existing 2,190 records. The square has a mixed-use frontage treatment, café furniture and lanterns. TownHallModel.ts now contributes to default houses. Street and roof details remain interpretations.
- Regional relief uses two Mapzen Terrarium sheets. City textures add vegetation and inner square paving. Groves.ts instances 5,184 estimated crowns. Rebuild steps and limitations in specification §10.13. Production preview runs at http://localhost:4187/ via npm.cmd run preview -- --port 4187 after npm.cmd run build.

## Phase 15 urban coverage
- Alcobaça uses urban_grid.json (8 m spacing, DGT MDT core and Copernicus GLO-30 surface outside, approximate transition). All 2,190 records appear in overview.json. These are the project urban bounds, not a census of the municipality. Twelve DGT tile pairs remain missing. Real façade designs, roof profiles and opening positions have not been surveyed.
- PaperFootprint.ts builds detailed irregular buildings, monastery cards, courtyard cutouts and the distant mesh. roof_planes.json has 2,185 valid skeletons. Debug blocks now counts non-library outlines, including decorated ones. Trees are batched. The default houses shader now plays the intro, replay and tap motion. Select a building at zoom 16.25+ or tap terrain to route.
- Extra visible roads include primary streets. Walk routing remains separate. Local OpenFreeMap tiles cover the regional fallback. See specification §10.12 for data regeneration after geo:extract, DCC files, QA and remaining limits.

## 3. Architecture (key files)
- `src/geo/projections.ts` `LocalGeoProjection` — exact Web Mercator delta / meterInMercatorUnits (correct, keep). `lonLatToLocal`, `localToLonLat`.
- `src/world/SimpleBlockBuilding.ts` — `buildSimpleBlockGeometry`, `buildSimpleChunk`, `solidVerticalExtent` (ExtrudeGeometry from `groundElevationM+minHeightM` to `+heightM`, holes from rings 1..n, per-vertex `buildingIndex`).
- `src/world/ChunkManager.ts` — `geometryMode 'simple'|'styled'`; simple: one merged mesh + edge mesh per chunk, no scheduler/baking, load 450 m / unload 700 m; `disposed` guard; `mountSimpleMeshes`.
- `src/world/CityWorld.ts` — CustomLayer; simple mode skips FoldScheduler registration, intro reveal, landmark models; picking by triangle → `buildingIndex`; `CityWorldOptions.buildingMode` from `src/app/config.ts`.
- Styled-mode only (kept for later phase): `BuildingGenerator.ts`, `MosteiroModel.ts`, `TownHallModel.ts`, `ArtisanHousePrototype.ts`, `FoldScheduler.ts`, `UnfoldStateStore.ts`, `TreeGenerator.ts`.
- `src/world/TerrainMesh.ts`, `src/geo/terrainLod.ts` — DGT terrain mesh (`terrain_grid.json`), 6-stage LOD.
- `src/camera/*` (CameraCoordinator, JourneyStateMachine: RouteStatus IDLE|WALKING|PAUSED|COMPLETED), `src/character/RouteFollower.ts` (`prependStart`).
- `src/schemas/citySchema.ts` — zod. Building: `footprint` rings (ring0 outer CCW, rest holes, open `[lon,lat]`), `heightM`, `minHeightM`, `groundElevationM`, `footprintSource 'osm'|'overture'|'lidar'`, `osmType`, `partOf`, `areaM2`, `heightMethod`, `lidarCheck`. Landmark: `buildingIds`, `assetStatus` incl. `REAL_FOOTPRINT`.
- `src/app/App.tsx` — map setup, markers, debug overlays (blue OSM / orange Overture / magenta LiDAR / grey not rendered / red uncovered-nDSM).
- Python pipeline `tools/geo/`: `import_osm.py` (Overpass, incl. building:part & relations) → `building_footprints.py` (ways+multipolygons) → `import_overture.py` (gap-fill) → `extract_lidar_buildings.py` (LiDAR+ortho gap-fill) → `build_city_manifest.py` → `import_terrain.py` (heights/ground/drop-no-surface/audit) → `report_data_quality.py`; orchestrated by `run_pipeline.py`.

### 3b. Houdini procedural house kit (Phase 13) — `assets/houdini/` (see its README.md)
HDA `wanderpop::house` (generator `wp_house_generator.py`), 8 archetypes A1–A6/S1/F1, LOD0–2, seeded; materials = 9 classes with vertex tint + THREE shared maps (`public/textures/packed_RGBA_shared_masks.png` existing + `wp_wear_mask_512.png`: R dirt, G scratches/chips, B grain, A roof tiles + `wp_relief_512.png`: R stucco, G ashlar, B boards, A gloss var); GLBs in `assets/houdini/exports` → `public/models/houses`; dev preview `http://localhost:5173/houdini-preview.html` (`src/debug/housePreview.ts`); tests `tests/unit/houseKit.test.ts`. Triangles (v2): LOD0 70–267, LOD1 444–2,388, LOD2 1,060–4,872; 11 material classes (adds cardboard, plant). Used by the app since Phase 14 (see §3 Phase 14 block; the library files `house_library_lod0/1.glb` + `house_library.json` are built by section 5 of `build_wanderpop_houses.py`). Built by driving Houdini 22.0.368 via the MCP bridge (headless hython on port 9890 with `HOUDINIMCP_PORT=9890`; the user's own Houdini GUI window must not be touched).

**Phase 14 — houses in the app (default mode `houses`):** `src/world/houseFit.ts` (min-area rectangle, `fitHouse`, `fitHouses` splits long clean terraces into ~7.5 m units, rules in `HOUSE_RULES`/`ROW_RULES`), `streetIndex.ts` (nearest pedestrian-graph street so facades face the street), `houseLibrary.ts` (loads `public/models/houses/house_library_lod0/1.glb` + `house_library.json`, 46 sizes x 2 LODs; vertices are already centred, NEVER subtract the node X translation), `houseMaterial.ts` (one shared shader, per-vertex class/height, 3 shared maps, papercraft wrap), `HouseChunkBuilder.ts` (one house mesh per chunk + exact blocks for non-fitting footprints, picking via `buildingIndex`, houses stand on the highest DGT terrain under them with a skirt to the lowest), `ChunkManager` (`setHouseKit`, near LOD1 < 170 m / far LOD0 > 230 m), `CityWorld.initHouses` (async load, landmark `buildingIds` excluded). Coverage on the real data: 59% of the 2,190 buildings get houses (1,901 house units incl. terrace splits); the rest (big, L-shaped, tall, holes, landmarks) stay exact blocks. Street styles (Phase 14b): `public/city-data/alcobaca/house_styles.json` = 2,428 wall colours (81 roofs) sampled from open Mapillary photos by `tools/geo/mapillary_fetch.py` + `mapillary_styles.py` (token in gitignored `tools/geo/.mapillary_token`, never shipped; thumbs in raw_downloads, not shipped); `houseStyles.ts` `StyleIndex` gives each house the nearest sample within 30 m (palette fallback), roofs use 8 street-coherent terracotta tones. Photos cover 1,047 of 2,190 buildings. Debug: `__wanderpopBench.houseStats()`. Not in the app (preview only): HDRI reflections, shadows, post chain.

## 4. Current data (public/city-data/alcobaca)
2,244 buildings (690 OSM [687 ways + 3 relations], 1,339 Overture, 215 LiDAR), 503 chunks, 152 chunk trees (122 mapped and 30 derived) plus the supplemental canopy, walk graph 5,325 nodes/5,730 edges, guided route 338.9 m/32 nodes, 8 landmarks. Heights: 1,246 LiDAR-method records including gap-fill, 2 other measured, 996 estimated including the eastern extension. Files: `manifest.json`, `chunk_index.json`, `chunks/*.json`, `footprints.geojson`, `qa_uncovered_ndsm.geojson`, `landmarks.json`, `pedestrian_graph.json`, `terrain_grid.json`, `overrides.json`, `data_quality_report.json`; `osm_footprints.geojson` is obsolete/unused. Óbidos (`obidos`) is the second bundled city.
Landmark buildingIds: town hall `osm_way_509658972`; Desterro chapel `osm_way_415374532`, Misericórdia `lid_109` and Conceição `osm_way_497480587`. Castle, stadium and tennis club use site positions. Mosteiro church `way/1120306742` (3,571 m², 22.36 m), marker 39.548171,-8.979364; complex ≈231×130 m (7 ways + relation 15257346 with 2 courtyard holes).
Old-dataset backup (Phase 10): `C:\Users\b550xe\AppData\Local\Temp\claude\s\392873716209\scratchpad\alcobaca_backup_phase10` (may be cleared).

## 5. Data sources & rules
- OSM via Overpass (ODbL, primary). Overture Maps buildings via `overturemaps` CLI (gap-fill only, credit in manifest).
- DGT LiDAR MDT/MDS 2 m, EPSG:3763, NoData −999, tile id `(200+floor(x/1000))(301+floor(y/1000))`; present tiles 126287, 126288, 127287, 127288; **missing for full coverage**: 125286–125289, 126286, 126289, 127286, 127289, 128286–128289 (user must download with own DGT login into `tools/geo/raw_downloads/dgt/{mdt,mds}`, then `npm run geo:extract`).
- DGT orthophoto WMS `https://cartografia.dgterritorio.gov.pt/ortos2018/service` layer `Ortos2018-RGB`, EPSG:3763, PNG only, ≥0.625 m/px (Ortos2021 returns blank) — free/no constraints; used for vegetation, tile-colour sampling and public-space reference.
- **Google Maps/Earth imagery or 3D views must NOT be used to derive/trace/copy data** (terms forbid); only visual comparison by the user.
- Never fabricate elevation; privacy: user email never goes to external services.

## 6. Conventions / gotchas
- Use `useShallow` for multi-field zustand selectors; skip no-op store writes.
- Rings are open; do not simplify OSM vertices (5 cm dedupe only). `make_valid` + `orient(sign=1)`.
- Pipeline deletes stale chunk files before writing. Tests read real `public/city-data/alcobaca` files (route length 338.9 m etc. — update tests if data changes).
- Windows paths; Bash tool = Git Bash; temp files in the session scratchpad.
- Orthophoto tile cache `tools/geo/raw_downloads/dgt/ortho/ortos2018_lidar_extent.tif` (re-fetched if absent; network needed).

## 7. Historical open items at Phase 14b (see Phase 23 above for current status)
12 missing DGT tiles (above); equal-height row houses remain merged in LiDAR gap-fill (2 m grid can't see party walls); ~10 unmapped raised blobs in `qa_uncovered_ndsm.geojson` (largest 3,860 m² near 39.541,-8.98288); church towers not separate in OSM; `Artisan House`/replay debug buttons are no-ops in simple mode; buildings built after 2018 may be missed by the vegetation mask; Phase 14 follow-ups: roofs/shapes per street are still generic (Mapillary gives colours only), no HDRI reflections/shadows/post chain in the app, LOD1 library (8.2 MB) not compressed, 41% of buildings stay blocks (large/L-shaped/tall); rotate the Mapillary token when done; future phases: building types, architectural styling, materials, animation (styled mode code retained).

## 8. History (append newest at the bottom)
- Phases 0–10.4 (see spec §1–9): city-agnostic engine, paper-style map, DGT terrain, procedural houses/landmarks, unfold animation, walking/pause-resume, closer camera.
- Fix pass (`docs/FIX_PLAN.md`): 14 issues (selectors, no-op writes, teleport on click-to-walk, dispose guards, a11y/i18n strings, fold queue, camera detach, bench cleanup).
- Phase 11 (2026-12-11): exact simplified buildings — real Mosteiro complex, multipolygons/holes, whole-urban AOI, OSM+Overture, LiDAR heights, static merged blocks, tests `phase11SimpleBuildings`.
- Phase 12 (2026-12-11): user said buildings still missing → LiDAR+orthophoto-measured gap-fill (+215), `footprintSource 'lidar'`, overlap test; Google data explicitly not used.
- Docs/process (2026-12-11): created this cache + `CLAUDE.md` rule to read it first and keep it updated; spec extended with §10.
- MCP (2026-12-11): registered Houdini + Blender MCP servers in `.mcp.json` (both already installed on the machine; verified they start and answer `initialize`; app-side connection pending the apps running).
- Process rule (2026-12-11): user requires the cache file to ALWAYS be updated at the end of every turn that changes anything (enforced in `CLAUDE.md` rule 2).
- Phase 13 (2026-12-11): user asked for procedural houses + lightweight procedural materials via Houdini MCP using reference boards `WanderPop_ANTIGRAVITY_COMPLETE_V3/01_REFERENCE_IMAGES/06_* and 07_*`. Built HDA + 8 archetypes + wear mask + 9-class material contract + GLBs + preview page + tests (42/42). Houdini MCP tools were not native in the session; drove the bridge from a script (`session attach` to own headless Houdini). Not wired into the app yet.
- Phase 13b (2026-12-11): user said houses must match the reference boards much more closely. Generator v2: corrugated barrel-tile roofs + roll tiles + layered eaves, recessed windows/sashes, arched fanlight doors, corbelled balconies, quoins, block plinth, cornices, chimney hats, A6 pediment/oculus/finials/valance/plants; LOD2 exported for all archetypes; HDA parms quoins/plants/sash; tests 42/42.
- Phase 13c (2026-12-11): user asked for HDRI reflections, bump maps and more wall variation. Added 3rd shared map wp_relief_512.png (`wp_make_relief_map.py`), per-class `look` (metalness/envIntensity/bump/streak/damp/blotch/rv) in materials json v2 + glTF extras; preview has procedural HDR sky + load own .hdr/.exr, exposure/rotation/bump toggles, derivative bump shader, rotated 2nd lookup, rain streaks, rising damp, gloss variation. 43 tests.
- Phase 13d (2026-12-11): user asked to add the xikhar/papercraft look (https://github.com/xikhar/papercraft, MIT; X post unreadable, HTTP 402) to the houses. Preview now has a papercraft mode (default on, `?paper=0` off): wrap+translucent dead-matte lighting patched into three's physical lights chunk, fibre tooth/bump, PCFSoft shadows with intensity 0.62 + cool fill, card base slab, post chain (depth cut-line, tilt-shift, ACES grade, vignette, grain). Params in materials json `papercraft`. Not wired into the app; pop-up fold motion and PCSS not ported. 44 tests.
- Phase 13e (2026-12-11): windows/fanlights/oculus/shopfront glass are now ONE flat opaque painted-paper colour (#95B3BF, no vertex gradient), matte (metalness 0, roughness .62, env .30) to match the reference boards. Generator constant `C['glass']`; palette glass_top == glass_bot.
- Phase 14 (2026-12-11): user asked to use the houses in the app on the real footprints. Added fitting (min-area rectangle + scale clamps, terrace splitting, street-facing facade), library loader, shared house shader, per-chunk house batches, `houses` default mode (`?buildings=simple|styled` still work), terrain-aware grounding. Bug found+fixed: library vertices were wrongly shifted by the node X slot (houses displaced up to 450 m / buried under terrain); GLB-centring test added. Tests 54/54, tsc + vite build OK, verified in browser pane (398 houses / 264 blocks in view).
- Phase 14b (2026-12-11): user said houses look too similar and asked to inspect each street with Street View or other tech. Google Street View refused (terms; project rule 3). Used Mapillary (CC-BY-SA; user supplied a read token, stored in gitignored tools/geo/.mapillary_token). 8,213 photos fetched; per building the street-facing wall is projected into 1-2 nearby photos (panorama azimuth/elevation maths, car-hood rows ignored) and median wall colours taken (veg/sky/dark masked, whites kept clean); long terraces sampled per ~7.5 m unit. App uses nearest sample (30 m) + 8 street-coherent roof tones. Mapillary credit added to manifest. Limits: roofs are rarely visible from the street (only 81 readable), colours not shapes; 52% of buildings have no photo and use nearest sample/palette. 54 tests, build OK.

- Phase 15 (2026-12-11) Added full urban overview, hybrid relief, OSM street completion, cover and shade atlas, Blender west front, Houdini sashes, procedural hip roofs, animated selection and replay, tiled culling, batched trees, compressed libraries and regional fallback. Production Chrome and 59 tests verified.
- Phase 16 (2026-12-12) Added fitted roof profiles, varied shopfronts and balconies, chalet, terrace models, layered atlas, estimated canopy, animated dusk and scene cameras. Verified production Chrome and 65 tests.
- Phase 17 (2026-12-12) Added churches, castle ruins, monastery steps and paving, gardens, bridges, sports and artwork, sampled tiles, road materials, moving people and vehicles, time controls and interactive sites. Production build and 70 tests passed.
- Phase 18 (2026-12-12) Audited all 936 street and path ways, added façade plans, revised monastery wings, rebuilt market and courthouse, folded card cars, ghost overview and animated detail transitions. Verified 80 tests and production Chrome.
- Phase 19 (2026-12-12) Rebuilt the Rino villa and monastery front, added cloister arches, reviewed 45 additional façades, clipped sidewalks and changed the reveal to staggered whole buildings. Verified 85 tests and the production preview.
- Phase 20 (2026-12-12) Grounded the five-arch north stairs, extended eight streets using DGT and Overture, added park and roundabout assets, and changed reveals to staggered plywood parts. Verified 90 tests, production build and Chrome layouts.
- Phase 21 (2026-12-12) Cleared furniture from streets, aligned the Rino gate and added the garden cafe. Advanced the reveal, extended part travel and adjusted light, colour and vignetting. Verified the production preview and 95 tests.
- Phase 22 (2026-12-12) Replaced traffic resets with connected circuits, modelled municipal and school sports facilities, added crease-based paper folding and eight cameras. Verified 100 tests and browser views.
- Phase 23 (2026-12-12) Grounded the west steps, refined façades and paving, added collision prediction, walkable routes, three close cameras and adjustable paper clouds. Verified 107 tests, the production build and Chrome views.

<!-- task 2026-12-13-city-memory -->
- 2026-12-13 · all · done · Reusable city workflow and project memory — Added the project skill, startup cache, city playbook, historical summary and closeout helper. Corrected city isolation guidance. App unchanged. — Skill validation and four-document checkpoint check passed.

<!-- task phase24-surprises -->
- 2026-12-13 · alcobaca · done · Interactive environmental surprises — Added nine replayable scenes, map taps, house window glows, session discovery count and optional sound. — 120 tests passed. Build passed with chunk size warning. Chrome checked direct fountain tap, scenes and small-screen menu.

<!-- task phase25-direct-hints -->
- 2026-12-13 · alcobaca · done · Direct object targets and sound — Replaced Play and its submenu with projected rings, tap-triggered audio and mute. — 121 tests and build passed. Chrome checked target taps and oscillator starts with mute on and off. Bundle warning remains.

<!-- task phase26-proximity -->
- 2026-12-13 · alcobaca · done · Proximity hints — Replaced persistent targets with larger translucent white rings and bilingual captions on approach. — 122 tests passed. Chrome checked reveal, caption, exit, activation and emulated touch. Build passed with bundle warning.

<!-- task phase27-hover -->
- 2026-12-13 · alcobaca · done · Whole-asset hover — Shared surface picking between mouse hover and clicks. The captioned ring follows the pointer across the asset. — 123 tests passed. Chrome checked monastery facade, stairs, square, houses and fountain audio. Build passed with bundle warning.

<!-- task phase28-passport -->
- 2026-12-13 · alcobaca · done · WanderPop Passport — Added nine illustrated stamps, Portuguese and English clues, camera shortcuts, discovery notifications and browser storage. — 126 tests passed. Build passed with bundle warning. Chrome verified all nine destinations and awards, duplicate prevention, reload, language switch and portrait layout.

<!-- task phase29-exploration -->
- 2026-12-13 · alcobaca · done · Folding exploration passport — Nine discovery stamps with distinct illustrations, ink texture, sound, street tracking, golden apple, story, night and postcard creation. Migrates matching legacy progress. — 129 tests passed. Build passed with bundle warning. Chrome verified collection and reload in desktop and portrait, ten distinct streets, PNG download, animation and mute.

<!-- task phase30-letter -->
- 2026-12-13 · alcobaca · done · Pedro and Ines paper story — Added wax letter, cinematic camera, hinged monastery, pop-up scenes, optional PT and EN audio, history notes and completion stamp. — 132 tests passed. Chrome checked opening, pages, stamp, portrait, audio, pause, language and early exit. Build passed with bundle warning.

<!-- task phase31-charter -->
- 2026-12-13 · alcobaca · done · The Founding of the Monastery — Added a crown-sealed 67-second charter story, dawn portal, four paper scenes, PT and EN narration and tenth stamp. Existing v2 progress retained. — 135 tests passed. Chrome checked both stories, PT and EN playback, desktop and portrait, early exit and persistence from nine to ten stamps. Build passed with bundle warning.

<!-- task phase32-roads -->
- 2026-12-13 · alcobaca · done · Graded roads and roadside building clearance — Joined and graded vehicle roads. Traffic samples the vehicle deck. Applied 315 footprint setbacks and protected nearby lots, including distant silhouettes and walking obstacles. See playbook for rebaking. — 139 tests passed across 25 files. Typecheck and build passed with a bundle warning. 191 footprint conflicts reduced to zero across 2244 buildings. Checked 539 roadside meshes at both LODs, 220263 centreline samples and Chrome views 8, 23 and 27.

<!-- task phase33-drive -->
- 2026-12-13 · alcobaca · done · Drive a cardboard car — Added PT/EN driving with keyboard and touch, slope physics, chase camera, collision stops, traffic yielding, speed and trip display. Cleared bridge rail and stadium obstructions. — 145 tests passed across 26 files. Typecheck and production build passed with a bundle warning. 9652 isolated passes on 4826 in-bounds vehicle segments including approximately 18.5% grade. Chrome keyboard and touch emulation passed.

<!-- task phase34-terrain -->
- 2026-12-13 · alcobaca · done · Parking, gardens and pavement — Integrated terrain-following paved sidewalks, parking and markings, planted tree pits, lawns, cultivated ground and paper shrub groups. Parking layouts and untagged sidewalks are estimated. Added parked car obstacles. — All 145 tests passed in 26 files including 9652 driving passes. Typecheck and production build passed with a bundle warning. Zero terrain inlay intersections with the vehicle deck. Chrome checked four city views.

<!-- task phase35-places -->
- 2026-12-15 · alcobaca · done · Places, supermarkets and local stories — Added 39 bilingual places, ten short stories with 60 voice clips, eight shop façades and four civic models. Place clicks bypass house unfolding. Architectural details are estimates. — 148 tests across 27 files, typecheck and production build passed. Bundle warning remains. Checked shops and portrait layout in Chrome and venue clicks, cards and story controls in Codex.

<!-- task phase36-drive -->
- 2026-12-15 · alcobaca · done · Car selection, cockpit, sliding, camera collision and level parking — Pick a map car or model, switch view with C and slide along road edges. Added camera clearance and shared terrain and road heights for the square, its parking and Panorama. Roof and site heights are estimates. — 154 tests in 28 files passed including 9,652 isolated road runs. Typecheck and build passed with a size warning. Browser checked garage, parked and moving cars, camera switch, slide, exit and both locations.

<!-- task phase37-parks-sports -->
- 2026-12-15 · alcobaca · done · Parks, castle, roads, stories and playable sports — Added Parque Verde, court pond, park and parking details, castle reconstruction, illustrated stories, tennis and football. Fixed terrain startup, six cut lots and two bridge returns. Reduced road tilt and added driving street labels. — 161 tests in 29 files passed including 9,652 road runs. Typecheck and build passed with a size warning. Browser checked sports, castle, driving labels, story and terrain.

<!-- task phase38-culture-devices -->
- 2026-12-15 · alcobaca · done · Cultural places, difficulty levels, clouds and device controls — Added three cultural models and bilingual stories. Rita and Diogo offer Easy and Challenge. Added cloud drift, sliding multi-touch controls, safe areas and display budgets. — 168 tests in 30 files, typecheck and build passed with a bundle warning. Inspected static projections and nine spreads. All 18 audio responses matched. Live browser unavailable.

<!-- task phase39-explorer -->
- 2026-12-15 · alcobaca · done · Craft Paper Explorer traveler — Rebuilt the traveler and map marker from the character sheet. One skinned mesh, two detail levels, shared paper grain, articulated boots and stitched pack. — 171 tests across 31 files, typecheck and build passed with a bundle warning. Inspected Blender render and verified foot contact for 135 frames.

<!-- task phase40-free-walk -->
- 2026-12-15 · alcobaca · done · Free walk with the traveler — Added A pé beside Conduzir. Three cameras, three paces, continuous walking, touch and keyboard movement, off-road collisions and return to the last position. — 180 tests in 32 files, typecheck and build passed with a bundle warning. Simulated 39 city views. HTTP checks passed. Browser unavailable.

<!-- task phase41-publish-prep -->
- 2026-12-15 · all · done · Prepare GitHub and Vercel release — Configured Vercel and Node 24, documented the first Git push, and excluded local files, backups and the unused HDRI. — Remote returned no refs. Clean copy built and passed 180 tests and 551 HTTP checks. Vite still warns about large JS bundles.

<!-- task phase42-github-upload -->
- 2026-12-15 · all · done · Publish the app to GitHub — Initialized Git on main and uploaded the validated source and both city datasets to miguelaziobox/wanderpop. Vercel deployment remains pending. — Initial commit 47e3a62 created the remote main branch. Audited all 976 staged files against the clean release copy.

<!-- task phase43-vercel-production -->
- 2026-12-15 · all · done · Deploy GitHub main to Vercel production — Linked the Vercel project to miguelaziobox/wanderpop and deployed GitHub main at d723b7c. Production domain is https://wanderpop-lemon.vercel.app. — Vercel Ready. 180 automated tests and 654 public HTTP checks passed. Browser access unavailable for interactive WebGL QA.

<!-- task phase44-context-tools -->
- 2026-12-16 · all · done · Compact context and workflow for new cities — Updated the skill, startup context and archive. Added a Node command for city instructions and short, targeted history searches. — Verified the startup budget, city sections, archive search limits, missing results and synchronized checkpoints.

<!-- task phase45-driving -->
- 2026-12-16 · alcobaca · done · Child-friendly driving and traffic recovery — Drag to orbit, pinch or scroll for range. Cockpit wheel and pedals, H horn, assisted following, queue detours, checked U-turns, walker reversal and stable paint with simpler shading on ≤4 cores. — 187 tests, types and build passed. Local browser tested orbit and pedals in phone layouts. No physical device test.

<!-- task phase46-wheel -->
- 2026-12-16 · alcobaca · done · Shared steering controls — Exterior and cockpit share a larger wheel, centered gauges, horn hub (H) and three pedals. Exterior scene drags still orbit. Keep wheel and orbit pointer ownership separate. — 187 tests, types and build passed. Checked desktop layout and both views at 360×700. Drove, steered and braked outside.

<!-- task phase47-head-on -->
- 2026-12-16 · alcobaca · done · Clear head-on driving blocks — Oncoming traffic reverses along its lane when clear, signals queued cars to back up and retries mapped exits after 6 m. Preserve signed speed for walker checks. — Types, build and 193 tests passed, including six head-on and clearance scenarios.

<!-- task phase48-production -->
- 2026-12-16 · all · done · Publish driving update to production — Pushed aeba93c to GitHub main. The linked Vercel deployment serves the new driving build at wanderpop-lemon.vercel.app. — 193 tests and 654 production HTTP checks passed. Served assets match the local build.

<!-- task phase49-mobile -->
- 2026-12-16 · all · done · Manual walk start and mobile controls — Enter the city idle. Added fullscreen, independent horn touches, draggable sports balls and racket or shot controls. — 194 tests, types and build passed. Browser verified idle entry, fullscreen and both sports. Simulated horn plus pedal.

<!-- task phase50-production -->
- 2026-12-16 · all · done · Release the mobile controls update — Pushed 18be75d to GitHub main and verified the linked Vercel production deployment. — 194 tests passed. 654 production HTTP checks passed. Served assets match the local build.

<!-- task phase51-balloon -->
- 2026-12-16 · alcobaca · done · Fly a balloon from Monastery Square — Voar or a tap swaps the supplied balloon art. Flight follows terrain and roof meshes with 0–6 m manual lift. Nearby footprints bound travel. — 198 tests and build passed with a bundle warning. Chrome checked PT/EN, direct boarding, touch, return, drive and walk.

<!-- task phase52-balloon-3d -->
- 2026-12-16 · alcobaca · done · 3D balloon and flight controls — Textured mesh and Explorer board at (-157,-77). Floor 27 m above ground and 7 m above roofs, plus 0–22 m lift. Drag to orbit, C to reset, Shift or 2× for 108 km/h. — 201 tests passed. Build passed with size warning. Chrome checked picking, orbit, zoom, boost and touch.

<!-- task phase53-flight-steering -->
- 2026-12-16 · alcobaca · done · Balloon steering and house animation — Drag steers by default. V toggles free orbit. Up and down advance and reverse. Added 30 m around roofs and restored in-flight unfolding unless reduced motion is on. — 203 tests and build passed with a size warning. Chrome checked steering, reverse and folding at 2×.

<!-- task phase54-balloon-range -->
- 2026-12-16 · alcobaca · done · Extend balloon range — Flight reaches 150 m from building cells, up from 30 m. Terrain bounds still apply. Overlapping margins connect neighbourhoods. — 205 tests and build passed with a size warning. Southeast from the square reached 2 km vs 158 m.

<!-- task phase55-terrain-flight -->
- 2026-12-16 · alcobaca · done · Fly to every terrain edge — Removed footprint limits. Full terrain bounds, 120 m lift above automatic clearance, 12 m/s vertical control and a longer camera range for steep views. — 208 tests and build passed with a size warning. Chrome verified tilt and zoom at 148 m above the square.

<!-- task phase56-balloon-production -->
- 2026-12-16 · alcobaca · done · Release balloon flights — Pushed b78cc93 to GitHub main and verified the linked Vercel production deployment. — 208 tests and 656 production HTTP checks passed. Served assets including both balloon textures match the local build.

<!-- task phase57-tablet-camera -->
- 2026-12-16 · all · done · Tablet camera controls — Added tap and hold arrows for rotation and tilt on the map and in flight. Flight respects steering mode. — 208 tests and build passed. Emulated tablet checks confirmed stable zoom and center.

<!-- task phase58-tablet-production -->
- 2026-12-16 · all · done · Release tablet camera controls — Pushed 0d2f8cb to GitHub main and verified the linked Vercel deployment. — 208 tests and 656 production HTTP checks passed. Served assets match the local build.

<!-- task phase59-child-driving -->
- 2026-12-17 · alcobaca · done · Child-friendly driving and street signs — Clear moving cars within 32 m while driving. Show named roads on hover in map and car views. Added pedal, camera, walking and menu icons. — 209 tests and build passed. Chrome checked named streets, driving and mobile icons.

<!-- task phase60-yielding-traffic -->
- 2026-12-17 · alcobaca · done · Coordinate traffic around the driver — Replaced car removal with steering and reverse prediction. Two nearby cars take priority. Others slow or back up along their lane when clear. — 212 tests and build passed. Chrome counted 332 traffic cars before, during and after driving.

<!-- task phase61-street-labels -->
- 2026-12-17 · alcobaca · done · Label every road — Map and dashboard use mapped names or local WP codes with nearby names. Vehicle pavement takes priority over paths. — 213 tests and build passed. Chrome checked named and unnamed roads at different zoom levels and in driving mode.

<!-- task phase62-camoes -->
- 2026-12-17 · alcobaca · done · Correct Rua Luís de Camões — Assigned Rua Luís de Camões to way/119965897 using the reported street and postal location. Unnamed roads show only their WP code. — 214 tests and build passed. Chrome checked Camões and Vieira Natividade separately and the driving label.

<!-- task phase63-abbey -->
- 2026-12-17 · alcobaca · done · Monastery interior — Ten stylised 3D rooms, guided walks, 30 finds, PT/EN stories and separate stamps. — 217 tests and build passed. Chrome checked progress, guide, re-entry and full EN kitchen.

<!-- task phase64-abbey-plan -->
- 2026-12-18 · alcobaca · done · Rebuild abbey from references — Remodelled ten interiors, mapped reciprocal passages and routed visits via the cloister. — 218 tests and build passed. Chrome checked rooms, walking, guide and 30 finds.

<!-- task phase65-abbey-card -->
- 2026-12-18 · alcobaca · done · Cardboard interiors — Shared exterior fibres, curved ribs, layered piers, window light, contact shadows and detailed furnishings. — 220 tests and build passed. Chrome checked ten rooms, 30 finds and emulated touch.

<!-- task phase66-abbey-entry -->
- 2026-12-18 · alcobaca · done · Abbey entrances — 78 m model nave, central pews only, solid dorm landing and animated arrivals. — 223 tests and build passed. Chrome checked stairs, door transitions and 30 finds.

<!-- task phase67-ui-concepts -->
- 2026-12-20 · alcobaca · done · Four UI concepts — Reference images only. Travel bar, fan, paper tabs and backpack. App unchanged. — Reviewed tablet and phone mockups. 223 tests last passed in phase 66.

<!-- task phase68-travel-bag -->
- 2026-12-20 · alcobaca · done · Traveller backpack UI — Animated fan, paper and wood controls, compact compass and contextual monastery menu. — 227 tests and build passed. Chrome checked PT/EN, touch, reduced motion and vehicles.

<!-- task phase69-brand-concepts -->
- 2026-12-20 · alcobaca · done · Brand previews — Four boards. Monastery plaque, luggage tag, tile and pop-up book. — Reviewed tablet and phone concepts.

<!-- task phase70-book-logo -->
- 2026-12-20 · alcobaca · done · Pop-up book logo — City ribbon on desktop and tablet. Compact artwork on phones. — 228 tests and build passed. Chrome checked both cities and six screen sizes.

<!-- task phase71-market-district -->
- 2026-12-20 · alcobaca · done · Camões, Brilhante and Gafa — Eight villas, split market frontage, Gafa and blue neighbour. Shared collision plan. — 231 tests passed, build OK, five Chrome views.

<!-- task phase72-nave-concepts -->
- 2026-12-20 · alcobaca · done · Abbey nave concepts — Four concept images. Ivory paper, birch, kraft and pop-up. — Visually checked four views.

<!-- task phase73-kraft-abbey -->
- 2026-12-20 · alcobaca · done · Abbey concept gallery — Selected kraft nave 03 and nine new room images. No app changes. — Ten 1536 × 1024 PNGs and gallery packaged.

<!-- task phase74-kraft-rooms -->
- 2026-12-20 · alcobaca · done · Kraft rooms — Ten rooms in layered kraft and birch. Furniture unfolds on entry. — 234 tests, build, 10 rooms, touch guide and gallery passed.

<!-- task phase75-church-map -->
- 2026-12-20 · alcobaca · done · Abbey map and church — One church, nine chapels, distinct tombs, St Bernard and map jumps. — 235 tests, build, 10 jumps, walking and guide passed.

<!-- task phase76-map-hints -->
- 2026-12-20 · alcobaca · done · Map hints — Pinned full screen and added grouped, tappable arrows for city activities. — 238 tests and build passed. Chrome desktop and emulated touch checked.

<!-- task phase77-detail -->
- 2026-12-20 · alcobaca · done · Hints and clarity — No tree or folding house arrows. Gentle contrast and sharpening. — 239 tests, build, Chrome and touch emulation passed.

<!-- task phase78-colour -->
- 2026-12-20 · alcobaca · done · Colour and hints — No horn arrows. Cool shadows, warm highlights, soft vignette. — 239 tests, build and Chrome touch checks passed.

<!-- task phase79-focus -->
- 2026-12-20 · alcobaca · done · Depth of field — Dim macro blur with the same masks. Focus stays bright. — 239 tests, build, Chrome and touch emulation passed.

<!-- task phase80-pedro-quarter -->
- 2026-12-20 · alcobaca · done · D. Pedro I block — Two wings, shops, passage, parking and trees by the school. — 240 tests, build and six Chrome views passed.

<!-- task phase81-ic9 -->
- 2026-12-20 · alcobaca · done · EN 8 to IC9 — Two slips and 790 m of access to the east edge, cars only. — 241 tests, build and four Chrome views passed.

<!-- task phase82-open-preview -->
- 2026-12-20 · alcobaca · done · Open local preview — Opened WanderPop in the Codex browser. — Verified title and interactive map controls.

<!-- task phase83-production -->
- 2026-12-20 · all · done · GitHub and Vercel release — Published d6320ca with the abbey visit, menus and IC9 access. — 241 tests and 780 production HTTP checks passed.

<!-- task alcobaca-front-mesh -->
- 2026-12-26 · alcobaca · partial · West front from photos — Rebuilt the west front mesh and generated its JSON before interruption. — 5719 faces exported, integration pending.

<!-- task alcobaca-west-front -->
- 2026-12-26 · alcobaca · done · West front and square — Integrated photo-based stonework, belfries, rose, portal, wings, stair and walking bounds. Reframed view 39. — 244 tests passed. Build passed with chunk size warning. Matching exports. Chrome 1280x850 and 390x844 verified.

<!-- task phase84-tablet-release -->
- 2026-12-26 · all · done · Tablet performance and release — Published 8bd9fcc with open backpack, responsive controls, lighter touch rendering and Alcobaça west front. — 245 tests, build, 777 production HTTP checks and four Chrome touch layouts passed.

<!-- task phase85-north-square -->
- 2026-12-26 · alcobaca · done · North façade and backpack — Added north wing masonry and view 42. Touch shortcuts dock by orientation. — 246 tests and build passed. Six emulated layouts checked.

<!-- task phase86-north-reference -->
- 2026-12-26 · alcobaca · done · North square — Modelled portal, fountain, oculus and stepped terrace from three photos. — 246 tests and build passed. Checked view 42 in Chrome.

<!-- task phase87-release -->
- 2026-12-26 · alcobaca · done · Production release — Published 068f87e to GitHub main and Vercel. — View 42 HTTP 200. JS and CSS identical to dist.

<!-- task phase88-mobile -->
- 2027-01-01 · alcobaca · done · Mobile rendering — Cull traffic and surface tiles on touch. Reuse stationary chunk scans. — 247 tests and build passed. Chrome touch emulation, same view, 35% fewer triangles.

<!-- task phase89-release -->
- 2027-01-01 · all · done · Mobile release — Published ca5ebc0 to main and Vercel. — HTTP 200. JS, CSS and both manifests match dist.

<!-- task phase90-mobile -->
- 2027-01-01 · all · done · Mobile performance — Cull faces and trees. Optimize traffic. — 251 tests and build OK. Chrome 3x CPU, phone 29 to 38 FPS, tablet 22 to 29.

<!-- task phase91-release -->
- 2027-01-01 · all · done · Mobile release — Published 1aace77 to main and Vercel. — HTTP 200. JS, CSS and both manifests match dist.

<!-- task phase92-startup -->
- 2027-01-01 · all · done · Faster startup — Inline loader. Start map before 3D. Skip debug data. — 254 tests and build OK. Simulated slow map 5.4s to 2.4s. Retry OK.

<!-- task phase93-release -->
- 2027-01-01 · all · done · Startup release — Published b603cc9 to main and Vercel. — HTTP 200. Loader and 14 JS/CSS files verified.

<!-- task phase94-streets -->
- 2027-01-01 · alcobaca · done · Street review — Views 43–45. Castelo, Afonso Lopes Vieira and Carolino streets and facades from Oct 2019 panoramas. — 256 tests and build OK. Touch layouts checked locally.

<!-- task phase95-hillside -->
- 2027-01-01 · alcobaca · done · Hillside streets — Views 46–48. Miguel Bombarda, Cândido dos Reis and Maria e Oliveira. Fronts, walls, walks and markings. — 257 tests and build OK. Touch views checked locally.

<!-- task phase96-release -->
- 2027-01-01 · alcobaca · done · Street release — Published b9b0fdd to main and Vercel. Views 43–48. — 257 tests and build OK. 14 live assets matched. Checked both touch layouts.

<!-- task phase97-terminal -->
- 2027-01-01 · alcobaca · done · Combatentes — Added four buildings in front of the terminal and view 49. Local only. — 258 tests and build OK. Checked 390 and 960 px.

<!-- task phase98-release -->
- 2027-01-01 · alcobaca · done · Combatentes release — Published e5090e1 to main and Vercel. View 49. — 14 live assets matched. Four buildings visible at 390 and 960 px.

<!-- task phase99-cemetery -->
- 2027-01-01 · alcobaca · done · Cemetery and controls — View 50, pinned bag, centred entry, map tools, touch compass, crossing and turning fixes. — 262 tests, build and touch emulation OK.

<!-- task phase100-release -->
- 2027-01-01 · alcobaca · done · Cemetery release — Published 2e9d1e8 to main and Vercel. View 50, touch and driving. — 14 assets matched. Touch, view 50 and throttle OK at 390 and 960 px.

<!-- task phase101-panorama -->
- 2027-01-02 · alcobaca · done · Panorama — West garden and entrance, east parking by Continente. Views 51–52. — 263 tests and build OK. Checked 390 and 960 px.
