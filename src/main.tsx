import {resolveRuntimeConfig} from './app/config';
import {prepareMap} from './app/startup';

const initial=prepareMap(resolveRuntimeConfig());
void import('./mount').then(({mount})=>mount(initial)).catch(error=>{
  console.error('[WanderPop] Startup failed',error);
  const panel=document.getElementById('wp-start');
  if(!panel)return;
  panel.querySelector('span')!.textContent=document.documentElement.lang==='en'
    ?'Could not load the map.':'Não foi possível carregar o mapa.';
  panel.querySelector('button')!.hidden=false;
});
