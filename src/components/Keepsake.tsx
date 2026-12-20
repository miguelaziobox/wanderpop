import {MapTools} from './FullscreenButton';
import {useEffect,useRef} from 'react';
import type {Map as CityMap} from 'maplibre-gl';

export function postcard(map:CityMap):Promise<string>{
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{map.off('render',capture);reject()},6000);
    function capture(){
      clearTimeout(timeout);
      try{
        const source=map.getCanvas(),card=document.createElement('canvas');
        const w=Math.min(source.width,1920),h=Math.round(w*source.height/source.width);
        const unit=Math.max(1,w/640),edge=Math.round(16*unit);
        card.width=w+2*edge;card.height=h+edge+Math.round(77*unit);
        const ctx=card.getContext('2d')!;
        ctx.fillStyle='#fff5dc';ctx.fillRect(0,0,card.width,card.height);
        ctx.drawImage(source,edge,edge,w,h);
        ctx.translate(edge,h+edge);
        ctx.fillStyle='#214839';ctx.font='italic bold '+24*unit+'px Georgia';
        ctx.fillText('Alcobaça, Portugal',0,36*unit,w*.62);
        ctx.fillStyle='#915331';ctx.font='bold '+12*unit+'px Georgia';ctx.textAlign='right';
        ctx.fillText('WanderPop',w,36*unit,w*.29);
        ctx.fillStyle='#665746';ctx.font=10*unit+'px sans-serif';ctx.textAlign='left';
        ctx.fillText('© OpenStreetMap contributors · openstreetmap.org/copyright',0,60*unit,w);
        resolve(card.toDataURL('image/png'));
      }catch(error){reject(error)}
    }
    map.once('render',capture);map.triggerRepaint();
  });
}

export function Keepsake({en,content,close}:{en:boolean;content:string;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  return <dialog className="wp-keepsake" aria-label={en?'Postcard':'Postal'} ref={dialog} onClose={close}>
    {content==='error'?<p>{en?'Could not capture the map. Try again.':'Não foi possível captar o mapa. Tenta novamente.'}</p>:<>
      <img src={content} alt={en?'My postcard of Alcobaça':'O meu postal de Alcobaça'}/>
      <a download="WanderPop-Alcobaca.png" href={content}>{en?'Save postcard':'Guardar postal'} ↓</a>
    </>}
    <button onClick={()=>dialog.current?.close()}>{en?'Close':'Fechar'}</button>
    <MapTools en={en}/>
  </dialog>
}
