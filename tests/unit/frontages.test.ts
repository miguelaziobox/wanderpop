import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {abbeyWing,streetWall,type Frontage} from '@/world/Frontage';
import {northElevation,northWing} from '@/world/AbbeyNorth';
import {canopy,ghostPaper,type Face,type Point} from '@/world/PaperFootprint';
import {civicModel,marketId,courtId} from '@/world/Civic';
import type {BuildingRecord} from '@/schemas/citySchema';
import {LocalGeoProjection} from '@/geo/projections';

const city='public/city-data/alcobaca/';
const read=(file:string)=>JSON.parse(readFileSync(city+file,'utf8'));
const plans:Record<string,Frontage>=read('frontages.json');
const buildings:BuildingRecord[]=readdirSync(city+'chunks').filter(f=>f.endsWith('.json')).flatMap(f=>read('chunks/'+f).buildings);
const geo=new LocalGeoProjection(read('manifest.json').mapOrigin);

describe('street-facing openings and paper buildings',()=>{
  it('associates the full footprint set with valid wall indices',()=>{
    expect(Object.keys(plans)).toHaveLength(buildings.length);
    let estimates=0;
    for(const b of buildings){
      const p=plans[b.id],ring=b.footprint[0];
      if(!p||p.front>=ring.length||p.blind?.includes(p.front))throw new Error(b.id);
      if(p.rows)estimates++;
      for(const [k,rows] of Object.entries(p.rows??{})){
        if(+k>=ring.length)throw new Error(b.id);
        for(const row of Object.values(rows)){
          if(row.some(([x,w])=>!(x>0&&x<1&&w>0)))throw new Error(b.id);
        }
      }
    }
    expect(estimates).toBeGreaterThan(100);
    expect(Object.values(plans).filter(p=>p.awning).length).toBeLessThan(10);
  });
  it('emits finite panels on every eligible wall and leaves shared walls blank',()=>{
    let total=0,blind=0;
    for(const b of buildings){
      const p=plans[b.id];
      const ring=b.footprint[0].map(([x,y])=>geo.lonLatToLocal(x,y,0));
      for(let k=0;k<ring.length;k++){
        const a=ring[k],c=ring[(k+1)%ring.length],w=Math.hypot(a.x-c.x,a.y-c.y);
        const emit:Face=(pts,col)=>{
          if(!col||!pts.every(q=>q.every(Number.isFinite)))throw new Error(b.id);
          if(p.blind?.includes(k))throw new Error('shared wall '+b.id);
          total++;
        };
        if(p.blind?.includes(k))blind++;
        streetWall(b.id,p,k,w,b.heightM,()=>0,(x,y,z)=>[x,y,z],emit,'#837551',1);
      }
    }
    expect(total).toBeGreaterThan(50000);
    expect(blind).toBeGreaterThan(500);
  });
  it('retains individual opening positions from the sampled elevation',()=>{
    const centres:number[]=[];
    const p:Frontage={floors:2,front:0,rows:{0:{1:[[.16,1],[.55,.8],[.8,1.14]]}}};
    streetWall('test',p,0,10,7,()=>0,(x,y,z)=>[x,y,z],pts=>{
      if(pts[0][1]===-.091&&pts[0][2]>3.5)centres.push((pts[0][0]+pts[1][0])/2);
    },'#835133',1);
    expect(centres).toEqual([1.6,5.5,8]);
  });
  it.each([marketId,courtId])('builds a separate assembly on the mapped site %s',id=>{
    const points:Point[]=[];
    civicModel(id,0,0,()=>0,ps=>points.push(...ps));
    expect(points.length).toBeGreaterThan(1800);
    expect(points.every(q=>q.every(Number.isFinite))).toBe(true);
    const b=buildings.find(b=>b.id===id)!;
    const c=geo.lonLatToLocal(...b.centroid,0);
    expect(points.every(([x,y])=>Math.hypot(x-c.x,y-c.y)<65)).toBe(true);
    if(id===courtId){
      const roof:number[]=[];
      civicModel(id,0,0,()=>0,([a,b,c],hex)=>{
        if(hex==='#c46244')roof.push((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]));
      });
      expect(roof).toHaveLength(20);
      expect(Math.min(...roof)).toBeGreaterThan(0);
    }
  });
  it('distinguishes the square bank, coral shop and shuttered townhouse',()=>{
    for(const [suffix,upper,lower] of [[250,16,6],[251,12,3],[252,8,3]]){
      const id='osm_way_603306'+suffix;
      let sashes=0,shops=0;
      streetWall(id,plans[id],0,suffix===250?24:12,12,()=>0,(x,y,z)=>[x,y,z],pts=>{
        if(pts[0][1]===-.091)sashes++;
        if(pts[0][1]===-.064)shops++;
      },'#835133',1);
      expect([sashes,shops]).toEqual([upper,lower]);
    }
  });
  it('distinguishes the portal, fountain, paired arches and palace facing the square',()=>{
    const wings=buildings.filter(b=>northWing(b.id));
    expect(wings).toHaveLength(4);
    for(const b of wings){
      const {edge,bays}=northWing(b.id)!;
      const ring=b.footprint[0];
      const a=geo.lonLatToLocal(...ring[edge],0),end=geo.lonLatToLocal(...ring[edge===0?1:0],0);
      const len=Math.hypot(end.x-a.x,end.y-a.y);
      const levels=new Set<number>();
      let doors=0,arches=0,oculi=0,water=0,grilles=0;
      northElevation(b.id,len,b.heightM,()=>0,(x,y,z)=>[x,y,z],(ps,color)=>{
        if(color==='#48606a')levels.add(ps[0][2]);
        if(color==='#50372a')doors++;
        if(color==='#28282a'&&ps.length===15)arches++;
        if(color==='#28282a'&&ps.length===32)oculi++;
        if(color==='#669996')water++;
        if(color==='#393739')grilles++;
        if(!ps.every(([x,y,z])=>x>=-.3&&x<=len+.3&&Number.isFinite(y+z)))throw Error(b.id);
      });
      expect(len/bays).toBeGreaterThan(3.5);
      if(b.id==='osm_relation_15257346')expect([levels.size,doors]).toEqual([3,1]);
      if(b.id==='osm_way_1120540578')expect([arches,oculi]).toEqual([8,1]);
      if(b.id==='osm_way_1120540579')expect([grilles,water]).toEqual([4,24]);
      if(b.id==='osm_way_1120306744')expect([doors,arches]).toEqual([1,8]);
    }
  });
  it('limits the square arcade to the museum entrance',()=>{
    for(const north of [true,false]){
      let arches=0;
      abbeyWing(north,84,15,()=>0,(x,y,z)=>[x,y,z],ps=>{
        if(ps.length===17)arches++;
      });
      expect(arches).toBe(north?5:0);
    }
  });
  it('leaves open bays below canopies and grounds the supports',()=>{
    const list=Object.values(plans);
    expect(list.filter(p=>p.kind==='canopy')).toHaveLength(17);
    expect(list.filter(p=>p.kind==='glasshouse')).toHaveLength(6);
    expect(plans.osm_way_1120540577.kind).toBeUndefined();
    for(const fuel of [true,false]){
      const points:Point[]=[];
      canopy([[[0,0],[18,0],[18,7],[0,7]]],6,()=>1,pts=>{
        points.push(...pts);
        if(pts.some(v=>v[2]<5)){
          const x=pts.map(p=>p[0]);
          expect(Math.max(...x)-Math.min(...x)).toBeLessThan(4);
        }
      },fuel);
      expect(Math.min(...points.map(p=>p[2]))).toBeCloseTo(.88);
    }
  });
  it('keeps the reviewed window grids, door positions and rail indices consistent',()=>{
    const list=Object.values(plans).filter(p=>p.bays);
    expect(list.length).toBeGreaterThan(90);
    for(const p of list){
      expect(p.balconies?.every(i=>i>=0&&i<p.bays![1])).toBe(true);
      expect(p.door??0).toBeLessThan(p.bays![0]);
    }
  });
  it('renders translucent ghost paper without opaque depth silhouettes',()=>{
    const material=ghostPaper();
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.opacity).toBeGreaterThan(0);
    expect(material.opacity).toBeLessThan(.75);
    material.dispose();
  });
});
