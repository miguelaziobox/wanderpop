import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import type {Mesh,InstancedMesh} from 'three';
import {PublicRealm,type RealmData} from '@/world/PublicRealm';
import {StreetLife} from '@/world/StreetLife';
import {cemetery,cemeteryPoint} from '@/world/Cemetery';
import {Cards} from '@/world/CardModel';
import {WalkSpace} from '@/world/WalkSpace';
import {churches,church} from '@/world/CardModel';
import {buildDrapedRoadVertices} from '@/world/RoadDraper';
import {LocalGeoProjection} from '@/geo/projections';

const data:RealmData=JSON.parse(readFileSync('public/city-data/alcobaca/realm.json','utf8'));
describe('Alcobaça public spaces',()=>{
  it('keeps cemetery entrances and chapel approaches open on sloped ground',()=>{
    const space=new WalkSpace();
    let triangles=0;
    cemetery(new Cards(points=>{
      triangles+=points.length-2;
      if(points.some(p=>!p.every(Number.isFinite)))throw Error('Invalid cemetery geometry');
    }),(x,y)=>.1*x+.06*y,space);
    expect(triangles).toBeGreaterThan(1000);
    expect(triangles).toBeLessThan(40000);
    for(const [a,b] of [[[1,-2],[.4,40]],[[1,57],[.2,243]],[[-27,39.3],[22,39.6]],
      [[-27,116],[0,116]],[[-22,136],[22,135.5]],[[-22,169],[22,168]]]){
      expect(space.freeLine(cemeteryPoint(a[0],a[1]),cemeteryPoint(b[0],b[1]),.41)).toBe(true);
    }
    for(const [u,v] of [[-12,0],[12,240],[5,4],[6.25,3+22*3.26]])expect(space.clear(...cemeteryPoint(u,v),.4)).toBe(false);
  });
  it('batches mapped sports, crossing and artwork geometry into finite cells',()=>{
    expect(data.courts).toHaveLength(4);
    expect(data.bridges).toHaveLength(21);
    expect(new Set(data.art.map(a=>a[0])).size).toBe(7);
    const realm=new PublicRealm(data,()=>0);
    // The traveler's feet land on the paving, including the two stair flights.
    expect(realm.walkingGround(-65,66.8)+.17).toBeCloseTo(.67);
    expect(realm.walkingGround(-65,71)+.17).toBeCloseTo(.45);
    expect(realm.walkingGround(-65,77.2)+.17).toBeCloseTo(.34);
    expect(realm.root.children.length).toBeGreaterThan(1);
    for(const obj of realm.root.children){
      const attr=(obj as Mesh).geometry.getAttribute('position');
      expect(attr.array.every(Number.isFinite)).toBe(true);
    }
    realm.dispose();
  });
  it('keeps a graded vehicle bridge on the road without a second arch',()=>{
    const realm=new PublicRealm({...data,bridges:[[[[0,0],[20,0]],2,true]]},()=>-4,undefined,undefined,undefined,(x)=>1.17+.02*x);
    expect(realm.walkingGround(10,0)).toBeCloseTo(1.2);
    realm.dispose();
  });
  it('supports travelers above the bed of a river and along the main stair',()=>{
    const realm=new PublicRealm({...data,bridges:[[[[0,0],[20,0]],2,true]]},(x)=>x>5&&x<15?-4:0);
    expect(realm.walkingGround(10,0)).toBeCloseTo(.42);
    expect(realm.walkingGround(10,4)).toBe(-4);
    expect(realm.walkingGround(-122,-42)).toBeGreaterThan(realm.walkingGround(-130,-42));
    realm.dispose();
  });
  it('moves and pauses both actor batches and culls remote routes',()=>{
    const life=new StreetLife(data,()=>0);
    const snapshot=()=>life.root.children.map(o=>{
      const m=o as InstancedMesh;
      return m.instanceMatrix.array.slice(0,m.count*16);
    });
    life.update(-170,-30,0);
    const start=snapshot();
    life.update(-170,-30,.25);
    const moved=snapshot();
    life.update(-170,-30,0);
    const frozen=snapshot();
    for(let i=0;i<2;i++){
      expect(moved[i].every(Number.isFinite)).toBe(true);
      expect(moved[i].some((v,k)=>start[i][k]!==v)).toBe(true);
      expect(moved[i].every((v,k)=>frozen[i][k]===v)).toBe(true);
    }
    expect(life.update(-3000,-3000,0)).toBe(0);
    life.dispose();
  });
  it('loads a distinct, finite portal assembly at each threshold',()=>{
    const totals=new Set<number>();
    for(const id of Object.keys(churches)){
      let points=0,finite=true;
      church(id,0,0,()=>0,(ps,color)=>{
        points+=ps.length;
        finite=finite&&!!color&&ps.flat().every(Number.isFinite);
      },'#ad6536');
      expect(finite).toBe(true);
      totals.add(points);
    }
    expect(totals.size).toBe(3);
  });
  it('keeps tagged paving aligned with vertices including joints',()=>{
    const origin={lon:-8.98,lat:39.55};
    const nodes=[{id:'a',...origin},{id:'b',...origin,lat:39.5501}];
    const projection=new LocalGeoProjection(origin);
    const edges=[{id:'e',from:'a',to:'b',osmId:'way/1',highway:'residential',lengthM:11}];
    for(const [surface,id] of [['sett',0],['asphalt',1],['wood',2],['gravel',3]] as const){
      const b=buildDrapedRoadVertices({nodes,edges},projection,()=>0,null,{'way/1':surface});
      expect(b.pavement.length).toBeGreaterThan(0);
      expect(b.pavement.length*3).toBe(b.surfaceVerts.length);
      expect(b.pavement.every(v=>v===id)).toBe(true);
    }
  });
});
