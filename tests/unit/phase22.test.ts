import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {StreetLife,lane} from '@/world/StreetLife';
import type {RealmData} from '@/world/PublicRealm';
import {buildHouseChunk,type HouseKit} from '@/world/HouseChunkBuilder';
import {LocalGeoProjection} from '@/geo/projections';
import {isCampus,pavilionId,poolId} from '@/world/Campuses';
import {gradeCourts,courts,onCourt} from '@/world/SchoolGrounds';
import type {BuildingRecord} from '@/schemas/citySchema';
const read=(s:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+s+'.json','utf8'));
const data:RealmData=read('realm');
describe('continuous traffic',()=>{
  it('joins real lanes across their last and first junction',()=>{
    const traffic=data.routes.filter(r=>r[1]);
    expect(traffic.length).toBeGreaterThan(50);
    for(const [points,width,one] of traffic){
      expect(one).toBe(true);
      const path=lane(points,width*.46);
      expect(path.at(-1)).toEqual(path[0]);
      expect(path.flat().every(Number.isFinite)).toBe(true);
    }
  });
  it('keeps every car at full scale across multiple cycles without teleporting',()=>{
    const life=new StreetLife({...data,routes:[[[[0,0],[24,0],[24,20],[0,20],[0,0]],2.1,true]]},()=>0);
    const cars=life.root.children[0] as THREE.InstancedMesh;
    const prev=new THREE.Vector3(),now=new THREE.Vector3(),m=new THREE.Matrix4();
    for(let i=0;i<340;i++){
      life.update(10,10,.125,75);
      expect(cars.count).toBe(1);
      cars.getMatrixAt(0,m);
      expect(m.determinant()).toBeGreaterThan(.6);
      now.setFromMatrixPosition(m);
      if(i)expect(now.distanceTo(prev)).toBeLessThan(1.001);
      prev.copy(now);
    }
    life.dispose();
  });
  it('clips traffic for rendering without removing agents or losing car selection',()=>{
    const life=new StreetLife(data,()=>0);
    const total=life.update(0,0,0,2000);
    const target=life.carSources.find(Boolean)!;
    const view=new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().makeOrthographic(target.x-50,target.x+50,target.y+50,target.y-50,-50,50));
    const visible=life.syncInstances(0,0,2000,1,view);
    expect(visible).toBeLessThan(total);
    const cars=life.root.children[0] as THREE.InstancedMesh;
    const matrix=new THREE.Matrix4();
    expect(life.carSources).toContain(target);
    life.carSources.forEach((source,i)=>{
      if(!source)return;
      cars.getMatrixAt(i,matrix);
      expect(matrix.elements[12]).toBeCloseTo(source.x);
      expect(matrix.elements[13]).toBeCloseTo(source.y);
    });
    expect(life.syncInstances(0,0,2000,1)).toBe(total);
    life.dispose();
  });
  it('does not drop whole routes when the camera reveals more than 180 cars',()=>{
    const life=new StreetLife(data,()=>0);
    life.update(0,0,.1,2000);
    const cars=life.root.children[0] as THREE.InstancedMesh;
    expect(cars.count).toBeGreaterThan(180);
    const n=cars.count;
    life.update(0,0,100,2000);
    expect(cars.count).toBe(n);
    life.dispose();
  });
});
describe('campus models and scored card',()=>{
  it('levels five school sports surfaces in the elevation grid',()=>{
    const grid=read('urban_grid');
    gradeCourts(grid);
    expect(courts.length).toBe(5);
    for(const [x,y,a,l,w] of courts){
      expect(onCourt(x,y)).toBe(true);
      const levels=new Set();
      for(const s of [-1,0,1])for(const t of [-1,0,1]){
        const u=Math.round((x+.48*(s*l*Math.cos(a)-t*w*Math.sin(a)))/8);
        const v=Math.round((y+.48*(s*l*Math.sin(a)+t*w*Math.cos(a)))/8);
        levels.add(grid.elevationsM[(220+v)*393+210+u]);
      }
      expect(levels.size,JSON.stringify([x,...levels])).toBe(1);
    }
  });
  it('builds the mapped school blocks and curved roofs with separate wall and lid hinges',()=>{
    const projection=new LocalGeoProjection({lat:39.548594,lon:-8.978628});
    const kit={material:new THREE.MeshStandardMaterial(),sampleGround:()=>2,
      library:{fitVariants:()=>[]},excludeIds:new Set()} as unknown as HouseKit;
    const seen=new Set<string>();
    for(const id of ['2_6','1_6','0_6','7_3','7_4','6_2','5_0','4_-9','6_-9','4_3']){
      const buildings:BuildingRecord[]=read('chunks/c_'+id).buildings.filter((b:BuildingRecord)=>isCampus(b.id));
      for(const b of buildings){
        seen.add(b.id);
        const pt=projection.lonLatToLocal(...b.centroid,0);
        const batch=buildHouseChunk([b],projection,pt,kit,1);
        const geo=batch.houses!.geometry;
        const crease=geo.getAttribute('crease');
        expect(crease.count).toBe(geo.attributes.position.count);
        expect(geo.attributes.position.array.every(Number.isFinite)).toBe(true);
        const folds=new Set<string>();
        let roof=false;
        for(let i=0;i<crease.count;i++){
          if(crease.getW(i)>0)roof=true;
          else folds.add(crease.getX(i)+','+crease.getY(i));
        }
        expect(folds.size,b.id).toBeGreaterThan(2);
        expect(roof,b.id).toBe(true);
        geo.dispose();
      }
    }
    expect(seen.has(poolId)&&seen.has(pavilionId)).toBe(true);
    expect(seen.size).toBeGreaterThan(15);
    kit.material.dispose();
  });
});

