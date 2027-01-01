# WanderPop | compact context

Read wanderpop-city. Use `node tools/project-context.mjs city` or `node tools/project-context.mjs find "phase 40"`.

## Active baseline

- Windows PowerShell, npm.cmd, Vite 6 + React 19 + TypeScript + Zustand. MapLibre and Three.js share WebGL. Portuguese and English. Preview port 4187.
- Alcobaça is the reference city. Óbidos is bundled with less coverage. 2,244 source buildings, 2,252 overview volumes, 43 places, 13 local stories, 42 views, 85 traffic circuits, ten city stamps and ten abbey stamps. Backpack open (bottom portrait, right landscape) → A pé, Conduzir, Voar, Vistas, Passaporte or Mais. Compass → axes and zoom.
- Vercel production tracks GitHub main at wanderpop-lemon.vercel.app. Node 24 builds to dist. 254 tests.
- Local metres east/north/up, GeoJSON longitude then latitude. Keep per-city coordinates and identifiers isolated. Pipeline rebuilds replace chunks. Check paths and protect hand edits before generating.

## Find the relevant code

| Task | Start with |
|---|---|
| City and startup | index.html, src/main.tsx, src/mount.tsx, src/app/{startup,config}.ts, src/schemas/citySchema.ts, tools/geo/run_pipeline.py |
| Camera, controls, translations | src/app/App.tsx, src/components/{BookLogo,TravelBag,Views,MapControls,CameraAxes}.tsx, travelBag.css, cameraAxes.css, public/travel-kit.webp, public/pop-up-book*.webp, src/locales |
| Story | src/components/Story.tsx, storyChapters.ts, foundingChapters.ts, PaperStage.tsx, FoundingScene.tsx, StoryNave.ts. Both letters still award stamps. |
| Interior | src/abbey/{Visit.tsx,interior,layout,church,cardStock,mouldings,furnishings,reveal}, docs/ABBEY_VISIT.md, docs/ABBEY_PLAN.svg, tests/unit/abbey.test.ts. |
| Passport | src/components/Passport.tsx, passportData.ts, Keepsake.tsx, passport.css, App.tsx, tests/unit/passport.test.ts. Local v2. Visits, apple, story, night, bells, PNG postcard and ten named streets. |
| Places | Places.ts, Venues.ts, Culture.ts, Retail.ts, src/components/PlaceCard.tsx, Views.tsx, LocalScene.tsx, StoryDetails.tsx, CultureScene.tsx, localStories.json, tests/unit/places.test.ts. Vistas → Locais. |
| Map hints | ObjectHints.ts, Surprises.ts, CityWorld.ts, mapTools.css. Top right hints and full screen. Cars, trees and folding houses respond without arrows. |
| Streaming and lighting | src/world/CityWorld.ts, ChunkManager.ts, PaperSky.ts |
| Buildings and folding | HouseChunkBuilder.ts, MarketDistrict.ts, MarketDetails.ts, PedroQuarter.ts, Frontage.ts, ObservedFronts.ts, PaperFootprint.ts, houseMaterial.ts |
| Terrain, monastery and roads | TerrainMesh.ts, LevelGround.ts, GroundInlays.ts, tools/geo/alcobaca_{ground,ic9}.py, AbbeyNorth.ts and PublicRealm.ts (north front and steps, view 42), AbbeyEntrance.ts, assets/blender/west_front.py → abbey.json (view 39), RoadNetwork.ts, RoadGrade.ts, RoadDraper.ts, PavingHeight.ts, StreetLots.ts, src/materials/MaterialPalette.ts |
| Free walk | FootTour.ts, CityWorld.ts, WalkSpace.ts, src/components/{Walk.tsx, walk.css}, tests/unit/footTour.test.ts |
| Driving | src/components/Drive.tsx, drive.css, driveGestures.ts, Garage.tsx, Driver.ts, CameraGuard.ts, CityWorld.ts, streetObstacles.ts, tests/unit/{driver,flow45,headOn,roads32}.test.ts |
| 3D balloon | BalloonFlight.ts, Balloon.ts, CityWorld.ts, src/components/{Flight.tsx,flight.css}, tests/unit/balloon.test.ts |
| Viajante | src/character/{Explorer.ts, Traveler.ts, explorer.svg}, src/materials/MaterialPalette.ts, tests/unit/explorer.test.ts |
| People, vehicles, routing | StreetLife.ts, WalkSpace.ts, Traffic.ts, src/character/RouteFollower.ts |
| Parks and sports | Parks.ts, Castle.ts, tools/geo/alcobaca_parks.py, src/components/Sports.tsx, match.ts, matchArt.ts, tests/unit/phase37.test.ts |
| Touch and rendering | src/app/display.ts, src/components/{FullscreenButton.tsx,padInputs.ts}, src/styles.css, CityWorld.ts, ChunkManager.ts, DrawRuns.ts. Touch loads detail at zoom 12, streams four chunks and culls static faces. Preserve fullIndices for balloon clearance. |
| Regression | tests/unit, search feature name or phase number |

Bare names under src/world. Run npm.cmd test and npm.cmd run build. Close out with the skill.

## Latest checkpoint
<!-- task phase92-startup -->
2027-01-01 · all · done · Faster startup

Inline loader. Start map before 3D. Skip debug data.

**Checks** 254 tests and build OK. Simulated slow map 5.4s to 2.4s. Retry OK.

**Next** Local only. Device QA.
