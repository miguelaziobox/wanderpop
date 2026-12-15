import {describe,it,expect} from 'vitest';
import {LocalGeoProjection} from '@/geo/projections';
import {buildDrapedRoadVertices} from '@/world/RoadDraper';
import {palacete} from '@/world/Palacete';
import type {Point} from '@/world/PaperFootprint';
import {createHouseMaterial} from '@/world/houseMaterial';
import * as THREE from 'three';
import abbey from '@/world/abbey.json';

describe('street edges and working architectural models',()=>{
  const proj=new LocalGeoProjection({lon:-8.98,lat:39.55});
  it.each([false,true])('clips the pedestrian paving and trim on a sloped road in either order (%s)',reverse=>{
    const nodes=[[-20,0],[20,0],[0,-14],[0,14],[-9,2.4],[9,2.4]].map(([x,y],i)=>({id:String(i),degree:1,...proj.localToLonLat(x,y)}));
    const edges=['residential','footway','footway'].map((highway,i)=>({from:String(i*2),to:String(i*2+1),highway,distanceM:25}));
    const buffers=buildDrapedRoadVertices({nodes,edges:reverse?[...edges].reverse():edges},proj,(x,y)=>x*.13-y*.24);
    const {surfaceVerts:v,pavement:p}=buffers;
    expect(v.length).toBe(3*p.length);
    let stones=0;
    for(let i=0;i<v.length;i+=9)if(p[i/3]===0){
      stones++;
      const ys=[v[i+1],v[i+4],v[i+7]];
      expect(Math.min(...ys)>=2.0999||Math.max(...ys)<=-2.0999).toBe(true);
    }
    expect(stones).toBeGreaterThan(20);
    const road=buildDrapedRoadVertices({nodes,edges:edges.filter(e=>e.highway==='residential')},proj,(x,y)=>x*.13-y*.24);
    const pathTrim=buffers.casingVerts.slice(road.casingVerts.length);
    for(let i=1;i<pathTrim.length;i+=3)expect(Math.abs(pathTrim[i])).toBeGreaterThan(2.099);
  });
  it('keeps the tower, sashes and bay on the mapped Rino site in any chunk',()=>{
    const points:Point[]=[];
    palacete(130,100,()=>0,poly=>points.push(...poly));
    expect(points.length).toBeGreaterThan(5000);
    expect(points.every(([x,y,z])=>Math.hypot(x+130-144.1,y+100-95.61)<20&&Number.isFinite(z))).toBe(true);
    const crown=points.reduce((p,q)=>p[2]>q[2]?p:q);
    expect(crown[2]).toBeGreaterThan(21);
    expect(crown[0]+130).toBeCloseTo(139.4,0);
    expect(crown[1]+100).toBeCloseTo(88,0);
  });
  it('has a detailed west front with valid card layers',()=>{
    expect(abbey.length).toBeGreaterThan(2000);
    for(const [k,...pts] of abbey){
      if(typeof k!=='number'||k<0||k>4||pts.length<3||!pts.flat().every(Number.isFinite))throw Error('Invalid west front');
    }
  });
  it('uses the same exploded transform and bearing for shadows and colour',()=>{
    const tex=new THREE.Texture();
    const m=createHouseMaterial({classes:{}},{shared:tex,wear:tex,relief:tex});
    m.userData.away.value.set(1,0);
    const pass=(mat:THREE.Material)=>{
      const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'',uniforms:{}};
      mat.onBeforeCompile(shader as never,{} as never);
      return shader;
    };
    const main=pass(m),shadow=pass(m.userData.depth);
    expect(main.vertexShader.split('vec4 pose=wpPose();')[1].split('vWpUv')[0].trim()).toEqual(shadow.vertexShader.split('vec4 pose=wpPose();')[1].trim());
    expect(main.uniforms).toMatchObject({wpAway:m.userData.away});
    expect(shadow.uniforms).toMatchObject({wpAway:m.userData.away});
    expect(shadow.vertexShader).toContain('separation*wpSpread');
    m.userData.depth.dispose();m.dispose();tex.dispose();
  });
});
