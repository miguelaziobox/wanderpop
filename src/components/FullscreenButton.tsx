import {useEffect,useState} from 'react';

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};

export function FullscreenButton({en}:{en:boolean}){
  const doc=document as WebkitDocument;
  const root=doc.documentElement as HTMLElement & {webkitRequestFullscreen?:()=>void};
  const isFull=()=>Boolean(doc.fullscreenElement||doc.webkitFullscreenElement);
  const [full,setFull]=useState(isFull);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const sync=()=>{setFull(isFull());setFailed(false)};
    const error=()=>setFailed(true);
    doc.addEventListener('fullscreenchange',sync);
    doc.addEventListener('webkitfullscreenchange',sync);
    doc.addEventListener('fullscreenerror',error);
    return ()=>{
      doc.removeEventListener('fullscreenchange',sync);
      doc.removeEventListener('webkitfullscreenchange',sync);
      doc.removeEventListener('fullscreenerror',error);
    };
  },[]);
  useEffect(()=>{
    if(!failed)return;
    const timer=setTimeout(()=>setFailed(false),4000);
    return ()=>clearTimeout(timer);
  },[failed]);
  async function toggle(){
    try{
      if(doc.fullscreenElement)await doc.exitFullscreen();
      else if(doc.webkitFullscreenElement)doc.webkitExitFullscreen?.();
      else if(doc.fullscreenEnabled)await root.requestFullscreen({navigationUI:'hide'});
      else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen();
      else setFailed(true);
    }catch{setFailed(true)}
  }
  const label=full?(en?'Exit full screen':'Sair do ecrã inteiro'):(en?'Full screen':'Ecrã inteiro');
  return <>
    <button className="wp-chip-btn wp-fullscreen" type="button" onClick={toggle} aria-label={label} title={label} aria-pressed={full}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={full?'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6':'M9 3H3v6m18 0V3h-6M3 15v6h6m6 0h6v-6'}/>
      </svg>
    </button>
    {failed&&<span className="wp-fullscreen-message" role="status">{en?'Full screen is unavailable in this browser.':'O ecrã inteiro está indisponível neste navegador.'}</span>}
  </>;
}
