# WanderPop | compact context

Read this and the wanderpop-city skill first. Open only the files for the task. Run `node tools/project-context.mjs city` for the new-city workflow or `node tools/project-context.mjs find "phase 40"` for short archive results with file and line numbers.

## Active baseline

- Windows PowerShell, npm.cmd, Vite 6 + React 19 + TypeScript + Zustand. MapLibre and Three.js share WebGL. Portuguese and English. Local preview defaults to port 4187 when explicitly started.
- Alcobaça is the reference city. Óbidos is bundled with less coverage. Phase 40 has 2,244 source buildings (two bridge returns excluded), 43 places, 13 local stories, 41 views, 85 traffic circuits, a ten-stamp WanderPop Passport and interactive time and clouds. Toolbar includes A pé / Walk, Conduzir / Drive and Voar / Fly.
- Vercel production tracks GitHub main at wanderpop-lemon.vercel.app. Node 24 builds to dist. 208 local tests. Release 18be75d passed 654 production HTTP checks.
- Local metres east/north/up, GeoJSON longitude then latitude. Keep per-city coordinates and identifiers isolated. Pipeline rebuilds replace chunks. Check paths and protect hand edits before generating.

## Find the relevant code

| Task | Start with |
|---|---|
| City registration and loading | tools/geo/run_pipeline.py, src/app/config.ts, src/schemas/citySchema.ts |
| Camera, controls, translations | src/app/App.tsx, src/components/Views.tsx, src/locales |
| Story | src/components/Story.tsx, storyChapters.ts, foundingChapters.ts, PaperStage.tsx, FoundingScene.tsx, story.css, BookLeaves.ts, StoryNave.ts, houseMaterial.ts. Monastery offers Pedro and Inês or Founding Charter. Garden heart opens the love letter. Both monastery stories have stamps. |
| Passport | src/components/Passport.tsx, passportData.ts, Keepsake.tsx, passport.css, App.tsx, tests/unit/passport.test.ts. Local v2. Visits, apple, story, night, bells, PNG postcard and ten named streets. |
| Places | Places.ts, Venues.ts, Culture.ts, Retail.ts, src/components/PlaceCard.tsx, Views.tsx, LocalScene.tsx, StoryDetails.tsx, CultureScene.tsx, localStories.json, tests/unit/places.test.ts. Vistas → Locais. |
| Object hints | ObjectHints.ts, Surprises.ts, CityWorld.ts, Views.tsx. Hover anywhere on an interactive asset for a white captioned ring. Tap for animation and sound. Speaker toggles mute. |
| Streaming and lighting | src/world/CityWorld.ts, ChunkManager.ts, PaperSky.ts |
| Buildings and folding | HouseChunkBuilder.ts, Frontage.ts, ObservedFronts.ts, PaperFootprint.ts, houseMaterial.ts |
| Terrain, monastery and roads | TerrainMesh.ts, LevelGround.ts, GroundInlays.ts, tools/geo/alcobaca_ground.py, AbbeyEntrance.ts, RoadNetwork.ts, RoadGrade.ts, RoadDraper.ts, PavingHeight.ts, StreetLots.ts, src/materials/MaterialPalette.ts |
| Free walk | FootTour.ts, CityWorld.ts, WalkSpace.ts, src/components/{Walk.tsx, walk.css}, tests/unit/footTour.test.ts |
| Driving | src/components/Drive.tsx, drive.css, driveGestures.ts, Garage.tsx, Driver.ts, CameraGuard.ts, CityWorld.ts, streetObstacles.ts, tests/unit/{driver,flow45,headOn,roads32}.test.ts |
| 3D balloon | BalloonFlight.ts, Balloon.ts, CityWorld.ts, src/components/{Flight.tsx,flight.css}, tests/unit/balloon.test.ts |
| Viajante | src/character/{Explorer.ts, Traveler.ts, explorer.svg}, src/materials/MaterialPalette.ts, tests/unit/explorer.test.ts |
| People, vehicles, routing | StreetLife.ts, WalkSpace.ts, Traffic.ts, src/character/RouteFollower.ts |
| Parks and sports | Parks.ts, Castle.ts, tools/geo/alcobaca_parks.py, src/components/Sports.tsx, match.ts, matchArt.ts, tests/unit/phase37.test.ts |
| Touch and rendering | src/app/display.ts, src/components/{FullscreenButton.tsx,padInputs.ts}, src/styles.css, tests/unit/phase38.test.ts |
| Regression | tests/unit, search feature name or phase number |

Bare filenames are under src/world. Quick checks are npm.cmd run typecheck, npm.cmd test and npm.cmd run build. Close out with the skill before finishing.

## Latest checkpoint
<!-- task phase55-terrain-flight -->
2026-12-16 · alcobaca · done · Fly to every terrain edge

Removed footprint limits. Full terrain bounds, 120 m lift above automatic clearance, 12 m/s vertical control and a longer camera range for steep views.

**Checks** 208 tests and build passed with a size warning. Chrome verified tilt and zoom at 148 m above the square.

**Next** Local only. Physical phone QA pending.
