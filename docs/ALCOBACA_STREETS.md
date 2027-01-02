# Alcobaça street review

The views below use the local October 2019 Mapillary panoramas, OSM ways and existing terrain and building outlines. The photos show the street-facing elevations at that time. The model interprets colour, sill spacing, heights, roof forms and sidewalk widths. Rear elevations, inaccessible courtyards and later alterations remain uncertain. Raw imagery stays outside the application.

| View | Street and ways | Scope |
|---|---|---|
| 43 | Rua do Castelo · 278570726 | Western bend, two-storey terrace, distinct balconies and garage doors, boundary walls and selected eastern fronts. The long LiDAR block retains its rear outline. |
| 44 | Rua Dr. Afonso Lopes Vieira · 277226905, 277226904, 151530781 | Low ochre workshops with curved pediments, bridge parapets, chapel and housing. Two combined parcels now contain five volumes. Gate counts and internal divisions are estimates. |
| 45 | Avenida Manuel da Silva Carolino · 422307711 | Terminal frontage, tower, covered vehicle entrance, opposite white balconies and paving up to the theatre junction. The entrance is a facade detail. |
| 46 | Rua Miguel Bombarda · 151530813 | Five distinct street elevations on the long north plot, selected adjoining houses, lower workshop, limestone walks and white retaining wall. The five fronts share one roof. |
| 47 | Rua Cândido dos Reis · 151530838 | Lower and middle terraces, stone base, garage, outside stair and pink balcony row. Yellow gate markings follow the road grade. Their positions are estimates. |
| 48 | Rua Maria e Oliveira · 151530776 | Three white residential volumes, garden wall and sidewalks on the approach to the bend. The existing school model is unchanged. |
| 49 | Avenida dos Combatentes · 1068949299, 119965892 | Four missing buildings between the parking area and Carolino, in front of the bus station. The 2024 DGT surface and terrain grids support the roof breaks. Lot limits and eaves are estimates. |
| 50 | Cemitério de Alcobaça · [OSM 278657699](https://www.openstreetmap.org/way/278657699), 1120555576 | Wall runs, gates, chapel footprint and paths follow mapped geometry. Chapel elevation, cypresses, mausoleums and plots are interpretations. The south gate is the local origin in Cemetery.ts. |
| 51–52 | Panorama · 280914529 | Entrance and garden on the roundabout side. Rear parking towards Continente. The [opening report](https://tintafresca.net/index.php/2025/03/30/ministro-da-economia-inaugurou-o-panorama-pavilhao-multiusos-de-alcobaca/) describes the new access. Bay spacing, grading, trees, paths and elevations are estimates. Panorama.ts replaces the old lot 276546403 at runtime. |

For a further street, check the mapped direction and adjoining junctions before reusing a sidewalk profile. Each profile covers a complete smoothed run and interpolates by east coordinate, suitable for these monotone runs. RoadNetwork appends the stone walks after vehicleEnd. The wheel-height index must exclude them. Use AlcobacaRows for interpreted eaves and RowDetails for custom elevations. Check any split against the original setback area and the overview used by the camera. The automated coverage inventory is separate from this visual review.
