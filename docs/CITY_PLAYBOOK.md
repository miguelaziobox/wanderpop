# WanderPop city creation and task history

Use START_HERE.md for routine work. Search this document by heading. Historical decisions describe Alcobaça unless labelled otherwise. The phase summaries below preserve the existing record. Older command transcripts were not available, so the commands here are reproducible recipes.

## City stages

1. **Inventory**. Choose a stable lowercase ASCII slug. Check CITY_CONFIGS in tools/geo/run_pipeline.py and CITY_CATALOG in src/app/config.ts for conflicts. Copy the structure of the closest existing city into a fresh entry. Verify WGS84 bounds (south, west, north, east), map origin, regional bounds, two camera positions, walk hint, hero landmark, names, translations and source rights. Record the evidence and gaps.
2. **Data**. Check tools/geo/requirements-geo.txt in an isolated Python environment. Inspect output paths and caches before running. Work in a new city folder, preserve existing overrides and back up any populated output. Generation removes stale chunks. OSM is the base. Check Overture overlaps, DGT coverage and vertical datum before enabling enrichment. PT-TM06 is EPSG:3763. Keep height provenance. Preserve open rings, holes and orientation. Only deduplicate within 5 cm. Never trace restricted imagery.
3. **Validate**. Inspect data_quality_report.json, manifest URLs, chunk index and schema parsing. Count structures by source, duplicates and gaps. Verify a connected pedestrian graph from entry to hero, tree positions, terrain bounds and scale. Preserve attribution. Register the manifest URL in CITY_CATALOG. Verify the actual city name to catch silent fallback to Alcobaça.
4. **Separate local content**. Search for alcobaca, fixed IDs, grid dimensions and coordinate offsets in the affected code. The city loader alone does not provide complete parity. Gate or extract the city-specific views, entrance grading, custom buildings, street furniture, parked cars, walk paths, lighting masks and terrain textures. Check CityWorld, App and Views first. Never reuse Alcobaça's origin, treePositions.json or auxiliary data for another city. Load optional layers only when available. Start with simple buildings.
5. **Architecture**. Compare licensed street photos with aerial roofs and footprints. Mark blind party walls. Preserve measured bays and vary shopfronts, shutters, trim, balconies, roof ridges and chimneys. Track manual corrections by stable building ID outside regenerated data. Use the existing Houdini kit README in assets/houdini for library work. Verify scale, pivots, normals, materials and both LODs in browser after export. Match light wood edges, paper fibres and matte finishes. Share materials, batch chunks and synchronize fold and shadow geometry.
6. **Public space**. Grade terrain before building roads. Clip footways against carriageways. Sample actual paving and bridge decks, bury stairs below the lowest ground and share tread profiles with walkers. Reserve footprints and furniture before routing. Check closed vehicle loops, turning clearance, crossings, yielding, motion pause and camera culling.
7. **Acceptance**. Compare target and reference cities on regional, city and street views. Check both locales, day/night, reduced motion, switching, reload, click-to-walk and mobile portrait. Test new city data independently of Alcobaça fixtures. Measure cold loading, memory, frame times and thermal stability on real devices before claiming mobile readiness. Record known limitations and the next action.

## Environmental interactions
Keep scene anchors scoped to the city. Match terrain, ground picks, camera presets and real prop transforms. Reuse an instanced batch, restore altered transforms, support reduced motion and user-gesture audio with mute. Verify whole-asset hover across roofs, facades and edges, clear space, pointer exit, keyboard focus, direct taps, replay and ordinary walking.

## Commands | PowerShell from project root

- Install JS dependencies with npm.cmd ci in a fresh checkout with lockfile. Start development with npm.cmd run dev.
- Install GIS dependencies in the intended environment with python -m pip install -r tools/geo/requirements-geo.txt. Check python tools/geo/run_pipeline.py --help. This entry point imports local sibling modules.
- For a registered, protected target set $city to its slug. Run python tools/geo/run_pipeline.py --city $city. Optional --no-overture and --no-lidar-buildings skip enrichment. --force refreshes Overpass downloads. npm.cmd run geo:extract targets Alcobaça and npm.cmd run geo:extract:obidos targets Óbidos.
- Alcobaça only. Follow specification §10.14 for dependencies. After graph changes inspect tools/geo/public_realm.py and run python -I tools/geo/traffic.py for vehicle circuits. After tree changes run node tools/geo/tree_positions.mjs. Review docs/STREET_COVERAGE.md before rerunning tools/geo/frontages.py.
- Test one suite with npm.cmd test -- tests/unit/phase23.test.ts. Run npm.cmd run typecheck, npm.cmd test, then npm.cmd run build. Preview dist with npm.cmd run preview -- --port 4187 --strictPort. Rebuild after edits.
- Inspect http://localhost:4187/?city=obidos&debug=true with the intended slug. Compare &buildings=simple with houses. Alcobaça supports ?view=39 through ?view=41. With debug enabled inspect window.__wanderpopBench.trafficStats() and getMetrics().

## New city acceptance checklist

- Record the city slug, source dates and attribution, which heights are measured, and the known coverage gaps. Keep imagery and raw downloads outside the generated city data.
- Compare the generated manifest, chunk URLs and walking graph with the schemas in `src/schemas/citySchema.ts`. Check the registration in `CITY_CATALOG` and open the city by slug to confirm the displayed name.
- Check the new city from regional to street level. Verify the landmark approach and an actual walk from entry to the landmark. Test city switching and reload in both languages.
- Add city-specific interactions after the basic map works. Enable driving, free walking, story actors and public-space assets when their local data and controls are ready.
- Check the workspace changes and confirm that the generator only wrote the intended city. Run `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build`. Record browser and device tests separately from automated and HTTP checks.

## Reusing the explorer

Keep the hero in src/character separate from crowds. Reuse its rig and paper mask across cities. When changing the satchel emblem or silhouette, check explorer.svg at regional scale. Keep one body mesh per character with packed colours and weights. Run npm.cmd test -- tests/unit/explorer.test.ts to check geometry budgets, foot contact across level changes and cleanup. Inspect the close model, regional marker and reduced motion in the browser.

## Free walks in future cities

Enable Walk once the city supplies terrain bounds, walkable surface heights, obstacle footprints, traffic and camera clearance. Share these layers with the car and pedestrian simulations. Allow pedestrians to leave the street network. Test spawns at local views, a crossing, stairs and bridges. Check both orientations, multi-touch and first-person visibility. Run npm.cmd test -- tests/unit/footTour.test.ts tests/unit/roads32.test.ts for the Alcobaça baseline. Keep per-city tests and data separate.

## Closeout

Refresh changed baseline facts and rules first. Create a fresh UTF-8 JSON file such as output/task.json using this shape. Use a unique lowercase ID, Lisbon date, done or partial status, and one line per field. Exclude credentials and raw logs.

```json
{"id":"example-city-check","date":"2026-12-13","city":"example","status":"partial","task":"Check city loading","changes":"Inspected manifest","files":"manifest.json","commands":"npm.cmd run dev","result":"City loaded, portrait QA pending","next":"Check mobile layout"}
```

Run node tools/task-memory.mjs output/task.json then node tools/task-memory.mjs --check. Use one writer. The helper replaces only the latest checkpoint in START_HERE.md and appends the task to this guide and both project records. Reuse an identical record only to retry the latest write. If interrupted check the four files and restore missing entries before starting another record. Correct earlier results via a new dated entry.

## Historical work through Phase 23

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

## Task log

<!-- task 2026-12-13-city-memory -->
### 2026-12-13 · all · done · Reusable city workflow and project memory

Added the project skill, startup cache, city playbook, historical summary and closeout helper. Corrected city isolation guidance. App unchanged.

- Files — AGENTS.md, CLAUDE.md, .agents/skills/wanderpop-city, docs, tools/task-memory.mjs
- Commands — quick_validate.py .agents/skills/wanderpop-city, node tools/task-memory.mjs .task-continuity/city-memory/record.json, node tools/task-memory.mjs --check
- Outcome — Skill validation and four-document checkpoint check passed.
- Next — Use the routing table for the next requested task. Real-device profiling remains open.

<!-- task phase24-surprises -->
### 2026-12-13 · alcobaca · done · Interactive environmental surprises

Added nine replayable scenes, map taps, house window glows, session discovery count and optional sound.

- Files — Surprises, CityWorld, Groves, StreetLife, PublicRealm, houseMaterial, App, Views, styles, surprises.test.ts
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/live24.cjs, node output/move24.cjs
- Outcome — 120 tests passed. Build passed with chunk size warning. Chrome checked direct fountain tap, scenes and small-screen menu.
- Next — Physical device performance and audio listening checks remain unverified.

<!-- task phase25-direct-hints -->
### 2026-12-13 · alcobaca · done · Direct object targets and sound

Replaced Play and its submenu with projected rings, tap-triggered audio and mute.

- Files — ObjectHints, Surprises, CityWorld, ChunkManager, StreetLife, Views, App, styles, surprises.test.ts
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/again25.cjs
- Outcome — 121 tests and build passed. Chrome checked target taps and oscillator starts with mute on and off. Bundle warning remains.
- Next — Physical device audio and performance remain unverified.

<!-- task phase26-proximity -->
### 2026-12-13 · alcobaca · done · Proximity hints

Replaced persistent targets with larger translucent white rings and bilingual captions on approach.

- Files — ObjectHints.ts, styles.css, surprises.test.ts
- Commands — npm.cmd test, npm.cmd run build, node output/near26.cjs, node output/touch26.cjs
- Outcome — 122 tests passed. Chrome checked reveal, caption, exit, activation and emulated touch. Build passed with bundle warning.
- Next — Physical device testing remains open.

<!-- task phase27-hover -->
### 2026-12-13 · alcobaca · done · Whole-asset hover

Shared surface picking between mouse hover and clicks. The captioned ring follows the pointer across the asset.

- Files — CityWorld.ts, ObjectHints.ts, styles.css, surprises.test.ts
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/hover27.cjs, node output/water27.cjs
- Outcome — 123 tests passed. Chrome checked monastery facade, stairs, square, houses and fountain audio. Build passed with bundle warning.
- Next — Benchmark hover on low-end hardware.


## Discovery passports
Use stable interaction IDs and city-specific versioned storage. Test each destination with the local projection, verify that travel alone awards nothing and check duplicates, damaged saves, reloads and completion in both languages.

<!-- task phase28-passport -->
### 2026-12-13 · alcobaca · done · WanderPop Passport

Added nine illustrated stamps, Portuguese and English clues, camera shortcuts, discovery notifications and browser storage.

- Files — src/components/Passport.tsx, passport.css, App.tsx, tests/unit/passport.test.ts
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/qa28.cjs, node output/all28.cjs
- Outcome — 126 tests passed. Build passed with bundle warning. Chrome verified all nine destinations and awards, duplicate prevention, reload, language switch and portrait layout.
- Next — Check on physical phones. Progress is browser-local.


## Exploration stamps
Verify city-local trigger coordinates and street name prefixes on desktop and narrow screens. Deduplicate names across segments, exclude squares and test ten reachable streets. Migrate only equivalent awards. Capture postcards during map render, keep map attribution and verify download, muted audio and reload.

<!-- task phase29-exploration -->
### 2026-12-13 · alcobaca · done · Folding exploration passport

Nine discovery stamps with distinct illustrations, ink texture, sound, street tracking, golden apple, story, night and postcard creation. Migrates matching legacy progress.

- Files — Passport.tsx, passportData.ts, Keepsake.tsx, passport.css, App.tsx, CityWorld.ts, ObjectHints.ts, streetIndex.ts, Surprises.ts, passport.test.ts
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/qa29.cjs, node output/mobile29.cjs, node output/sound29.cjs
- Outcome — 129 tests passed. Build passed with bundle warning. Chrome verified collection and reload in desktop and portrait, ten distinct streets, PNG download, animation and mute.
- Next — Physical device testing and future city collections remain open.


## Historical paper stories
Confirm sources and label legends. Split crossing faces before assigning hinges, keep stair geometry fixed and match colour and shadow passes. Test first entry, interruption, credit only on completion, return to the original view, reduced motion, narrow screens, notes, mute and locale switching. Bundle narration by chapter and language, request on opt-in and verify playback in a browser without installed voices.

<!-- task phase30-letter -->
### 2026-12-13 · alcobaca · done · Pedro and Ines paper story

Added wax letter, cinematic camera, hinged monastery, pop-up scenes, optional PT and EN audio, history notes and completion stamp.

- Files — App.tsx, Story.tsx, PaperStage.tsx, storyChapters.ts, story.css, styles.css, Passport.tsx, Keepsake.tsx, BookLeaves.ts, StoryNave.ts, PaperFootprint.ts, CityWorld.ts, houseMaterial.ts, public/stories/pedro-ines, story.test.ts
- Commands — python -X utf8 output/story-tools/record.py, node output/qa30.cjs, node output/mobile30.cjs, node output/audio30.cjs, npm.cmd run typecheck, npm.cmd test, npm.cmd run build
- Outcome — 132 tests passed. Chrome checked opening, pages, stamp, portrait, audio, pause, language and early exit. Build passed with bundle warning.
- Next — Physical device and native speaker checks remain open. Other stories are future options.


## Adding a second story
Keep story and stamp IDs stable. Append new stamps, preserve old saves and test completion from a previously full passport. Verify the shared player restores the right portal emblem, narration path, time of day and award for each story. Distinguish founding, construction and consecration dates.

<!-- task phase31-charter -->
### 2026-12-13 · alcobaca · done · The Founding of the Monastery

Added a crown-sealed 67-second charter story, dawn portal, four paper scenes, PT and EN narration and tenth stamp. Existing v2 progress retained.

- Files — App.tsx, Story.tsx, foundingChapters.ts, FoundingScene.tsx, PaperStage.tsx, PaperTree.tsx, styles.css, story.css, passport.css, Passport.tsx, passportData.ts, StoryNave.ts, CityWorld.ts, public/stories/founding, story.test.ts
- Commands — python -X utf8 output/story-tools/founding.py, node output/qa31.cjs, node output/mobile31.cjs, node output/mobile30.cjs, npm.cmd run typecheck, npm.cmd test, npm.cmd run build
- Outcome — 135 tests passed. Chrome checked both stories, PT and EN playback, desktop and portrait, early exit and persistence from nine to ten stamps. Build passed with bundle warning.
- Next — Physical device and native speaker checks remain open.


## Road grading and setbacks

After changing road widths, XY geometry, chunks, origin or overview order, regenerate only the matching city table. For Alcobaca in PowerShell with numpy and Shapely 2.1 or later available, run the following from the root.

    $env:ROAD_EXPORT="1"
    node_modules/.bin/vitest.cmd run tests/unit/roads32.test.ts
    Remove-Item Env:ROAD_EXPORT
    python tools/geo/alcobaca_setbacks.py
    npm.cmd test

The export is a temporary Float64 XYZ triangle stream in output/deck32.bin. Verify a fresh export before baking. Check junction coverage, signed areas, terrain penetration, the 0.1 m ceiling per half-metre centreline interval, overview slots, clipped wings and both detail levels. Preserve original GIS inputs and isolate new city IDs. Inspect custom structures and overhangs as well as footprints. Use views 8, 23 and 27 for visual checks.

<!-- task phase32-roads -->
### 2026-12-13 · alcobaca · done · Graded roads and roadside building clearance

Joined and graded vehicle roads. Traffic samples the vehicle deck. Applied 315 footprint setbacks and protected nearby lots, including distant silhouettes and walking obstacles. See playbook for rebaking.

- Files — src/world RoadGrade, RoadNetwork, RoadClip, RoadDraper, PavingHeight, TerrainMesh, CityWorld, PublicRealm, StreetLife, StreetLots, alcobacaSetbacks.json, ChunkManager, HouseChunkBuilder, PaperFootprint, Campuses, CardModel. tools/geo/alcobaca_setbacks.py and tests/unit roads32 and realm.
- Commands — ROAD_EXPORT=1 vitest run tests/unit/roads32.test.ts, python tools/geo/alcobaca_setbacks.py, npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/qa32.cjs
- Outcome — 139 tests passed across 25 files. Typecheck and build passed with a bundle warning. 191 footprint conflicts reduced to zero across 2244 buildings. Checked 539 roadside meshes at both LODs, 220263 centreline samples and Chrome views 8, 23 and 27.
- Next — Rebake after road layout or chunk changes. Check steep outer slopes with a driving prototype and benchmark on physical mobile hardware.


## Driving regression

Use the exact vehicle mesh and local metres. Keep the segment filter aligned with RoadNetwork. Reuse streetObstacles for scene and test placement. Run node_modules/.bin/vitest.cmd run tests/unit/driver.test.ts tests/unit/roads32.test.ts for vehicle physics, traffic, geometry and isolated segment checks. Inspect changes to segment counts before updating coverage expectations. Check city toolbar entry, turn around, simultaneous touch input, braking, reverse, steep camera clearance, exit and restoration of map controls. Test additional cities against their own road and obstacle data before enabling the control.

<!-- task phase33-drive -->
### 2026-12-13 · alcobaca · done · Drive a cardboard car

Added PT/EN driving with keyboard and touch, slope physics, chase camera, collision stops, traffic yielding, speed and trip display. Cleared bridge rail and stadium obstructions.

- Files — src/app/App.tsx, src/components Views, Drive and drive.css, src/world Driver, CityWorld, StreetLife, Traffic, streetObstacles and PublicRealm, tests/unit driver and roads32.
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/qa33.cjs 23, node output/steep33.cjs, node output/touch33.cjs
- Outcome — 145 tests passed across 26 files. Typecheck and production build passed with a bundle warning. 9652 isolated passes on 4826 in-bounds vehicle segments including approximately 18.5% grade. Chrome keyboard and touch emulation passed.
- Next — Benchmark physical mobile devices and exercise extended live traffic journeys through complex junctions.


## Alcobaça terrain inlays

After the road export and building setback bake, run python tools/geo/alcobaca_ground.py with Shapely 2.1+ and NumPy. Keep output/city17.json (the same OpenStreetMap extract used by public_realm.py), output/deck32.bin, urban_grid, overview, trees and groves current. If a changed road makes the old terrain check fail, regenerate the layers from the fresh export, then rerun the tests. The script writes only public/city-data/alcobaca/ground34.bin and ground34.json. Each face has seven little-endian uint16 values, one finish ID and three XY pairs in sixteenths of a metre from the grid southwest corner. Split at terrain cell diagonals before quantizing and test the final XY against actual driving triangles. Inspect parks, market, east residential streets and large lots. Separate mapped boundaries from estimated yard layouts and stalls. Adapt origin, grid, exclusion masks and data paths before applying this process to another city.

<!-- task phase34-terrain -->
### 2026-12-13 · alcobaca · done · Parking, gardens and pavement

Integrated terrain-following paved sidewalks, parking and markings, planted tree pits, lawns, cultivated ground and paper shrub groups. Parking layouts and untagged sidewalks are estimated. Added parked car obstacles.

- Files — tools/geo/alcobaca_ground.py, public/city-data/alcobaca/ground34.bin and ground34.json, src/world GroundInlays, CityWorld, PublicRealm, StreetLife, src/materials/MaterialPalette.ts, tests/unit/roads32.test.ts
- Commands — python tools/geo/alcobaca_ground.py, node output/qa34.cjs, npm.cmd run typecheck, npm.cmd test, npm.cmd run build
- Outcome — All 145 tests passed in 26 files including 9652 driving passes. Typecheck and production build passed with a bundle warning. Zero terrain inlay intersections with the vehicle deck. Chrome checked four city views.
- Next — Rebake after changes to roads or sites. Verify estimated parking and sidewalks against newer surveys and measure loading on physical phones.


## Place and story workflow

Bind the site to rendered building records, including detached wings, and use the site polygon only for open ground. Check which rings are closed before removing any terminal vertex. Test entrances on corrected rings. Verify the camera after the reveal settles, including signs under balconies and adjacent roofs. Keep existing surprise actions ahead of ordinary house handling. For each new local story add three illustrated pages and a clip per page and language. Verify the directory, direct clicks, language, narration, notes, exit and map restoration. Keep other cities independent.

<!-- task phase35-places -->
### 2026-12-15 · alcobaca · done · Places, supermarkets and local stories

Added 39 bilingual places, ten short stories with 60 voice clips, eight shop façades and four civic models. Place clicks bypass house unfolding. Architectural details are estimates.

- Files — Places.ts, Retail.ts, Venues.ts, HouseChunkBuilder.ts, CityWorld.ts, ObjectHints.ts, Campuses.ts, App.tsx, Views.tsx, PlaceCard.tsx, Story.tsx, PaperStage.tsx, LocalScene.tsx, localStories.json, CSS, public/stories/places, tests/unit/places.test.ts
- Commands — python -X utf8 output/story-tools/places.py, python -X utf8 output/story-tools/venues.py, npm.cmd run dev -- --host 127.0.0.1 --port 5185, node output/qa35.cjs, npm.cmd run typecheck, npm.cmd test, npm.cmd run build
- Outcome — 148 tests across 27 files, typecheck and production build passed. Bundle warning remains. Checked shops and portrait layout in Chrome and venue clicks, cards and story controls in Codex.
- Next — Verify inferred shop details against newer photos. Check performance on real phones.

### Driving and level areas for future cities

Keep each city's level areas tied to its survey origin, spacing and extents. Constrain road controls and ground together before clearance. Test the road datum against the triangulated ground as well as against adjacent samples. Height-only changes use the existing planar inlays. Rebuild them if road outlines move. Use the adjusted overview rings for camera collision even with unloaded detail. Test drags across thin walls, courtyards, parked and moving vehicle selection, shoulder sliding in both directions and yielding to pedestrians while sliding. Check the same approach in both camera modes.

<!-- task phase36-drive -->
### 2026-12-15 · alcobaca · done · Car selection, cockpit, sliding, camera collision and level parking

Pick a map car or model, switch view with C and slide along road edges. Added camera clearance and shared terrain and road heights for the square, its parking and Panorama. Roof and site heights are estimates.

- Files — App.tsx, Garage.tsx, Drive.tsx, drive.css, Driver.ts, Traffic.ts, StreetLife.ts, CameraGuard.ts, CityWorld.ts, RoadGrade.ts, LevelGround.ts, driver.test.ts, cameraGuard.test.ts, roads32.test.ts
- Commands — npm.cmd exec -- vitest run tests/unit/driver.test.ts, npm.cmd run typecheck, npm.cmd test, npm.cmd run build, Codex browser on port 5185
- Outcome — 154 tests in 28 files passed including 9,652 isolated road runs. Typecheck and build passed with a size warning. Browser checked garage, parked and moving cars, camera switch, slide, exit and both locations.
- Next — Check low-end phones and refine roof clearance for detailed landmark towers.

## Reusing Phase 37 in another city

- Await map attachment and measured data independently. Verify cold reloads in both arrival orders, including planting and parking stripes.
- Review cut or split footprints on imagery against both bridge and river layers. Preserve the measured data. Apply vetted corrections by stable city-specific ID in both detail and overview before creating obstacles. Recheck overview slots after every rebake.
- The Alcobaça park and street-name generator writes city-specific JSON. Adapt the origin, source and destination first for another city. Check clearance after projection. Use nearby street names only with a visible qualifier.
- Check paired edge heights and steep routes together. Keep shared junctions continuous. For sports, separate preview meshes from interactive state and test a scoring run using controls alone.

<!-- task phase37-parks-sports -->
### 2026-12-15 · alcobaca · done · Parks, castle, roads, stories and playable sports

Added Parque Verde, court pond, park and parking details, castle reconstruction, illustrated stories, tennis and football. Fixed terrain startup, six cut lots and two bridge returns. Reduced road tilt and added driving street labels.

- Files — Parks.ts, alcobaca_parks.py, alcobacaParks.json, alcobacaStreetNames.json, PublicRealm, ObjectHints, Surprises, CityWorld, Places, Castle, StreetLots, ChunkManager, RoadGrade, RoadNetwork, Drive, Driver, App, PlaceCard, StoryDetails, LocalScene, Sports, match, matchArt, sports.css, unit tests and docs
- Commands — python output/sites37.py, python output/collide32.py, python output/fit37.py, python output/check37.py, python tools/geo/alcobaca_parks.py, npm.cmd run typecheck, npm.cmd test, npm.cmd run build, Codex browser port 5185
- Outcome — 161 tests in 29 files passed including 9,652 road runs. Typecheck and build passed with a size warning. Browser checked sports, castle, driving labels, story and terrain.
- Next — Review residual tilt near junctions and test touch performance on a low-end phone. Castle heights, pond and moved lots are estimates.

## Phase 38 reusable checks

1. Inspect OSM tags before mapping a museum or hotel. The named feature may be a perimeter, or one wing within an existing interactive building. Match corrected open rings and avoid duplicate targets. Project roof eaves after setbacks and run the complete road clearance test again.
2. Keep narration behind the opt-in. The local helper output/story-tools/culture38.py reads localStories.json and the existing pt/en Piper models. Restrict its key list to the intended stories, spell out dates and verify page lengths and HTTP audio bytes. Output helpers depend on this workstation.
3. For sports test user controls in each difficulty, including missed shots, cancellation, simultaneous inputs and held buttons between points. Check keyboard, touch and orientation changes separately. Do not equate render-budget tests with physical device testing.

<!-- task phase38-culture-devices -->
### 2026-12-15 · alcobaca · done · Cultural places, difficulty levels, clouds and device controls

Added three cultural models and bilingual stories. Rita and Diogo offer Easy and Challenge. Added cloud drift, sliding multi-touch controls, safe areas and display budgets.

- Files — src/world/Culture.ts, Places, Venues, Retail, HouseChunkBuilder, PaperSky, CityWorld, App, display, CultureScene, StoryDetails, LocalScene, Story, localStories.json, public/stories/places, Drive, Sports, match, padInputs, CSS, index.html, tests/unit/phase38.test.ts, docs
- Commands — python output/sites38.py, python output/aerial38.py, python output/story-tools/culture38.py, node output/checkArt38.mjs, python output/proof38.py, npm.cmd test -- tests/unit/roads32.test.ts, npm.cmd run typecheck, npm.cmd test, npm.cmd run build, local HTTP audio checks on 5185
- Outcome — 168 tests in 30 files, typecheck and build passed with a bundle warning. Inspected static projections and nine spreads. All 18 audio responses matched. Live browser unavailable.
- Next — Check touch, story playback, cockpit, clouds and rotation in a browser and on phones and tablets. Facade details are estimates.

<!-- task phase39-explorer -->
### 2026-12-15 · alcobaca · done · Craft Paper Explorer traveler

Rebuilt the traveler and map marker from the character sheet. One skinned mesh, two detail levels, shared paper grain, articulated boots and stitched pack.

- Files — src/character/Explorer.ts, src/character/Traveler.ts, src/character/explorer.svg, src/app/App.tsx, src/world/CityWorld.ts, src/materials/MaterialPalette.ts, tests/unit/explorer.test.ts, docs
- Commands — node output/model39.mjs, Blender 5.3 --background --factory-startup --threads 6 --python-exit-code 1 --python output/render39.py, npm.cmd test -- tests/unit/explorer.test.ts, npm.cmd run typecheck, npm.cmd test, npm.cmd run build
- Outcome — 171 tests across 31 files, typecheck and build passed with a bundle warning. Inspected Blender render and verified foot contact for 135 frames.
- Next — Check WebGL appearance and profile physical phones and tablets.

<!-- task phase40-free-walk -->
### 2026-12-15 · alcobaca · done · Free walk with the traveler

Added A pé beside Conduzir. Three cameras, three paces, continuous walking, touch and keyboard movement, off-road collisions and return to the last position.

- Files — src/app/App.tsx, src/components/Views.tsx, Walk.tsx, walk.css, src/world/FootTour.ts, CameraGuard.ts, CityWorld.ts, src/character/RouteFollower.ts, Traveler.ts, tests/unit/footTour.test.ts, roads32.test.ts, docs
- Commands — npm.cmd test -- tests/unit/footTour.test.ts, npm.cmd test -- tests/unit/roads32.test.ts, npm.cmd run typecheck, npm.cmd test, npm.cmd run build, local HTTP module checks on 5185
- Outcome — 180 tests in 32 files, typecheck and build passed with a bundle warning. Simulated 39 city views. HTTP checks passed. Browser unavailable.
- Next — Verify WebGL framing, simultaneous touch and rotation on phones and tablets.

<!-- task phase41-publish-prep -->
### 2026-12-15 · all · done · Prepare GitHub and Vercel release

Configured Vercel and Node 24, documented the first Git push, and excluded local files, backups and the unused HDRI.

- Files — .gitignore, package.json, package-lock.json, vercel.json, README.md, docs
- Commands — git ls-remote, git ls-files, npm.cmd ci --offline --no-audit --no-fund, npm.cmd run build, npm.cmd test, Vite preview HTTP checks
- Outcome — Remote returned no refs. Clean copy built and passed 180 tests and 551 HTTP checks. Vite still warns about large JS bundles.
- Next — Push to GitHub and import into Vercel when publication is requested.

<!-- task phase42-github-upload -->
### 2026-12-15 · all · done · Publish the app to GitHub

Initialized Git on main and uploaded the validated source and both city datasets to miguelaziobox/wanderpop. Vercel deployment remains pending.

- Files — Application source, public assets, tests, project docs and release configuration
- Commands — git init -b main, git remote add origin, git add --all, git commit, git push --set-upstream origin main
- Outcome — Initial commit 47e3a62 created the remote main branch. Audited all 976 staged files against the clean release copy.
- Next — Import the GitHub repository into Vercel when requested.

<!-- task phase43-vercel-production -->
### 2026-12-15 · all · done · Deploy GitHub main to Vercel production

Linked the Vercel project to miguelaziobox/wanderpop and deployed GitHub main at d723b7c. Production domain is https://wanderpop-lemon.vercel.app.

- Files — docs and local verification script in output
- Commands — git archive main, npm.cmd ci, npm.cmd run build, npm.cmd test, vercel api project and deployment POSTs, vercel inspect, node output/verify-vercel43.mjs
- Outcome — Vercel Ready. 180 automated tests and 654 public HTTP checks passed. Browser access unavailable for interactive WebGL QA.
- Next — Run a browser interaction check when browser access is available.

<!-- task phase44-context-tools -->
### 2026-12-16 · all · done · Compact context and workflow for new cities

Updated the skill, startup context and archive. Added a Node command for city instructions and short, targeted history searches.

- Files — .agents/skills/wanderpop-city/SKILL.md, docs, README.md, tools/project-context.mjs
- Commands — node tools/project-context.mjs start, city and find; node tools/task-memory.mjs output/task44.json; node tools/task-memory.mjs --check
- Outcome — Verified the startup budget, city sections, archive search limits, missing results and synchronized checkpoints.
- Next — For new cities, start with the skill and the city command.

<!-- task phase45-driving -->
### 2026-12-16 · alcobaca · done · Child-friendly driving and traffic recovery

Drag to orbit, pinch or scroll for range. Cockpit wheel and pedals, H horn, assisted following, queue detours, checked U-turns, walker reversal and stable paint with simpler shading on ≤4 cores.

- Files — src/components/{Drive.tsx,driveGestures.ts,drive.css}, src/world/{Traffic,Driver,StreetLife,CityWorld}.ts, tests/unit/flow45.test.ts, docs/START_HERE.md
- Commands — npm.cmd run dev -- --host 127.0.0.1 --port 5185, npm.cmd run typecheck, npm.cmd run test, npm.cmd run build, node tools/task-memory.mjs output/task45.json
- Outcome — 187 tests, types and build passed. Local browser tested orbit and pedals in phone layouts. No physical device test.
- Next — Verify paint and multitouch on a low-end phone before release.

<!-- task phase46-wheel -->
### 2026-12-16 · alcobaca · done · Shared steering controls

Exterior and cockpit share a larger wheel, centered gauges, horn hub (H) and three pedals. Exterior scene drags still orbit. Keep wheel and orbit pointer ownership separate.

- Files — src/components/Drive.tsx, src/components/drive.css
- Commands — npm.cmd run typecheck, npm.cmd run test, npm.cmd run build, node tools/task-memory.mjs output/task46.json
- Outcome — 187 tests, types and build passed. Checked desktop layout and both views at 360×700. Drove, steered and braked outside.
- Next — Verify multitouch and paint on a low-end phone.

<!-- task phase47-head-on -->
### 2026-12-16 · alcobaca · done · Clear head-on driving blocks

Oncoming traffic reverses along its lane when clear, signals queued cars to back up and retries mapped exits after 6 m. Preserve signed speed for walker checks.

- Files — src/world/Traffic.ts, tests/unit/headOn.test.ts, docs/START_HERE.md
- Commands — npx.cmd vitest run tests/unit/headOn.test.ts, npm.cmd run typecheck, npm.cmd run test, npm.cmd run build
- Outcome — Types, build and 193 tests passed, including six head-on and clearance scenarios.
- Next — Check real-device traffic on narrow streets, paint and multitouch.

<!-- task phase48-production -->
### 2026-12-16 · all · done · Publish driving update to production

Pushed aeba93c to GitHub main. The linked Vercel deployment serves the new driving build at wanderpop-lemon.vercel.app.

- Files — Release commit aeba93c and project closeout documents
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, git push origin main, node output/verify-vercel48.mjs https://wanderpop-lemon.vercel.app/
- Outcome — 193 tests and 654 production HTTP checks passed. Served assets match the local build.
- Next — Continue real-device driving checks when available.

<!-- task phase49-mobile -->
### 2026-12-16 · all · done · Manual walk start and mobile controls

Enter the city idle. Added fullscreen, independent horn touches, draggable sports balls and racket or shot controls.

- Files — src/app/App.tsx, src/camera/CameraCoordinator.ts, src/components/{MapControls,Drive,Sports,FullscreenButton}.tsx, sports.css, src/styles.css, src/locales, tests/unit/phase38.test.ts
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build
- Outcome — 194 tests, types and build passed. Browser verified idle entry, fullscreen and both sports. Simulated horn plus pedal.
- Next — Check Android system bars and multitouch on hardware.

<!-- task phase50-production -->
### 2026-12-16 · all · done · Release the mobile controls update

Pushed 18be75d to GitHub main and verified the linked Vercel production deployment.

- Files — Release commit 18be75d and the project closeout documents
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, git push origin main, node output/verify-vercel50.mjs https://wanderpop-lemon.vercel.app/
- Outcome — 194 tests passed. 654 production HTTP checks passed. Served assets match the local build.
- Next — Verify Android system bars and multitouch on a physical device.

<!-- task phase51-balloon -->
### 2026-12-16 · alcobaca · done · Fly a balloon from Monastery Square

Voar or a tap swaps the supplied balloon art. Flight follows terrain and roof meshes with 0–6 m manual lift. Nearby footprints bound travel.

- Files — App, Views, styles, Flight, flight.css, Balloon, BalloonFlight, CityWorld, ObjectHints, ChunkManager, balloon.test.ts, public/city-data/alcobaca/balloon*.webp, docs
- Commands — npm.cmd run typecheck, node_modules/.bin/vitest.cmd run tests/unit/balloon.test.ts, npm.cmd test, npm.cmd run build, node output/flight.cjs, node output/flight2.cjs, node output/flight3.cjs
- Outcome — 198 tests and build passed with a bundle warning. Chrome checked PT/EN, direct boarding, touch, return, drive and walk.
- Next — Check on physical phones. Local only.

<!-- task phase52-balloon-3d -->
### 2026-12-16 · alcobaca · done · 3D balloon and flight controls

Textured mesh and Explorer board at (-157,-77). Floor 27 m above ground and 7 m above roofs, plus 0–22 m lift. Drag to orbit, C to reset, Shift or 2× for 108 km/h.

- Files — Balloon.ts, BalloonFlight.ts, CityWorld.ts, driveGestures.ts, Flight.tsx, flight.css, balloon.test.ts, docs
- Commands — npm.cmd run typecheck, node_modules/.bin/vitest.cmd run tests/unit/balloon.test.ts tests/unit/flow45.test.ts, node output/flight.cjs, node output/flight52.cjs, node output/flight52mobile.cjs, npm.cmd test, npm.cmd run build
- Outcome — 201 tests passed. Build passed with size warning. Chrome checked picking, orbit, zoom, boost and touch.
- Next — Physical device QA. Local only.

<!-- task phase53-flight-steering -->
### 2026-12-16 · alcobaca · done · Balloon steering and house animation

Drag steers by default. V toggles free orbit. Up and down advance and reverse. Added 30 m around roofs and restored in-flight unfolding unless reduced motion is on.

- Files — BalloonFlight.ts, CityWorld.ts, Flight.tsx, flight.css, balloon.test.ts and docs
- Commands — node_modules/.bin/vitest.cmd run tests/unit/balloon.test.ts, npm.cmd run typecheck, node output/flight53.cjs, npm.cmd test, npm.cmd run build
- Outcome — 203 tests and build passed with a size warning. Chrome checked steering, reverse and folding at 2×.
- Next — Physical device QA. Local only.

<!-- task phase54-balloon-range -->
### 2026-12-16 · alcobaca · done · Extend balloon range

Flight reaches 150 m from building cells, up from 30 m. Terrain bounds still apply. Overlapping margins connect neighbourhoods.

- Files — BalloonFlight.ts, balloon.test.ts and docs
- Commands — node output/flight-range.mjs, node_modules/.bin/vitest.cmd run tests/unit/balloon.test.ts, npm.cmd test, npm.cmd run build
- Outcome — 205 tests and build passed with a size warning. Southeast from the square reached 2 km vs 158 m.
- Next — Local only. Check on a phone.

<!-- task phase55-terrain-flight -->
### 2026-12-16 · alcobaca · done · Fly to every terrain edge

Removed footprint limits. Full terrain bounds, 120 m lift above automatic clearance, 12 m/s vertical control and a longer camera range for steep views.

- Files — BalloonFlight.ts, CityWorld.ts, Flight.tsx, balloon.test.ts and docs
- Commands — node_modules/.bin/vitest.cmd run tests/unit/balloon.test.ts, npm.cmd run typecheck, node output/flight55.cjs, node output/flight55-range.mjs, npm.cmd test, npm.cmd run build
- Outcome — 208 tests and build passed with a size warning. Chrome verified tilt and zoom at 148 m above the square.
- Next — Local only. Physical phone QA pending.

<!-- task phase56-balloon-production -->
### 2026-12-16 · alcobaca · done · Release balloon flights

Pushed b78cc93 to GitHub main and verified the linked Vercel production deployment.

- Files — Balloon release b78cc93 and four project records
- Commands — npm.cmd test, npm.cmd run build, git push origin main, node output/verify-vercel56.mjs https://wanderpop-lemon.vercel.app/
- Outcome — 208 tests and 656 production HTTP checks passed. Served assets including both balloon textures match the local build.
- Next — Physical phone QA pending.

<!-- task phase57-tablet-camera -->
### 2026-12-16 · all · done · Tablet camera controls

Added tap and hold arrows for rotation and tilt on the map and in flight. Flight respects steering mode.

- Files — src/app/App.tsx, src/components/{MapControls,CameraAxes,Flight}.tsx, src/components/cameraAxes.css, docs/START_HERE.md
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/axes-final.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 208 tests and build passed. Emulated tablet checks confirmed stable zoom and center.
- Next — Physical tablet QA pending. Local only.

<!-- task phase58-tablet-production -->
### 2026-12-16 · all · done · Release tablet camera controls

Pushed 0d2f8cb to GitHub main and verified the linked Vercel deployment.

- Files — Tablet camera release 0d2f8cb and four project records
- Commands — npm.cmd test, npm.cmd run build, git push origin main, node output/verify-vercel56.mjs https://wanderpop-lemon.vercel.app/
- Outcome — 208 tests and 656 production HTTP checks passed. Served assets match the local build.
- Next — Physical tablet QA pending.

<!-- task phase59-child-driving -->
### 2026-12-17 · alcobaca · done · Child-friendly driving and street signs

Clear moving cars within 32 m while driving. Show named roads on hover in map and car views. Added pedal, camera, walking and menu icons.

- Files — Traffic, StreetLife, Driver, CityWorld, ObjectHints, Drive, Views, Walk, drive.css, walk.css, flow45.test.ts and project records
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/kids59.cjs, node output/road59.cjs, node output/named59.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 209 tests and build passed. Chrome checked named streets, driving and mobile icons.
- Next — Local only. Physical tablet QA pending.

<!-- task phase60-yielding-traffic -->
### 2026-12-17 · alcobaca · done · Coordinate traffic around the driver

Replaced car removal with steering and reverse prediction. Two nearby cars take priority. Others slow or back up along their lane when clear.

- Files — Traffic.ts, StreetLife.ts, Driver.ts, tests/unit/flow45.test.ts, project records
- Commands — npm.cmd test, npm.cmd run build, node output/traffic60.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 212 tests and build passed. Chrome counted 332 traffic cars before, during and after driving.
- Next — Local only. Physical tablet QA pending.

<!-- task phase61-street-labels -->
### 2026-12-17 · alcobaca · done · Label every road

Map and dashboard use mapped names or local WP codes with nearby names. Vehicle pavement takes priority over paths.

- Files — Driver.ts, CityWorld.ts, ObjectHints.ts, Drive.tsx, drive.css, phase37.test.ts and project records
- Commands — npm.cmd test, npm.cmd run build, node output/labels61.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 213 tests and build passed. Chrome checked named and unnamed roads at different zoom levels and in driving mode.
- Next — Local only. WP codes are game references.

<!-- task phase62-camoes -->
### 2026-12-17 · alcobaca · done · Correct Rua Luís de Camões

Assigned Rua Luís de Camões to way/119965897 using the reported street and postal location. Unnamed roads show only their WP code.

- Files — src/world/Driver.ts, tests/unit/phase37.test.ts and project records
- Commands — npm.cmd test, npm.cmd run build, node output/labels62.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 214 tests and build passed. Chrome checked Camões and Vieira Natividade separately and the driving label.
- Next — Local only. Full street boundaries inferred from the mapped way.

<!-- task phase63-abbey -->
### 2026-12-17 · alcobaca · done · Monastery interior

Ten stylised 3D rooms, guided walks, 30 finds, PT/EN stories and separate stamps.

- Files — src/abbey, public/stories/abbey, App.tsx, CityWorld.ts, Walk.tsx, PlaceCard.tsx, Passport.tsx, passport.css, styles.css, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, node output/check63.cjs, node output/m63all.cjs, node output/g63.cjs, node output/en63.cjs, node output/move63.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 217 tests and build passed. Chrome checked progress, guide, re-entry and full EN kitchen.
- Next — Local only. Verify FPS and memory on devices.

<!-- task phase64-abbey-plan -->
### 2026-12-18 · alcobaca · done · Rebuild abbey from references

Remodelled ten interiors, mapped reciprocal passages and routed visits via the cloister.

- Files — src/abbey/{layout,architecture,masonry,paper,interior}.ts, Visit.tsx, visit.css, details.json, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/ABBEY_PLAN.svg, docs/START_HERE.md
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/r64.cjs, node output/path64.cjs, node output/m63all.cjs, node output/k64.cjs, node output/svg64.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 218 tests and build passed. Chrome checked rooms, walking, guide and 30 finds.
- Next — Local only. Approximate dimensions, virtual Cardinal access.

<!-- task phase65-abbey-card -->
### 2026-12-18 · alcobaca · done · Cardboard interiors

Shared exterior fibres, curved ribs, layered piers, window light, contact shadows and detailed furnishings.

- Files — src/abbey/{cardStock,mouldings,architecture,masonry,paper,interior}.ts, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, node output/r65.cjs, node output/details65.cjs, node output/touch65.cjs, node output/m63all.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 220 tests and build passed. Chrome checked ten rooms, 30 finds and emulated touch.
- Next — Local only. Measure on physical tablets.

<!-- task phase66-abbey-entry -->
### 2026-12-18 · alcobaca · done · Abbey entrances

78 m model nave, central pews only, solid dorm landing and animated arrivals.

- Files — src/abbey/{layout,interior,masonry,architecture,cardStock}.ts, tests/unit/abbey.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, node output/r66doors.cjs, node output/m66all.cjs, node output/side66.cjs, node output/path66.cjs
- Outcome — 223 tests and build passed. Chrome checked stairs, door transitions and 30 finds.
- Next — Local only. Verify on tablet.

<!-- task phase67-ui-concepts -->
### 2026-12-20 · alcobaca · done · Four UI concepts

Reference images only. Travel bar, fan, paper tabs and backpack. App unchanged.

- Files — Preview images in Codex generated_images. No source changes.
- Commands — image_gen x4 using output/kids1.jpg and output/m63exit.jpg
- Outcome — Reviewed tablet and phone mockups. 223 tests last passed in phase 66.
- Next — Await design choice before implementation.

<!-- task phase68-travel-bag -->
### 2026-12-20 · alcobaca · done · Traveller backpack UI

Animated fan, paper and wood controls, compact compass and contextual monastery menu.

- Files — public/travel-kit.png, src/app/App.tsx, src/components/{TravelBag,Views,CameraAxes,MapControls,FullscreenButton,Story,Drive,Passport,PlaceCard,Walk}.tsx, src/components/travelBag.css, src/abbey/Visit.tsx, src/styles.css, tests/unit/travelBag.test.ts, docs/{ABBEY_VISIT,START_HERE}.md
- Commands — npm.cmd test, npm.cmd run build, node output/u68.cjs, node output/vehicle68.cjs, node output/layout68.cjs, node output/tap68.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 227 tests and build passed. Chrome checked PT/EN, touch, reduced motion and vehicles.
- Next — Local preview. Physical device QA pending.

<!-- task phase69-brand-concepts -->
### 2026-12-20 · alcobaca · done · Brand previews

Four boards. Monastery plaque, luggage tag, tile and pop-up book.

- Files — Codex generated_images folder. No app changes.
- Commands — image_gen x4 plus luggage tag correction, using output/u68desktop.jpg
- Outcome — Reviewed tablet and phone concepts.
- Next — Implement selected pop-up book.

<!-- task phase70-book-logo -->
### 2026-12-20 · alcobaca · done · Pop-up book logo

City ribbon on desktop and tablet. Compact artwork on phones.

- Files — BookLogo.tsx, App.tsx, styles.css, travelBag.css, passport.css, public/pop-up-book*.webp, travelBag.test.ts
- Commands — image_gen, sharp, node output/logo70.cjs, npm.cmd test, npm.cmd run build, git diff --check
- Outcome — 228 tests and build passed. Chrome checked both cities and six screen sizes.
- Next — Local preview. Physical device QA pending.

<!-- task phase71-market-district -->
### 2026-12-20 · alcobaca · done · Camões, Brilhante and Gafa

Eight villas, split market frontage, Gafa and blue neighbour. Shared collision plan.

- Files — src/world/MarketDistrict.ts, MarketDetails.ts, StreetLots.ts, ChunkManager.ts, CityWorld.ts, HouseChunkBuilder.ts, Places.ts, Retail.ts, src/schemas/citySchema.ts, tests/unit/{marketDistrict,roads32,phase37}.test.ts. DGT Ortos2018, 2 m MDS/MDT, Mapillary frames 331380318336534, 495398781886683, 153791763423048, 812876886301890, 199326865369931, 221786689408676, 430342035036298, 308460057542607. Estimated villa near (38,582) from street views only. Market parcel divided into five volumes with eaves estimated at 6.15–23.6 m. Gafa estimate 24.6 m. Check overview slots after regeneration.
- Commands — python output/gis71.py, measure71.py, height71.py, sites71.py, info71.py, check71.py. npm.cmd test, npm.cmd run build, node output/qa71.cjs, git diff --check
- Outcome — 231 tests passed, build OK, five Chrome views.
- Next — Confirm any other missing houses with local photos.

<!-- task phase72-nave-concepts -->
### 2026-12-20 · alcobaca · done · Abbey nave concepts

Four concept images. Ivory paper, birch, kraft and pop-up.

- Files — output/mosteiro72/*.png and prompts.txt. No app changes.
- Commands — image_gen x4 with output/u68nave.jpg and public/pop-up-book.webp
- Outcome — Visually checked four views.
- Next — Await art direction choice.

<!-- task phase73-kraft-abbey -->
### 2026-12-20 · alcobaca · done · Abbey concept gallery

Selected kraft nave 03 and nine new room images. No app changes.

- Files — output/mosteiro73/galeria.html, prompts.txt, 01–10 PNG, output/WanderPop-Mosteiro-Kraft.zip. The images are visual interpretations, not a survey.
- Commands — image_gen x9 with output/mosteiro72/03-cartao-kraft.png, sharp decode, Compress-Archive, ZipFile inspection
- Outcome — Ten 1536 × 1024 PNGs and gallery packaged.
- Next — Use kraft as visual reference.

<!-- task phase74-kraft-rooms -->
### 2026-12-20 · alcobaca · done · Kraft rooms

Ten rooms in layered kraft and birch. Furniture unfolds on entry.

- Files — src/abbey/{reveal,furnishings,azulejo,architecture,cardStock,interior,layout,masonry,mouldings,paper}.ts, tests/unit/abbey.test.ts, docs/{ABBEY_VISIT,START_HERE}.md, output/Mosteiro-WanderPop.html
- Commands — npm.cmd test, npm.cmd run build, node output/flow74.cjs, node output/rooms74.cjs start 1 2 3 4 5 6 7 8 9, node output/gallery74.cjs, node output/gallery-test74.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 234 tests, build, 10 rooms, touch guide and gallery passed.
- Next — Check on physical tablet.

<!-- task phase75-church-map -->
### 2026-12-20 · alcobaca · done · Abbey map and church

One church, nine chapels, distinct tombs, St Bernard and map jumps.

- Files — src/abbey/{church,masonry,architecture,layout,interior,cardStock,furnishings,Visit,visit.css,Collection,details.json,stories.json}, tests/unit/abbey.test.ts, docs/{ABBEY_VISIT,START_HERE}.md
- Commands — npm.cmd test, npm.cmd run build, node output/flow75.cjs, node output/walk75.cjs, node output/end75.cjs, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 235 tests, build, 10 jumps, walking and guide passed.
- Next — Check tablet performance.

<!-- task phase76-map-hints -->
### 2026-12-20 · alcobaca · done · Map hints

Pinned full screen and added grouped, tappable arrows for city activities.

- Files — src/app/App.tsx, src/components/{FullscreenButton,Views,Story,Sports,Keepsake,Passport}.tsx, src/components/{mapTools,drive,travelBag}.css, src/styles.css, src/world/{ObjectHints,CityWorld}.ts, tests/unit/{surprises,travelBag}.test.ts, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check, node output/qa76.cjs, node output/sports76.cjs, node output/mobile76.cjs, node output/verify76.cjs, node output/motion76.cjs
- Outcome — 238 tests and build passed. Chrome desktop and emulated touch checked.
- Next — Check full screen on physical tablets.

<!-- task phase77-detail -->
### 2026-12-20 · alcobaca · done · Hints and clarity

No tree or folding house arrows. Gentle contrast and sharpening.

- Files — index.html, src/styles.css, src/world/ObjectHints.ts, src/components/mapTools.css, tests/unit/surprises.test.ts, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check, node output/compare77.cjs before, node output/compare77.cjs after, node output/tablet77.cjs, node output/final77.cjs
- Outcome — 239 tests, build, Chrome and touch emulation passed.
- Next — Check on physical tablets.

<!-- task phase78-colour -->
### 2026-12-20 · alcobaca · done · Colour and hints

No horn arrows. Cool shadows, warm highlights, soft vignette.

- Files — index.html, src/styles.css, src/world/ObjectHints.ts, src/components/mapTools.css, tests/unit/surprises.test.ts, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check, node output/compare78.cjs after, node output/final78.cjs
- Outcome — 239 tests, build and Chrome touch checks passed.
- Next — Check on physical tablets.

<!-- task phase79-focus -->
### 2026-12-20 · alcobaca · done · Depth of field

Dim macro blur with the same masks. Focus stays bright.

- Files — src/styles.css, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check, node output/focus79.cjs, System.Drawing brightness samples
- Outcome — 239 tests, build, Chrome and touch emulation passed.
- Next — Check on physical tablets.

<!-- task phase80-pedro-quarter -->
### 2026-12-20 · alcobaca · done · D. Pedro I block

Two wings, shops, passage, parking and trees by the school.

- Files — src/world/{PedroQuarter,MarketDistrict,MarketDetails,CityWorld,PublicRealm,SchoolGrounds,CameraGuard}.ts, tests/unit/{marketDistrict,phase37,roads32}.test.ts. DGT Ortos2018 EPSG:3763 and Mapillary 5617659791609885, 778945542677847, 534194427576891, 333270611547682, 1428226100863620, 1164919270637337, 867087347567535, 531093894723231, 1085000092025157. Estimated five floors, eaves 14.95–16.05 m. Manual layout (800,170) rotated 10 degrees, 4.5 m raised link above way/281953897. c_7_1 slot 1 and c_8_1. No source rebuild.
- Commands — python output/dgt80.py, python output/axes80.py, python output/frontage80.py, python output/w80.py, npm.cmd run typecheck, npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check, node output/qa80.cjs before, node output/check80.cjs final
- Outcome — 240 tests, build and six Chrome views passed.
- Next — Verify estimated heights on site.

<!-- task phase81-ic9 -->
### 2026-12-20 · alcobaca · done · EN 8 to IC9

Two slips and 790 m of access to the east edge, cars only.

- Files — tools/geo/{alcobaca_ic9,outer_streets,alcobaca_ground}.py, public/city-data/alcobaca/{extra_roads.json,ground34.bin}, src/schemas/citySchema.ts, src/world/{RoadNetwork,RoadDraper,Driver}.ts, tests/unit/roads32.test.ts. OSM city17 ways 849054031, 255788781, 849054030, 849054504, 849054505, 581290539. Run alcobaca_ic9 after outer_streets or use its integrated import before deck export and ground bake. Clip at x=1449. Widths estimated from lanes. Use only finishes 1,3,9 within 20m by 8m cell centre for a local ground patch. Retain prior ground34.json. 17 links, no walk graph change.
- Commands — python output/inspect81.py, python tools/geo/alcobaca_ic9.py, ROAD_EXPORT=1 vitest run tests/unit/roads32.test.ts (old inlays failed as expected), python tools/geo/alcobaca_ground.py, python output/local81.py, python output/compare81.py, node output/check81.cjs final, npm.cmd run typecheck, npm.cmd run build, npm.cmd test, git -c core.whitespace=cr-at-eol diff --check
- Outcome — 241 tests, build and four Chrome views passed.
- Next — IC9 junction beyond terrain.

<!-- task phase82-open-preview -->
### 2026-12-20 · alcobaca · done · Open local preview

Opened WanderPop in the Codex browser.

- Files — No application files changed.
- Commands — cua.createBrowserTab for http://127.0.0.1:5187/?view=15 and tab.markDeliverable
- Outcome — Verified title and interactive map controls.
- Next — IC9 junction beyond terrain.

<!-- task phase83-production -->
### 2026-12-20 · all · done · GitHub and Vercel release

Published d6320ca with the abbey visit, menus and IC9 access.

- Files — GitHub main at d6320ca12bab4a2c0819e8d50bb0e6360bee04c1 and four local project records.
- Commands — npm.cmd run typecheck, npm.cmd test, npm.cmd run build, git push origin main, node output/verify-vercel56.mjs https://wanderpop-lemon.vercel.app/, node output/verify-release83.mjs
- Outcome — 241 tests and 780 production HTTP checks passed.
- Next — IC9 junction beyond terrain.

<!-- task alcobaca-front-mesh -->
### 2026-12-26 · alcobaca · partial · West front from photos

Rebuilt the west front mesh and generated its JSON before interruption.

- Files — assets/blender/west_front.py, src/world/abbey.json
- Commands — python assets/blender/west_front.py
- Outcome — 5719 faces exported, integration pending.
- Next — Align palette and steps, remove old figures, test.

<!-- task alcobaca-west-front -->
### 2026-12-26 · alcobaca · done · West front and square

Integrated photo-based stonework, belfries, rose, portal, wings, stair and walking bounds. Reframed view 39.

- Files — assets/blender/west_front.py, src/world/{abbey.json,PaperFootprint,AbbeyEntrance,PublicRealm,CardModel,Frontage,HouseChunkBuilder}, src/app/App.tsx, src/components/Views.tsx, tests/unit/westFront.test.ts, docs/ABBEY_VISIT.md, docs/START_HERE.md
- Commands — python assets/blender/west_front.py | blender -b --factory-startup --python-exit-code 1 -P assets/blender/west_front.py | node output/checkWest.cjs | npm.cmd test | npm.cmd run build
- Outcome — 244 tests passed. Build passed with chunk size warning. Matching exports. Chrome 1280x850 and 390x844 verified.
- Next — Keep photographed proportions distinct from surveyed dimensions.

<!-- task phase84-tablet-release -->
### 2026-12-26 · all · done · Tablet performance and release

Published 8bd9fcc with open backpack, responsive controls, lighter touch rendering and Alcobaça west front.

- Files — src/app, src/components, src/world, src/styles.css, public/travel-kit.webp, tests/unit, docs, assets/blender/west_front.py
- Commands — npm.cmd test | npm.cmd run build | git push origin main | node output/verify84.mjs https://wanderpop-lemon.vercel.app/ | node output/citytablet84.cjs https://wanderpop-lemon.vercel.app/
- Outcome — 245 tests, build, 777 production HTTP checks and four Chrome touch layouts passed.
- Next — Measure on physical tablet if available.

<!-- task phase85-north-square -->
### 2026-12-26 · alcobaca · done · North façade and backpack

Added north wing masonry and view 42. Touch shortcuts dock by orientation.

- Files — AbbeyNorth.ts, Frontage.ts, PaperFootprint.ts, HouseChunkBuilder.ts, App.tsx, Views.tsx, travelBag.css, frontages.test.ts, ABBEY_VISIT.md
- Commands — npm.cmd test, npm.cmd run build, node output/northdock85.cjs
- Outcome — 246 tests and build passed. Six emulated layouts checked.
- Next — Physical device QA.

<!-- task phase86-north-reference -->
### 2026-12-26 · alcobaca · done · North square

Modelled portal, fountain, oculus and stepped terrace from three photos.

- Files — AbbeyNorth.ts, HouseChunkBuilder.ts, PublicRealm.ts, Views.tsx, frontages.test.ts, realm.test.ts, ABBEY_VISIT.md
- Commands — npm.cmd test, npm.cmd run build, node output/north86d.cjs alcobaca86
- Outcome — 246 tests and build passed. Checked view 42 in Chrome.
- Next — Check on tablet.

<!-- task phase87-release -->
### 2026-12-26 · alcobaca · done · Production release

Published 068f87e to GitHub main and Vercel.

- Files — Phase 85 and 86 changes
- Commands — git push origin main, node -e production fetch and Buffer.equals
- Outcome — View 42 HTTP 200. JS and CSS identical to dist.
- Next — Physical tablet QA.

<!-- task phase88-mobile -->
### 2027-01-01 · alcobaca · done · Mobile rendering

Cull traffic and surface tiles on touch. Reuse stationary chunk scans.

- Files — CityWorld, StreetLife, TerrainMesh, terrainTiles, ChunkManager, phase22 and chunkState tests, START_HERE
- Commands — npm.cmd test, npm.cmd run build, node output/mobile88.cjs before, node output/mobile88.cjs final
- Outcome — 247 tests and build passed. Chrome touch emulation, same view, 35% fewer triangles.
- Next — Verify FPS on physical devices.

<!-- task phase89-release -->
### 2027-01-01 · all · done · Mobile release

Published ca5ebc0 to main and Vercel.

- Files — Phase 88 code, tests and project records
- Commands — git push origin main, node output/live89.mjs
- Outcome — HTTP 200. JS, CSS and both manifests match dist.
- Next — Physical device QA.

<!-- task phase90-mobile -->
### 2027-01-01 · all · done · Mobile performance

Cull faces and trees. Optimize traffic.

- Files — src/world/{DrawRuns,BalloonFlight,ChunkManager,CityWorld,Groves,ObjectHints,PaperFootprint,PaperSky,StreetLife,Traffic}.ts, tests/unit/mobileRendering.test.ts, docs/START_HERE.md
- Commands — npm.cmd test, npm.cmd run build, node output/compareProd90.cjs, python output/compareImages90.py, node output/motion90.cjs
- Outcome — 251 tests and build OK. Chrome 3x CPU, phone 29 to 38 FPS, tablet 22 to 29.
- Next — Local only. Device QA.

<!-- task phase91-release -->
### 2027-01-01 · all · done · Mobile release

Published 1aace77 to main and Vercel.

- Files — Phase 90 code, tests and project records
- Commands — git push origin main, node output/live91.mjs
- Outcome — HTTP 200. JS, CSS and both manifests match dist.
- Next — Physical device QA.

<!-- task phase92-startup -->
### 2027-01-01 · all · done · Faster startup

Inline loader. Start map before 3D. Skip debug data.

- Files — index.html, main, mount, startup, App, Flight, BalloonFlight, Campuses, campusKeys, cityZoom, ChunkManager, CityWorld, Places, startup tests and START_HERE
- Commands — npm.cmd test, npm.cmd run build, node output/boot92.cjs old and new, node output/fast92.cjs old and new, node output/bootCheck92.cjs
- Outcome — 254 tests and build OK. Simulated slow map 5.4s to 2.4s. Retry OK.
- Next — Local only. Device QA.

<!-- task phase93-release -->
### 2027-01-01 · all · done · Startup release

Published b603cc9 to main and Vercel.

- Files — Phase 92 startup code, tests and docs
- Commands — git push origin main, node output/live93.mjs
- Outcome — HTTP 200. Loader and 14 JS/CSS files verified.
- Next — Physical device QA.

<!-- task phase94-streets -->
### 2027-01-01 · alcobaca · done · Street review

Views 43–45. Castelo, Afonso Lopes Vieira and Carolino streets and facades from Oct 2019 panoramas.

- Files — docs/ALCOBACA_STREETS.md, src/world/{AlcobacaRows,AlcobacaStreets,RowDetails,MarketDistrict,MarketDetails,ObservedFronts,PublicRealm,StreetLots,RoadNetwork,CityWorld}.ts, src/components/Views.tsx, tests/unit/{marketDistrict,roads32,phase37}.test.ts
- Commands — python output/list94.py, python output/vol94.py, python output/dist94.py, node output/check94.cjs before94, node output/final94.cjs final94, node output/carolino94.cjs final94, npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check -- src tests
- Outcome — 256 tests and build OK. Touch layouts checked locally.
- Next — Check on devices. Review Miguel Bombarda.

<!-- task phase95-hillside -->
### 2027-01-01 · alcobaca · done · Hillside streets

Views 46–48. Miguel Bombarda, Cândido dos Reis and Maria e Oliveira. Fronts, walls, walks and markings.

- Files — docs/ALCOBACA_STREETS.md, src/world/{AlcobacaRows,AlcobacaStreets,PublicRealm,RowDetails}.ts, src/components/Views.tsx, tests/unit/{marketDistrict,roads32}.test.ts
- Commands — python output/list95.py, python output/info95.py, python output/dist95.py, node output/views95.cjs streets95, node output/preview95.cjs final95, node output/paint95.cjs paint95, npm.cmd test, npm.cmd run build, git -c core.whitespace=cr-at-eol diff --check -- src tests
- Outcome — 257 tests and build OK. Touch views checked locally.
- Next — Check against recent street photos.

<!-- task phase96-release -->
### 2027-01-01 · alcobaca · done · Street release

Published b9b0fdd to main and Vercel. Views 43–48.

- Files — Phase 94 and 95 streets, buildings, views, tests and docs
- Commands — npm.cmd test, npm.cmd run build, git push origin main, node output/live96.mjs, node output/mobile96.cjs
- Outcome — 257 tests and build OK. 14 live assets matched. Checked both touch layouts.
- Next — Physical device QA.

<!-- task phase97-terminal -->
### 2027-01-01 · alcobaca · done · Combatentes

Added four buildings in front of the terminal and view 49. Local only.

- Files — AlcobacaRows, RowDetails, MarketDistrict, Views, marketDistrict and phase37 tests, ALCOBACA_STREETS, START_HERE
- Commands — python output/height97.py, npm.cmd test, npm.cmd run build, node output/views97.cjs final97
- Outcome — 258 tests and build OK. Checked 390 and 960 px.
- Next — Live remains b9b0fdd.

<!-- task phase98-release -->
### 2027-01-01 · alcobaca · done · Combatentes release

Published e5090e1 to main and Vercel. View 49.

- Files — Production release of phase 97
- Commands — git push origin main, node output/live98.mjs, node output/mobile98.cjs
- Outcome — 14 live assets matched. Four buildings visible at 390 and 960 px.
- Next — Physical device QA.

<!-- task phase99-cemetery -->
### 2027-01-01 · alcobaca · done · Cemetery and controls

View 50, pinned bag, centred entry, map tools, touch compass, crossing and turning fixes.

- Files — Cemetery, PublicRealm, AlcobacaRows, RowDetails, Driver, Traffic, CameraCoordinator, App, TravelBag, Views, MapControls, FullscreenButton, CameraAxes, CSS, tests, street review
- Commands — npm.cmd test, npm.cmd run build, node output/touch99.cjs, git diff --check
- Outcome — 262 tests, build and touch emulation OK.
- Next — Physical device QA. Live e5090e1.

<!-- task phase100-release -->
### 2027-01-01 · alcobaca · done · Cemetery release

Published 2e9d1e8 to main and Vercel. View 50, touch and driving.

- Files — Production release of phase 99
- Commands — git push origin main, npm.cmd run build, node output/live100.mjs, node output/touch100.cjs
- Outcome — 14 assets matched. Touch, view 50 and throttle OK at 390 and 960 px.
- Next — Physical device QA.

<!-- task phase101-panorama -->
### 2027-01-02 · alcobaca · done · Panorama

West garden and entrance, east parking by Continente. Views 51–52.

- Files — Panorama.ts, CityWorld, PublicRealm, GroundInlays, LevelGround, Places, Venues, Views, roads32 tests, street review
- Commands — npm.cmd test, npm.cmd run build, node output/views101.cjs final101
- Outcome — 263 tests and build OK. Checked 390 and 960 px.
- Next — Local only. Live 2e9d1e8.
