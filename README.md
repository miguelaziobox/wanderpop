# WanderPop — Alcobaça

> *Wander through a city that opens up around you. Real geography becomes a handcrafted paper-and-wood miniature world, with buildings unfolding as you explore.*

## Quick Start

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`.
- Append `?debug=true` to enable the developer Performance HUD, walkable pedestrian graph overlay, and Alt+Click per-building override editor (exportable by stable OSM ID).
- Append `?lang=en` for English (Portuguese `pt-PT` is default).
- Append `?city=obidos` (or use **Sobre & Créditos → Cidade**) to load the second real-OSM city dataset without touching engine code.

## GitHub e Vercel

Usa Node.js 24 e instala as dependências com `npm ci`. Os dados das duas cidades, os modelos e as histórias em `public/` acompanham o código. A compilação usa estes recursos sem precisar de executar o pipeline geográfico, o Houdini ou o Blender. O mapa regional usa o OpenFreeMap e precisa de acesso à Internet.

Para a primeira publicação num repositório vazio, executa estes comandos na raiz do projeto. Confirma a lista apresentada por `git status --short` antes de fazer o commit. Se já existir histórico remoto, usa um clone e integra as alterações nesse histórico.

```bash
git init -b main
git remote add origin https://github.com/miguelaziobox/wanderpop.git
git add --all
git status --short
git commit -m "Prepare WanderPop for deployment"
git push -u origin main
```

Quando quiseres publicar o site, importa [miguelaziobox/wanderpop](https://github.com/miguelaziobox/wanderpop) no Vercel e usa a raiz do repositório como diretório do projeto. O ficheiro [vercel.json](vercel.json) define Vite, `npm ci`, `npm run build` e a saída `dist`. A configuração padrão dispensa variáveis de ambiente. As opções em [.env.example](.env.example) são públicas quando incorporadas na compilação pelo Vite. [Documentação do Vite no Vercel](https://vercel.com/docs/frameworks/frontend/vite)

Antes de promover o deploy de pré-visualização, abre a página inicial e verifica também `/?city=obidos&lang=en`. Confirma a entrada em Alcobaça, os modos A pé e Conduzir e a reprodução das histórias.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run strict TypeScript type checks |
| `npm run build` | Production build to `dist/` |
| `npm test` | Run Vitest unit & real-dataset QA suite |
| `npm run geo:extract` | Re-run Python OSM Overpass extractor for Alcobaça |
| `npm run geo:extract:obidos` | Re-run Python OSM Overpass extractor for Óbidos |

## Architecture Overview

- **Single WebGL Context:** MapLibre GL JS hosts a Three.js `CustomLayerInterface` (`src/world/CityWorld.ts`) so the Oeste regional paper map transitions smoothly into the 3D oblique miniature city with **zero hard cut** and 1:1 Mercator-to-meter alignment (`src/geo/projections.ts`).
- **Real Geospatial Data (ODbL):** `public/city-data/alcobaca/` covers the whole urban area: 2,190 building footprints (690 OSM incl. multipolygon courtyards + 1,285 non-overlapping Overture gap-fill + 215 measured from DGT LiDAR where both lack a footprint, with the DGT 2018 orthophoto masking vegetation; `tools/geo/extract_lidar_buildings.py`) grounded and height-measured from DGT LiDAR, rendered by default as Houdini-built houses fitted onto near-rectangular footprints (terraces split into units, coloured per street from open Mapillary photos) with exact extruded blocks for everything else (`?buildings=simple` for blocks only, `?buildings=styled` for the procedural paper look), plus 5,325 walkable pedestrian nodes (zero motorways) and 4 landmark info anchors on their real footprints (`Mosteiro de Alcobaça`, `Câmara Municipal de Alcobaça`, `Capela de Nossa Senhora do Desterro`, `Igreja da Nossa Senhora da Misericórdia`), plus the real `Concelho de Alcobaça` boundary overlay.
- **Persistent Event-Driven Unfolding:** `FoldScheduler` + `UnfoldStateStore` reveal upcoming buildings (hinged paper walls, descending cut-wood roofs, crossed-blade trees) in a forward cone ahead of the walking traveler while keeping visited streets assembled even after faraway chunks unload and reload.
- **Hero Monument & Click-Only Info:** `MosteiroModel.ts` builds a staged multi-part procedural Mosteiro de Alcobaça (`BASE → WINGS → WALLS → FACADE → TOWERS → ROOFS → DETAILS`). Its discreet marker appears on approach and opens the compact PT-PT/EN panel **only on click/tap/keyboard activation** without obstructing the facade.

## Adding Another City

Run `node tools/project-context.mjs city` for the stages, commands and acceptance checks. The [registration example](docs/adding-a-city.md) shows where to add the new city's configuration.

For AI sessions, start with [the WanderPop City skill](.agents/skills/wanderpop-city/SKILL.md) and [the compact context](docs/START_HERE.md). Search past decisions with `node tools/project-context.mjs find "road grading"` or a phase number. Full history is available in the [project cache](docs/PROJECT_CACHE.md).

## Data Attribution & Licensing

- Map & building geometry: **© OpenStreetMap contributors** (ODbL) — https://www.openstreetmap.org/copyright
- Vector tiles (configurable via `VITE_VECTOR_TILE_URL`): **OpenFreeMap** (OpenMapTiles schema)
- DGT LiDAR/DTM integration hook (EPSG:3763, CC BY 4.0): `tools/geo/import_terrain.py`
- House colours per street: **Mapillary contributors** (CC BY-SA 4.0) street-level photos, reduced to colours only (`tools/geo/mapillary_fetch.py`, `mapillary_styles.py`; needs a read token in the gitignored `tools/geo/.mapillary_token`; photos are not redistributed). Google Maps/Earth/Street View are never used.
- Heritage reference: Direção-Geral do Património Cultural (Mosteiro de Alcobaça, record `70185`)
