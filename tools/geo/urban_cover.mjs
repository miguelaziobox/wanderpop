// Decode the 3x3 urban OpenFreeMap tile set used by alcobaca_web.py.
import fs from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
const features=[];
for(let x=7782;x<=7784;x++) for(let y=6228;y<=6230;y++) {
  const tile=new VectorTile(new Pbf(fs.readFileSync(`output/14-${x}-${y}.pbf`)));
  for(const name of ['landcover','water','waterway']){
    const layer=tile.layers[name];
    for(let i=0;i<(layer?.length??0);i++){
      const f=layer.feature(i).toGeoJSON(x,y,14);
      features.push([name,f.properties.class,f.geometry]);
    }
  }
}
fs.writeFileSync('output/cover.json',JSON.stringify(features));
