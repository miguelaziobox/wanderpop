# WanderPop | compact context

Start with this and the wanderpop-city skill. Read only the matching row's files. For city creation read the workflow in CITY_PLAYBOOK.md. For earlier tasks search that guide by phase, city or keyword. PROJECT_CACHE.md and PROJECT_COMPLETE_SPECIFICATION.md are detailed archives.

## Active baseline

- Windows PowerShell, npm.cmd, Vite 6 + React 19 + TypeScript + Zustand. MapLibre and Three.js share WebGL. Portuguese and English. Local preview defaults to port 4187 when explicitly started.
- Alcobaça is the reference city. Óbidos is bundled with less coverage. Phase 40 has 2,244 source buildings (two bridge returns excluded), 43 places, 13 local stories, 41 views, 85 traffic circuits, a ten-stamp WanderPop Passport and interactive time and clouds. Toolbar includes A pé / Walk and Conduzir / Drive.
- Release QA passed 180 tests across 32 files with Node 24. Vite builds to dist. See README.md and vercel.json for publishing.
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
| Driving | src/components/Drive.tsx, drive.css, Garage.tsx, Driver.ts, CameraGuard.ts, CityWorld.ts, streetObstacles.ts, tests/unit/driver.test.ts and roads32.test.ts |
| Viajante | src/character/{Explorer.ts, Traveler.ts, explorer.svg}, src/materials/MaterialPalette.ts, tests/unit/explorer.test.ts |
| People, vehicles, routing | StreetLife.ts, WalkSpace.ts, Traffic.ts, src/character/RouteFollower.ts |
| Parks and sports | Parks.ts, Castle.ts, tools/geo/alcobaca_parks.py, src/components/Sports.tsx, match.ts, matchArt.ts, tests/unit/phase37.test.ts |
| Touch and rendering | src/app/display.ts, src/components/padInputs.ts, src/styles.css, tests/unit/phase38.test.ts |
| Regression | tests/unit, search feature name or phase number |

Bare filenames are under src/world. Quick checks are npm.cmd run typecheck, npm.cmd test and npm.cmd run build. Close out with the skill before finishing.

## Latest checkpoint
<!-- task phase41-publish-prep -->
2026-12-15 · all · done · Prepare GitHub and Vercel release

Configured Vercel and Node 24, documented the first Git push, and excluded local files, backups and the unused HDRI.

**Checks** Remote returned no refs. Clean copy built and passed 180 tests and 551 HTTP checks. Vite still warns about large JS bundles.

**Next** Push to GitHub and import into Vercel when publication is requested.
