# WanderPop | compact context

Read this and wanderpop-city first. Open only relevant files. Run `node tools/project-context.mjs city` for the new-city workflow or `node tools/project-context.mjs find "phase 40"` for short archive results with file and line numbers.

## Active baseline

- Windows PowerShell, npm.cmd, Vite 6 + React 19 + TypeScript + Zustand. MapLibre and Three.js share WebGL. Portuguese and English. Local preview defaults to port 4187 when explicitly started.
- Alcobaça is the reference city. Óbidos is bundled with less coverage. 2,244 source buildings, 2,252 overview volumes, 43 places, 13 local stories, 41 views, 85 traffic circuits, ten city stamps and ten abbey stamps. Backpack → A pé, Conduzir, Voar, Vistas, Passaporte or Mais. Compass → axes and zoom.
- Vercel production tracks GitHub main at wanderpop-lemon.vercel.app. Node 24 builds to dist. 241 local tests. Release 0d2f8cb passed 656 production HTTP checks.
- Local metres east/north/up, GeoJSON longitude then latitude. Keep per-city coordinates and identifiers isolated. Pipeline rebuilds replace chunks. Check paths and protect hand edits before generating.

## Find the relevant code

| Task | Start with |
|---|---|
| City registration and loading | tools/geo/run_pipeline.py, src/app/config.ts, src/schemas/citySchema.ts |
| Camera, controls, translations | src/app/App.tsx, src/components/{BookLogo,TravelBag,Views,MapControls,CameraAxes}.tsx, travelBag.css, cameraAxes.css, public/travel-kit.png, public/pop-up-book*.webp, src/locales |
| Story | src/components/Story.tsx, storyChapters.ts, foundingChapters.ts, PaperStage.tsx, FoundingScene.tsx, StoryNave.ts. Both letters still award stamps. |
| Interior | src/abbey/{Visit.tsx,interior,layout,church,cardStock,mouldings,furnishings,reveal}, docs/ABBEY_VISIT.md, docs/ABBEY_PLAN.svg, tests/unit/abbey.test.ts. |
| Passport | src/components/Passport.tsx, passportData.ts, Keepsake.tsx, passport.css, App.tsx, tests/unit/passport.test.ts. Local v2. Visits, apple, story, night, bells, PNG postcard and ten named streets. |
| Places | Places.ts, Venues.ts, Culture.ts, Retail.ts, src/components/PlaceCard.tsx, Views.tsx, LocalScene.tsx, StoryDetails.tsx, CultureScene.tsx, localStories.json, tests/unit/places.test.ts. Vistas → Locais. |
| Map hints | ObjectHints.ts, Surprises.ts, CityWorld.ts, mapTools.css. Top right hints and full screen. Cars, trees and folding houses respond without arrows. |
| Streaming and lighting | src/world/CityWorld.ts, ChunkManager.ts, PaperSky.ts |
| Buildings and folding | HouseChunkBuilder.ts, MarketDistrict.ts, MarketDetails.ts, PedroQuarter.ts, Frontage.ts, ObservedFronts.ts, PaperFootprint.ts, houseMaterial.ts |
| Terrain, monastery and roads | TerrainMesh.ts, LevelGround.ts, GroundInlays.ts, tools/geo/alcobaca_{ground,ic9}.py, AbbeyEntrance.ts, RoadNetwork.ts, RoadGrade.ts, RoadDraper.ts, PavingHeight.ts, StreetLots.ts, src/materials/MaterialPalette.ts |
| Free walk | FootTour.ts, CityWorld.ts, WalkSpace.ts, src/components/{Walk.tsx, walk.css}, tests/unit/footTour.test.ts |
| Driving | src/components/Drive.tsx, drive.css, driveGestures.ts, Garage.tsx, Driver.ts, CameraGuard.ts, CityWorld.ts, streetObstacles.ts, tests/unit/{driver,flow45,headOn,roads32}.test.ts |
| 3D balloon | BalloonFlight.ts, Balloon.ts, CityWorld.ts, src/components/{Flight.tsx,flight.css}, tests/unit/balloon.test.ts |
| Viajante | src/character/{Explorer.ts, Traveler.ts, explorer.svg}, src/materials/MaterialPalette.ts, tests/unit/explorer.test.ts |
| People, vehicles, routing | StreetLife.ts, WalkSpace.ts, Traffic.ts, src/character/RouteFollower.ts |
| Parks and sports | Parks.ts, Castle.ts, tools/geo/alcobaca_parks.py, src/components/Sports.tsx, match.ts, matchArt.ts, tests/unit/phase37.test.ts |
| Touch and rendering | src/app/display.ts, src/components/{FullscreenButton.tsx,padInputs.ts}, src/styles.css (vignette, macro blur and dimming), index.html (wp-detail colour and sharpness), tests/unit/phase38.test.ts |
| Regression | tests/unit, search feature name or phase number |

Bare filenames are under src/world. Quick checks are npm.cmd run typecheck, npm.cmd test and npm.cmd run build. Close out with the skill before finishing.

## Latest checkpoint
<!-- task phase82-open-preview -->
2026-12-20 · alcobaca · done · Open local preview

Opened WanderPop in the Codex browser.

**Checks** Verified title and interactive map controls.

**Next** IC9 junction beyond terrain.
