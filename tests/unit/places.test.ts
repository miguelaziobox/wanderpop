import {it,expect} from 'vitest';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {places,placeForBuilding,placeByKey,gardenHit} from '@/world/Places';
import {retail,store} from '@/world/Retail';
import {isCampus} from '@/world/Campuses';
import localStories from '@/components/localStories.json';
import {fitStreetLot,fitFront,streetLot} from '@/world/StreetLots';
import {LocalGeoProjection} from '@/geo/projections';
import type {BuildingRecord} from '@/schemas/citySchema';
const root='public/city-data/alcobaca/';
const read=(file:string)=>JSON.parse(readFileSync(root+file,'utf8'));
const records:BuildingRecord[]=readdirSync(root+'chunks').filter(f=>f.endsWith('.json')).flatMap(f=>read('chunks/'+f).buildings);

it('resolves interactive buildings and campuses to named places',()=>{
  const existing=new Set(records.map(b=>b.id));
  for(const p of places){
    expect(placeByKey(p.key)).toBe(p);
    for(const id of p.ids){
      expect(existing.has(id),id).toBe(true);
      expect(placeForBuilding(id)).toBe(p);
    }
  }
  for(const {id} of records)if(isCampus(id))expect(placeForBuilding(id),id).toBeDefined();
  expect(placeForBuilding('ordinary')).toBeUndefined();
  expect(gardenHit(placeByKey('garden')!)).toBe(true);
  expect(gardenHit(placeByKey('hall')!)).toBe(false);
});
it('provides paired narrations for each local story page',()=>{
  const keys=places.filter(p=>p.group===0&&!['abbey','garden'].includes(p.key)).map(p=>p.key);
  expect(keys.sort()).toEqual(Object.keys(localStories).sort());
  for(const [key,pages] of Object.entries(localStories)){
    expect(pages).toHaveLength(3);
    pages.forEach((texts,i)=>{
      expect(texts.filter(Boolean)).toHaveLength(4);
      for(const lang of ['pt','en'])expect(statSync('public/stories/places/'+key+'-'+lang+'-'+i+'.mp3').size).toBeGreaterThan(10000);
    });
  }
});
it('adds glass and lettering on each corrected retail footprint',()=>{
  const proj=new LocalGeoProjection(read('manifest.json').mapOrigin);
  const fronts=read('frontages.json');
  for(const [id,shop] of Object.entries(retail)){
    expect(placeForBuilding(id)?.group).toBe(4);
    const b=fitStreetLot(records.find(b=>b.id===id)!,proj);
    const lot=streetLot(b),front=fitFront(fronts[id],lot===true?undefined:lot);
    const colors=new Set<string>();
    const points:number[]=[];
    store(shop,b.footprint.map(r=>(lot&&lot!==true?r.slice(0,-1):r).map(([lon,lat])=>{
      const {x,y}=proj.lonLatToLocal(lon,lat,0);
      return [x,y];
    })),-.16,shop.height??15,()=>0,(ps,col)=>{colors.add(col);points.push(...ps.flat())},front?.front);
    expect(points.every(Number.isFinite)).toBe(true);
    for(const color of ['#496271',shop.band,'#ffedcd'])expect(colors.has(color),id).toBe(true);
  }
});
