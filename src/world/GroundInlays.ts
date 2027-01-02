import * as THREE from 'three';
import {oldPanoramaLot} from './Panorama';
import type {Ground} from './PublicRealm';

// Output of tools/geo/alcobaca_ground.py. Each face belongs to one terrain
// triangle. Share vertices within a finish, including across culling tiles.
export function groundInlays(data:Uint16Array,ground:Ground){
  if(data.length%7)throw new Error('Invalid terrain inlays');
  const ids=new Map<number,number>();
  const xyz:number[]=[],kind:number[]=[],index=new Uint32Array(data.length/7*3);
  let at=0;
  for(let i=0;i<data.length;i+=7){
    const type=data[i];
    if((type===5||type===7||type===8||type===10)&&oldPanoramaLot(data[i+1]/16-1680,data[i+2]/16-1760))continue;
    for(let j=1;j<=5;j+=2){
      const u=data[i+j],v=data[i+j+1],key=(type*65536+u)*65536+v;
      let id=ids.get(key);
      if(id===undefined){
        id=kind.length;
        ids.set(key,id);
        const x=u/16-1680,y=v/16-1760;
        const lift=type===8?.064:type>=6?.046:type===1?.052:.026;
        xyz.push(x,y,ground(x,y)+lift);
        kind.push(type);
      }
      index[at++]=id;
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('finish',new THREE.Uint8BufferAttribute(kind,1));
  geo.setIndex(new THREE.BufferAttribute(index.subarray(0,at),1));
  geo.computeVertexNormals();
  return geo;
}
