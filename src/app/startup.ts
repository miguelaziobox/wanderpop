import {addPaperRelief,buildPaperMapStyle,regionalPaperStyle} from '@/geo/mapLayers';
import type {RuntimeConfig} from './config';

export async function fetchJson(url:string,label:string):Promise<unknown>{
  const res=await fetch(url);
  if(!res.ok)throw new Error(`${label} HTTP ${res.status} (${url})`);
  return res.json();
}

async function mapStyle(cityId:string,url:string){
  const style=buildPaperMapStyle(url);
  if(cityId!=='alcobaca')return style;
  if(url==='https://tiles.openfreemap.org/planet'){
    try{
      const res=await fetch(url,{signal:AbortSignal.timeout(1800)});
      if(!res.ok)throw new Error('Regional tile service unavailable');
      const meta=await res.json();
      if(!meta.tiles?.length)throw new Error('Missing tile URLs');
      style.sources.openmaptiles={type:'vector',tiles:meta.tiles,minzoom:meta.minzoom??0,maxzoom:meta.maxzoom??14,
        attribution:'© OpenStreetMap contributors · OpenFreeMap · OpenMapTiles'};
    }catch{
      const bundled=regionalPaperStyle();
      addPaperRelief(bundled,true);
      return bundled;
    }
  }
  addPaperRelief(style,false);
  return style;
}

// Start the two independent requests while React and MapLibre download.
// Capture manifest failures even if the UI hasn't mounted yet.
export function prepareMap({cityId,manifestUrl,vectorTileUrl}:Pick<RuntimeConfig,'cityId'|'manifestUrl'|'vectorTileUrl'>){
  return {
    cityId,
    manifest:fetchJson(manifestUrl,'Manifest').then(data=>({data}),error=>({error})),
    style:mapStyle(cityId,vectorTileUrl)
  };
}
export type MapStartup=ReturnType<typeof prepareMap>;
