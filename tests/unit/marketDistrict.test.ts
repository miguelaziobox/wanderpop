import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {LocalGeoProjection} from '@/geo/projections';
import type {BuildingRecord} from '@/schemas/citySchema';
import {blocks,districtBuildings,gafa} from '@/world/MarketDistrict';
import {streetRows,northRow,southRow,riverHall,bombarda,combatentesPoint} from '@/world/AlcobacaRows';
import {rowDetails} from '@/world/RowDetails';
import {Cards} from '@/world/CardModel';
import {fitOverview,fitStreetLot} from '@/world/StreetLots';
import {WalkSpace} from '@/world/WalkSpace';
import {CameraGuard} from '@/world/CameraGuard';
import {pedroPoint,pedroLots,pedroCars} from '@/world/PedroQuarter';
import {placeForBuilding} from '@/world/Places';

const read=(key:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+key+'.json','utf8'));
const projection=new LocalGeoProjection(read('manifest').mapOrigin);
const overview=read('overview');
fitOverview(overview);

it('preserves both Vieira parcels when stepping down from the bridge to the workshops',()=>{
  const raw=JSON.parse(readFileSync('src/world/alcobacaSetbacks.json','utf8'));
  const area=(ring:number[][])=>ring.reduce((sum,[x,y],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    return sum+(x*v-y*u)/2;
  },0);
  for(const ids of [[northRow,'vieira_mint','vieira_bridge'],[riverHall,'vieira_rose']]){
    const total=ids.reduce((sum,id)=>sum+area(streetRows[id].outline!),0);
    expect(Math.abs(total-area(raw[ids[0]].shapes[0][0]))).toBeLessThan(.1);
  }
  expect([northRow,southRow,'vieira_mint','vieira_bridge'].map(id=>blocks[id].plan.floors)).toEqual([1,1,3,4]);
  expect(Object.values(overview).flat()).toHaveLength(2259);
});

it('fills the four Combatentes lots without blocking the pavement or duplicating the station name',()=>{
  const records=districtBuildings(read('chunks/c_2_1').buildings,projection);
  const row=records.filter(b=>b.id.startsWith('combatentes_'));
  expect(row.map(b=>b.floors)).toEqual([5,4,4,5]);
  expect(row.every(b=>!b.name)).toBe(true);
  const space=new WalkSpace();
  space.buildings(overview);
  for(const u of [12,29,46,61])expect(space.clear(...combatentesPoint(u,13),.4)).toBe(false);
  expect(space.freeLine(combatentesPoint(4,4.5),combatentesPoint(68,4.5),.7)).toBe(true);
});

it('fits the five Bombarda facades along their surveyed street edges on a slope',()=>{
  const {chunk,slot,plan}=streetRows[bombarda];
  const ring:[number,number][]=overview[chunk][slot][2][0];
  const sides:number[]=[];
  rowDetails(bombarda,i=>{
    sides.push(i);
    const [x,y]=ring[i],[u,v]=ring[i+1],w=Math.hypot(u-x,v-y);
    const m=new Cards(points=>{
      for(const [x,y,z] of points){
        if(!Number.isFinite(x+y+z)||Math.abs(x)>w/2+.1||y<-.46)throw Error('Panel outside Bombarda lot');
      }
    });
    return {m,w,h:8,ground:x=>x*.06};
  },'#b75436');
  expect(sides).toEqual([2,3,4,5,6]);
  expect(plan.blind).toEqual(sides);
});

it('keeps the raised workshop crests on the facade and uses all three Castelo wall runs',()=>{
  for(const id of [northRow,southRow,'lid_78']){
    const sides=new Set<number>(),height=blocks[id].height;
    let high=0,faces=0;
    const m=new Cards(points=>{
      faces++;
      for(const [x,y,z] of points){
        if(!Number.isFinite(x+y+z)||y<-.51)throw Error('Invalid street detail '+id);
        high=Math.max(high,z);
      }
    });
    rowDetails(id,side=>{
      sides.add(side);
      return {m,w:id==='lid_78'?25:55,h:height,ground:x=>x*.013};
    },'#b75436');
    expect(faces).toBeGreaterThan(100);
    expect([...sides]).toEqual(id==='lid_78'?[3,4,6]:[blocks[id].plan.front]);
    if(id!=='lid_78')expect(high-height).toBeCloseTo(.92);
  }
});

it('matches street and overview shapes and heights, including the split market parcel',()=>{
  const found=new Set<string>();
  for(const chunk of new Set(Object.values(blocks).map(b=>b.chunk))){
    const source:BuildingRecord[]=read('chunks/'+chunk).buildings;
    const lots=source.map(b=>fitStreetLot(b,projection));
    for(const record of districtBuildings(lots,projection)){
      const block=blocks[record.id];
      if(!block)continue;
      const {slot,outline,plan}=block;
      expect(found.has(record.id)).toBe(false);
      found.add(record.id);
      const ring=record.footprint[0].map(([lon,lat])=>projection.lonLatToLocal(lon,lat));
      expect(plan.front).toBeLessThan(ring.length);
      if(outline)expect(record.areaM2).toBeGreaterThan(0);
      if(slot>=0)expect(source[slot].id).toBe(record.id);
      const [height,base,[points]]=slot<0?overview[chunk].find((item:any)=>item[2][0]===outline):overview[chunk][slot];
      expect(record.minHeightM??0).toBe(base);
      expect(record.heightM).toBe(height);
      expect(record.floors).toBe(plan.floors);
      for(const [i,[x,y]] of points.entries()){
        expect(Math.hypot(x-ring[i].x,y-ring[i].y)).toBeLessThan(.08);
      }
    }
  }
  expect(found.size).toBe(Object.keys(blocks).length);
});

it('keeps the D. Pedro I courtyard accessible under the residential link and along both sides',()=>{
  const space=new WalkSpace();
  space.buildings(overview);
  expect(Object.keys(pedroLots)).toHaveLength(5);
  for(const u of [-15,14])for(const v of [-20,0,30])expect(space.clear(...pedroPoint(u,v),.4)).toBe(false);
  for(const [x,y] of pedroCars)expect(space.clear(x,y,1.3)).toBe(true);
  expect(space.freeLine(pedroPoint(-.75,-42),pedroPoint(-.75,41),.7)).toBe(true);
  for(const u of [-39.6,32.2])expect(space.freeLine(pedroPoint(u,-25),pedroPoint(u,37),1.2)).toBe(true);
  const guard=new CameraGuard(overview,()=>12);
  const [x,y]=pedroPoint(-.75,-24);
  expect(guard.clear({x,y,z:13.8},.23)).toBe(true);
  expect(guard.clear({x,y,z:19},.23)).toBe(false);
});

it('keeps the Camões bend clear, with the missing villa inside its own plot',()=>{
  const space=new WalkSpace();
  space.buildings(overview);
  expect(Object.values(blocks).filter(b=>b.garden)).toHaveLength(8);
  expect(space.clear(37,582,.4)).toBe(false);
  for(const [x,y] of [[15,597],[19,579],[27,566],[40,544],[61,533],[151,527],[206,523]])
    expect(space.clear(x,y,1.3)).toBe(true);
});

it('leaves the low shop row beside the market and removes the spike over Gafa',()=>{
  expect(overview.c_1_2[1][0]).toBeLessThan(7);
  expect(blocks.brilhante_rear.height).toBeGreaterThan(20);
  expect(placeForBuilding(gafa)?.name).toContain('Gafa');
  expect(Math.min(...blocks.lid_67.outline!.map(p=>p[0]))).toBeGreaterThan(269);
});
