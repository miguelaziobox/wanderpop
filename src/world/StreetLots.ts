import raw from './alcobacaSetbacks.json';
import {districtOverview} from './MarketDistrict';
import {streetRows} from './AlcobacaRows';
import type {BuildingRecord} from '@/schemas/citySchema';
import type {LocalGeoProjection} from '@/geo/projections';
import type {Rings} from './PaperFootprint';
import type {Frontage} from './Frontage';

type Cut={chunk:string;slot:number;shapes:Rings[];edges:number[]};
const lots={...raw} as unknown as Record<string,true|Cut>;
// The bridge decks are LiDAR returns, not buildings. Keep their road
// meshes and railings. The nearby house fits beside the north bank row.
const bridges=new Set(['lid_112','lid_208']);
export const bridgeReturn=(id:string)=>bridges.has(id);
const refits:Record<string,[number,number][]>={
  lid_185:[[380.08,-372.85],[376.91,-366.61],[371.92,-369.15],[375.09,-375.39]],
  osm_way_1119710863:[[371.21,-334.71],[374.85,-341.82],[388.69,-334.72],[385.06,-327.62]],
  osm_way_863622285:[[692.93,75.07],[697.45,88.24],[692.57,89.92],[688.08,76.89]],
  osm_way_863622286:[[700.84,75.07],[694.81,74.58],[695.16,70.18],[701.19,70.66]],
  osm_way_1120555582:[[804.35,542.55],[803.06,536.32],[809.44,535.26],[810.57,541.48]],
  ovt_4e1d95e722e1490db8c474131cf7ee4e:[[-194.03,1115.91],[-194.88,1119.03],[-201.53,1117.22],[-200.69,1114.11]]
};
// Keep the setback and overview in sync when a street survey splits a lot.
for(const [id,{outline,slot}] of Object.entries(streetRows)){
  if(slot>=0&&outline)refits[id]=outline;
}
for(const [id,ring] of Object.entries(refits)){
  const lot=lots[id];
  if(lot&&lot!==true)lots[id]={...lot,shapes:[[ring]],edges:ring.map((_,i)=>i)};
}
const key=Symbol('street lot');
type LotRecord=BuildingRecord & {[key]?:true|Cut};
export function streetLot(record:LotRecord){return record[key]}

export function fitStreetLot(b:BuildingRecord,projection:LocalGeoProjection):LotRecord{
  const lot=lots[b.id];
  if(!lot||bridgeReturn(b.id))return b;
  if(lot===true)return {...b,[key]:true};
  const footprint=lot.shapes[0].map(ring=>[...ring,ring[0]].map(([x,y]):[number,number]=>{
    const {lon,lat}=projection.localToLonLat(x,y);
    return [lon,lat];
  }));
  const ring=refits[b.id];
  if(!ring)return {...b,footprint,[key]:lot};
  const {lon,lat}=projection.localToLonLat(ring.reduce((s,p)=>s+p[0],0)/ring.length,ring.reduce((s,p)=>s+p[1],0)/ring.length);
  return {...b,footprint,centroid:[lon,lat],[key]:lot};
}

export function fitOverview(data:Record<string,[number,number,Rings][]>){
  districtOverview(data);
  for(const [id,lot] of Object.entries(lots)){
    if(lot===true)continue;
    const items=data[lot.chunk],item=items?.[lot.slot];
    if(!item)continue;
    if(bridgeReturn(id))continue;
    item[2]=lot.shapes[0];
    for(const shape of lot.shapes.slice(1))items.push([item[0],item[1],shape]);
  }
  for(const id of bridges){
    const lot=lots[id];
    if(lot&&lot!==true)data[lot.chunk]?.splice(lot.slot,1);
  }
}

export function fitFront(plan:Frontage|undefined,cut:Cut|undefined){
  if(!plan||!cut)return plan;
  const edge=(i:number)=>cut.edges[i]??-1;
  return {...plan,front:edge(plan.front),blind:plan.blind?.map(edge),
    rows:plan.rows&&Object.fromEntries(Object.entries(plan.rows).map(([i,v])=>[edge(+i),v]))};
}
