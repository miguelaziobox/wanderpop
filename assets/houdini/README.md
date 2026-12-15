# WanderPop — Houdini procedural house kit

Built **inside Houdini 22.0.368 through the Houdini MCP bridge** (`houdinimcp-bridge`, `execute` tool).
Lightweight on purpose: **no per-house textures**. Colour is a vertex tint; all wear, relief and gloss variation comes from **three shared 512² maps**.

| File | What |
|---|---|
| `wanderpop_house.hda` | SOP asset `wanderpop::house` — parameters: archetype + preset button, lot width/depth, floors, floor height, plinth, corner chamfer, rowhouse, roof type/axis/pitch, chimney, bays, door bay/style, balconies, shutters, side windows, shopfront+awning, baroque pediment, wall/roof hex, LOD 0-2, seed |
| `wanderpop_houses.hip` | `/obj/wp_gallery` (all archetypes cooked from the HDA) + `/mat/wp_*` principled shaders (one per material class) |
| `wp_house_generator.py` | the generator (embedded in the HDA's PythonModule) — pure Python, deterministic per seed |
| `wp_make_wear_mask.py` → `textures/wp_wear_mask_512.png` | procedural tileable RGBA wear mask (R dirt, G scratches/chips, B plaster grain, A roof-tile cadence) |
| `wp_make_relief_map.py` → `textures/wp_relief_512.png` | third shared map, bump/height data: R stucco (stepped repaint patches, grain, pits, cracks), G ashlar blocks + mortar, B painted boards, A gloss variation |
| `wanderpop_materials.json` | material classes → which mask channel at what strength (runtime shader contract) |
| `exports/*.glb` | per archetype `_lod0`/`_lod1`/`_lod2`, `wanderpop_gallery_lod1`, `wanderpop_variants_lod1` (16 seeds/sizes). Copied to `public/models/houses/` |
| `build_wanderpop_houses.py` | rebuilds everything (HDA, materials, gallery, GLBs, hip) |
| `build_report.json` | triangle counts / file sizes of the last build |

Archetypes (reference board `01_REFERENCE_IMAGES/06_PROCEDURAL_HOUSES_AND_PARTS`): A1 narrow townhouse, A2 standard townhouse,
A3 shallow wide house, A4 deep house, A5 corner house (chamfered corner, hip roof), A6 civic/shopfront (awning + baroque pediment),
plus S1 shed cottage and F1 flat-roof house. Roofs: gable, hip, shed, flat/parapet. Parts: arched/panel/straight doors, windows with
frames + glazing bars + sills, balconies (slab, rails, balusters), shutters, string courses, cornice, chimneys (simple/capped/vented),
ridge caps, plinth. Quoins at LOD2.

## v2 detail (matched to the reference boards)
Barrel-tile roofs as real corrugated rows with scalloped tile ends, ridge/hip/verge roll tiles, layered eave (tiles | cardboard core |
light-wood board) with soffits; recessed windows with stone surround, sash, glazing bars, sill and head moulding; louvred shutters;
arched double doors with fanlight bars, panelled leaves, keystone and step; stone balconies with corbels, mouldings and iron balusters;
block plinth, corner quoins, string courses, eave cornice; chimneys with tiled hats; A6 pediment with oculus, coping and finials,
striped awnings with scalloped valance, paper-cut potted plants. Material classes: plaster, trim, roof, door, metal, glass, stone,
wood, awning, cardboard, plant (11).

## Reflections, bump, variation (v3 material contract)
Per class `look` in the JSON / glTF `extras.wanderpop`: `metalness`, `envIntensity` (HDRI reflection strength: glass 1.8, iron 1.1, roof glaze 0.7,
paint 0.6, plaster 0.3), `rv` (roughness variation from relief.A + dirt/chips), `bump {map R|G|B|wearA, depth m}`, `streak` (rain streaks),
`damp` (rising damp, uses world Y), `blotch` (large-scale tone/hue patches from a rotated second lookup). The preview (`houdini-preview.html`)
applies it: procedural HDR sky by default (PMREM), **Load HDRI** accepts your own `.hdr`/`.exr`, plus exposure, sky rotation, show-sky,
bump and map toggles. Walls vary by stucco layers, cracks, blotches, streaks and damp instead of one noise.

## Papercraft style (preview + contract `papercraft` block)
Adapted from the MIT-licensed [xikhar/papercraft](https://github.com/xikhar/papercraft) technique (copyright (c) 2026 Shikhar; keep that notice if you
reuse its shader code). On by default in `houdini-preview.html` (`?paper=0` or the checkbox turns it off): wrapped soft-terminator lighting,
back-lit translucency and zero specular on every class (dead-matte cardstock; glass keeps a faint sky), paper-fibre tooth + fibre bump from the
shared packed mask, soft sun shadows that stay tinted (shadow intensity 0.62) plus a cool fill, a die-cut printed-ground card the house stands on,
and a macro-lens post chain: dark cut-line at silhouettes (depth edge), tilt-shift blur band, ACES grade, vignette, grain.
Parameters live in `wanderpop_materials.json` -> `papercraft`. Not copied: the pop-up folding motion/audio and PCSS shadow patch.

## Budgets (triangles, measured, seed 11)
LOD0 70–267 (far: volume, flat roof planes, openings) · LOD1 444–2,388 (mid: tile rows, surrounds, balconies) · LOD2 1,060–4,872 (near:
roll tiles, sashes, panels, louvres, quoins, plants). GLB 15–35 KB (L0), 51–235 KB (L1), 108–462 KB (L2) uncompressed — meshopt
quantisation + gzip would cut these ~4×. Textures: 3 maps × 512² RGBA8 ≈ 4 MiB GPU with mips for the whole city.

## Conventions
Metres, Y up, facade on **+Z**, origin = centre of ground footprint. `uv` is metre-based (1 tile = 4 m) so masks tile at one scale on all
houses (stable per-seed offset). `COLOR_0` = linear tint (authored sRGB, converted on export) with ground-dirt + eave shadow baked in.
Primitive group = material class (≤ 9 glTF materials; class + mask strengths in `material.extras.wanderpop`). Masks are **linear data** (no sRGB).
Runtime look: see `src/debug/housePreview.ts` (open `http://localhost:5173/houdini-preview.html`) — one shared MeshStandardMaterial per class
with a tiny `onBeforeCompile` injection; the same technique is what the app's styled mode should use.

## Rebuild
1. Start a headless Houdini the MCP can attach to:
   `set HOUDINIMCP_PORT=9890 & "C:\Program Files\Side Effects Software\Houdini 22.0.368\bin\hython.exe" "%USERPROFILE%\Documents\houdini22.0\houdinimcp\python3.13libs\houdinimcp\headless.py"`
2. Through the Houdini MCP `execute` tool run `build_wanderpop_houses.py` (language python), or run it in any Houdini session.
3. `cp assets/houdini/exports/*.glb public/models/houses/` and copy `textures/wp_wear_mask_512.png` + `wanderpop_materials.json` as in the cache doc.

## Not done / next
* Not wired into the app (the app currently shows exact OSM/LiDAR blocks; the styled phase will instance these by archetype per footprint).
* Footprint fitting = lot width/depth scaling of a rectangle (+ chamfer); L-shaped/irregular footprints need roof decomposition.
* No Meshopt/KTX2 compression pass yet.

## Runtime library and use in the app (Phase 14)
`build_wanderpop_houses.py` (section 5) also writes `exports/house_library_lod0.glb`, `house_library_lod1.glb` and `house_library.json` (46 neutral-white size variants: widths 5/7/9.5/12.5 m x depths 8/12/17 m x 1-3 floors, gable + hip). After a rebuild copy `exports/*.glb`, `wanderpop_materials.json` and `house_library.json` to `public/models/houses/`. Each mesh is centred on its own origin; the node translation is only a layout slot and must be ignored. The app (`src/world/houseFit.ts`, `HouseChunkBuilder.ts`) scales, rotates and tints variants onto real building footprints.

Street colours: the app tints these neutral-white houses per street from `public/city-data/alcobaca/house_styles.json` (Mapillary-derived, see the project README).
