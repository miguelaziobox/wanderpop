import {StreetIndex} from '@/world/streetIndex';
import type {WalkGraph} from '@/schemas/citySchema';
import type {LocalGeoProjection} from '@/geo/projections';

export const keys=['monastery','castle','apple','love','garden','night','bells','photo','streets','founding'] as const;
export type Stamp=typeof keys[number];
export const names:Record<Stamp,[string,string]>={
  founding:['Carta de Fundação','Founding Charter'],
  monastery:['O Mosteiro','The Monastery'],castle:['O Castelo','The Castle'],
  apple:['A Maçã Dourada','The Golden Apple'],love:['Pedro e Inês','Pedro & Inês'],
  garden:['Jardim Secreto','The Secret Garden'],night:['Explorador Noturno','Night Explorer'],
  bells:['Tocar os Sinos','Bell Ringer'],photo:['Fotógrafo','Photographer'],streets:['Explorador Local','Local Explorer']
};
export const storageKey='wanderpop:alcobaca:passport:v2';
export type Progress={stamps:Stamp[];streets:string[]};
export function restore(raw:string|null,legacy:string|null=null):Progress{
  try{
    const data=JSON.parse(raw??'null');
    const old=!raw&&JSON.parse(legacy??'null');
    const stamps=keys.filter(k=>Array.isArray(data?.stamps)?data.stamps.includes(k):
      Array.isArray(old)&&(k==='bells'||k==='castle')&&old.includes(k));
    const streets=[...new Set<string>(Array.isArray(data?.streets)?data.streets.filter((n:unknown)=>typeof n==='string'&&n.trim()):[])].slice(0,10);
    return {stamps,streets};
  }catch{return {stamps:[],streets:[]}}
}

export function visitStamp(x:number,y:number,zoom:number):Stamp|undefined{
  if(zoom<16.9)return;
  if(Math.hypot(x+126,y+41)<24)return 'monastery';
  if(Math.hypot(x+328,y-215)<42)return 'castle';
  if(Math.hypot(x-150,y-430)<56||Math.hypot(x-179,y-384)<32)return 'garden';
}

export function streetGuide(graph:WalkGraph,projection:LocalGeoProjection){
  const nodes=new Map(graph.nodes.map(n=>[n.id,projection.lonLatToLocal(n.lon,n.lat,0)]));
  const names:string[]=[];
  const segments: [{x:number;y:number},{x:number;y:number}][]=[];
  for(const e of graph.edges){
    const a=nodes.get(e.from),b=nodes.get(e.to),name=e.name?.trim().replace(/\s+/g,' ');
    if(!a||!b||!name||!/^(Rua|Travessa|Avenida|Estrada|Alameda|Calçada|Beco)\s/i.test(name))continue;
    names.push(name);segments.push([a,b]);
  }
  const index=new StreetIndex(segments);
  return {
    at(x:number,y:number){
      const hit=index.nearestSegment(x,y,13);
      return hit?names[hit.id]:undefined;
    },
    next(visited:string[]){
      let best=Infinity,point:{x:number;y:number}|undefined;
      segments.forEach(([a,b],i)=>{
        if(visited.includes(names[i]))return;
        const x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=x*x+y*y;
        if(d<best&&names[index.nearestSegment(x,y,2)?.id??-1]===names[i]){
          best=d;point={x,y};
        }
      });
      return point;
    }
  };
}
