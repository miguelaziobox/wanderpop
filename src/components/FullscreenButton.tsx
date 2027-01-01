import {Token} from './TravelBag';
import {useEffect,useState,useRef} from 'react';
import './mapTools.css';

type WebkitDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};

function isFull(){
  return typeof document!=='undefined'&&Boolean(document.fullscreenElement||(document as WebkitDocument).webkitFullscreenElement);
}
export function FullscreenButton({en}:{en:boolean}){
  const [full,setFull]=useState(isFull);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const doc=document;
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
    const doc=document as WebkitDocument;
    const root=doc.documentElement as HTMLElement & {webkitRequestFullscreen?:()=>void};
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
    <button className="wp-fullscreen" data-testid="fullscreen" type="button" onClick={toggle} aria-label={label} title={label} aria-pressed={full}>
      <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={full?'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6':'M9 3H3v6m18 0V3h-6M3 15v6h6m6 0h6v-6'}/>
      </svg>
    </button>
    {failed&&<span className="wp-fullscreen-message" role="status">{en?'Full screen is unavailable in this browser.':'O ecrã inteiro está indisponível neste navegador.'}</span>}
  </>;
}

type Conditions={clouds:number;onClouds:(n:number)=>void;hour:number;onHour:(n:number)=>void};
function Weather({en,conditions:{clouds,onClouds,hour,onHour}}:{en:boolean;conditions:Conditions}){
  const [open,setOpen]=useState(false);
  const host=useRef<HTMLDivElement>(null);
  const label=en?'Weather':'Tempo';
  useEffect(()=>{
    if(!open)return;
    const dismiss=(e:Event)=>{if(!host.current?.contains(e.target as Node))setOpen(false)};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);host.current?.querySelector('button')?.focus()}};
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('focusin',dismiss);
    window.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('focusin',dismiss);
      window.removeEventListener('keydown',escape);
    };
  },[open]);
  const evening=hour>=19.75;
  const cover=en?'Cloud cover':'Nebulosidade';
  const time=en?'Time of day':'Hora do dia';
  const display=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round(hour%1*60)).padStart(2,'0');
  const light=evening?(en?'Daylight':'Dia'):(en?'Dusk':'Anoitecer');
  return <div ref={host}>
    <button className="wp-weather" type="button" aria-expanded={open} aria-label={label} title={label}
      data-testid="weather" onClick={()=>setOpen(!open)}><Token icon="weather"/></button>
    {open&&<div className="kit-sheet weather-sheet" role="group" aria-label={label}>
      <div className="kit-weather">
        <label title={cover} className="wp-sun wp-clouds">
          <strong>{cover}</strong>
          <input type="range" min="0" max="100" aria-label={cover} aria-valuetext={clouds+'%'} value={clouds}
            data-testid="clouds" onChange={e=>onClouds(Number(e.target.value))}/>
          <output>{clouds}%</output>
        </label>
        <label className="wp-sun" title={time}><strong>{time}</strong>
          <input type="range" min="6" max="22" step=".25" aria-label={time} aria-valuetext={display} value={hour}
            data-testid="hour" onChange={e=>onHour(Number(e.target.value))}/>
          <output>{display}</output>
        </label>
        <button onClick={()=>onHour(evening?14:21)} data-testid="light"><Token icon="weather"/>{light}</button>
      </div>
    </div>}
  </div>;
}

export function MapTools({en,hints=false,toggle,conditions,onLanguage}:{en:boolean;conditions?:Conditions;onLanguage?:()=>void;hints?:boolean;toggle?:()=>void}){
  const label=hints?(en?'Hide hints':'Ocultar pistas'):(en?'Show hints':'Mostrar pistas');
  return <div className="wp-map-tools" role="group" aria-label={en?'Display':'Visualização'}>
    {onLanguage&&<button className="wp-lang" type="button" onClick={onLanguage} data-testid="language"
      aria-label={en?'Português':'English'} title={en?'Português':'English'}>{en?'PT':'EN'}</button>}
    {conditions&&<Weather en={en} conditions={conditions}/>}
    {toggle&&<button className="wp-show-hints" type="button" aria-pressed={hints} onClick={toggle}
      data-testid="hints" aria-label={label} title={label}>
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M12 5h8v11h6L16 28 6 16h6Z" fill="#ffb535" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"/>
        <path d="M16 7h2v11h4l-6 7Z" fill="#d55a24"/>
        <path d="M5 4v6M2 7h6m18-4v8m-4-4h8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
      </svg>
      <span>{en?'Hints':'Pistas'}</span>
    </button>}
    <FullscreenButton en={en}/>
  </div>;
}
