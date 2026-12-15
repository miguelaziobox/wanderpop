import type { StyleSpecification } from 'maplibre-gl';

/**
 * Builds a handcrafted layered-paper MapLibre GL JS style inspired by
 * reference_images/01_regional_map.png and 02_city_approach.png.
 * Backed by OpenFreeMap vector tiles (OpenMapTiles schema, zero API key).
 */
export function buildPaperMapStyle(vectorTileUrl: string): StyleSpecification {
  return {
    version: 8,
    name: 'WanderPop Paper Cartography',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      openmaptiles: {
        type: 'vector',
        url: vectorTileUrl,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL)',
      },
    },
    layers: [
      {
        id: 'paper-background',
        type: 'background',
        paint: {
          'background-color': '#E8D8BC',
        },
      },
      // Layered coastal water — soft slate blue-green matching 01_regional_map.png
      {
        id: 'water-fill',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'fill-color': '#6F909C',
          'fill-opacity': 0.96,
        },
      },
      {
        id: 'water-paper-shore',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'water',
        paint: {
          'line-color': '#F2E8D5',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 14, 3.0],
          'line-opacity': 0.72,
        },
      },
      {
        id: 'waterway-rivers',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'waterway',
        paint: {
          'line-color': '#7A9CA8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 16, 4.0],
          'line-opacity': 0.85,
        },
      },
      // Sage & olive paper relief / vegetation layers
      {
        id: 'landcover-wood',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['in', 'class', 'wood', 'forest'],
        paint: {
          'fill-color': '#96A378',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.52, 15, 0.35],
        },
      },
      {
        id: 'landcover-grass',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landcover',
        filter: ['in', 'class', 'grass', 'farmland', 'wetland'],
        paint: {
          'fill-color': '#B6B98F',
          'fill-opacity': 0.32,
        },
      },
      {
        id: 'park-fill',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'park',
        paint: {
          'fill-color': '#9BA87E',
          'fill-opacity': 0.45,
        },
      },
      {
        id: 'landuse-residential',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'landuse',
        filter: ['in', 'class', 'residential', 'neighbourhood', 'suburb'],
        paint: {
          'fill-color': '#EFE2CA',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.4, 16, 0.65],
        },
      },
      // Subtle paper footprint shadow under 3D city (fades in smoothly during approach)
      {
        id: 'building-paper-base',
        type: 'fill',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13.5,
        paint: {
          'fill-color': '#DECBB0',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0.0, 15.2, 0.6],
          'fill-outline-color': '#CBB596',
        },
      },
      // Regional & city road network (warm paper & terracotta accents)
      {
        id: 'road-pedestrian-casing',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 13,
        filter: ['in', 'class', 'path', 'track', 'service', 'minor'],
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#D2BEA0',
          'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2, 18, 12],
        },
      },
      {
        id: 'road-pedestrian',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        minzoom: 13,
        filter: ['in', 'class', 'path', 'track', 'service', 'minor'],
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#F3E8D4',
          'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.2, 18, 9.5],
        },
      },
      {
        id: 'road-secondary-casing',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'secondary', 'tertiary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#CEB897',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.4, 17, 13],
        },
      },
      {
        id: 'road-secondary',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'secondary', 'tertiary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#F5EBDA',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.9, 17, 10],
        },
      },
      {
        id: 'road-primary-motorway-casing',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#AE6A4D',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2.2, 15, 7],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.85, 16, 0.55],
        },
      },
      {
        id: 'road-primary-motorway',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        filter: ['in', 'class', 'motorway', 'trunk', 'primary'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#D78A68',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 15, 4.5],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.9, 16, 0.6],
        },
      },
      // Place labels at regional zoom (fade out cleanly as we enter city 3D scale)
      {
        id: 'place-towns',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        maxzoom: 14.5,
        filter: ['in', 'class', 'city', 'town', 'village'],
        layout: {
          'text-field': ['coalesce', ['get', 'name:pt'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': [
            'match',
            ['get', 'class'],
            'city',
            16,
            'town',
            13.5,
            11,
          ],
          'text-letter-spacing': 0.04,
          'text-padding': 8,
        },
        paint: {
          'text-color': '#2B3E47',
          'text-halo-color': '#EFE3CC',
          'text-halo-width': 1.8,
          'text-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 1, 14.5, 0],
        },
      },
    ],
  };
}


// The bundled regional sheets are a fallback for an unavailable TileJSON service.
// Keep the original layer ids so the municipal cutout can be inserted in either style.
export function regionalPaperStyle(): StyleSpecification {
  const style=buildPaperMapStyle('');
  style.sources.openmaptiles={
    type:'vector', tiles:[location.origin+'/city-data/alcobaca/region/10-{x}-{y}.pbf'],
    minzoom:10,maxzoom:10,bounds:[-9.491,39.11,-8.439,39.90],
    attribution:'© OpenStreetMap contributors · OpenFreeMap · OpenMapTiles',
  };
  style.glyphs=location.origin+'/city-data/alcobaca/region/{fontstack}/{range}.pbf';
  return style;
}


/** Two relief sheets aligned to the precise Web Mercator tile corners. */
export function addPaperRelief(style:StyleSpecification,offline:boolean) {
  function sheet(level:number,x:number,y:number,w:number,h:number) {
    const n=2**level;
    function corner(i:number,j:number):[number,number] {
      return [i/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*j/n)))*180/Math.PI];
    }
    const id='relief'+level;
    style.sources[id]={type:'image',url:'/city-data/alcobaca/region/'+id+'.webp',
      coordinates:[corner(x,y),corner(x+w,y),corner(x+w,y+h),corner(x,y+h)]};
    style.layers.splice(style.layers.findIndex(l=>l.id==='building-paper-base'),0,{
      id,type:'raster',source:id,paint:{'raster-fade-duration':0,'raster-opacity':level===7?
        ['interpolate',['linear'],['zoom'],8.5,1,10,.16,13,0]:
        ['interpolate',['linear'],['zoom'],8.5,0,10,.94,13,.83,15,0]}});
  }
  // The regional traveler carries the city name on its own paper tab.
  const places=style.layers.find(layer=>layer.id==='place-towns');
  if(places?.type==='symbol')places.filter=['all',['in','class','city','town','village'],['!=','name','Alcobaça']];
  sheet(7,57,46,8,5);
  sheet(11,970,776,6,6);
  if(offline) {
    style.sources.national={type:'vector',tiles:[location.origin+'/city-data/alcobaca/region/6-{x}-{y}.pbf'],
      minzoom:6,maxzoom:6,bounds:[-11.24,36.61,-5.64,45.08]};
    style.layers.push({id:'national-places',source:'national','source-layer':'place',type:'symbol',
      minzoom:6,maxzoom:10,filter:['all',['in','class','city','country'],['has','name:latin'],['!=','name','Alcobaça']],
      layout:{'text-field':['get','name:latin'],'text-font':['Noto Sans Regular'],'text-size':14,'text-padding':13},
      paint:{'text-color':'#523923','text-halo-color':'#fff4d8','text-halo-width':2}});
  }
}
