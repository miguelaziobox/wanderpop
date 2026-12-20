import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {LocalGeoProjection} from '@/geo/projections';
import type {BuildingRecord} from '@/schemas/citySchema';
import {blocks,districtBuildings,gafa} from '@/world/MarketDistrict';
import {fitOverview,fitStreetLot} from '@/world/StreetLots';
import {WalkSpace} from '@/world/WalkSpace';
import {CameraGuard} from '@/world/CameraGuard';
import {pedroPoint,pedroLots,pedroCars} from '@/world/PedroQuarter';
import {placeForBuilding} from '@/world/Places';

const read=(key:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+key+'.json','utf8'));
const projection=new LocalGeoProjection(read('manifest').mapOrigin);
const overview=read('overview');
fitOverview(overview);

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
