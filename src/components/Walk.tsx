import {useEffect,useRef,useState} from 'react';
import {Token} from './TravelBag';
import {PadInputs} from './padInputs';
import {views,paces,type FootTour,type WalkKeys,type WalkView} from '@/world/FootTour';
import type {CityWorldLayer} from '@/world/CityWorld';
import './walk.css';

const bindings:Record<string,keyof WalkKeys>={
  KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'
};
const icons={
  behind:'M2 14l10-6 10 6-10 6zM2 10l10-6 10 6M12 12v4',
  front:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M9 10h.2m5.6 0h.2M9 14q3 4 6 0',
  eyes:'M2 12Q12-2 22 12Q12 26 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
};

export function Walk({world,tour,en,exit,enter}:{world:CityWorldLayer;tour:FootTour;en:boolean;exit:()=>void;enter?:()=>void}){
  const [atDoor,setAtDoor]=useState(false);
  const pointer=useRef<{id:number;x:number;y:number}|null>(null);
  const inputs=useRef(new PadInputs<keyof WalkKeys>());
  const [view,setView]=useState(tour.view),[pace,setPace]=useState(tour.pace);
  const [metres,setMetres]=useState(0);
  const auto=useRef(false);
  const [cruise,setCruise]=useState(false);
  const continuous=(on:boolean)=>{auto.current=on;setCruise(on)};
  const camera=(v:WalkView)=>{tour.view=v;setView(v)};
  const speed=(i:number)=>{tour.pace=i;setPace(i)};
  const close=useRef(exit);
  close.current=exit;
  useEffect(()=>{
    const held=inputs.current;
    let frame=0,last=performance.now(),displayed=0;
    const clear=()=>{pointer.current=null;held.clear();continuous(false);last=performance.now()};
    const key=(e:KeyboardEvent)=>{
      const action=bindings[e.code];
      if(!action&&!['Escape','KeyC','Digit1','Digit2','Digit3','KeyR'].includes(e.code))return;
      if(e.type==="keydown"&&(e.metaKey||e.ctrlKey||e.altKey))return;
      e.preventDefault();e.stopPropagation();
      if(e.type==='keyup')held.delete(e.code);
      else if(action){
        if(action==='back'||action==='forward')continuous(false);
        held.set(e.code,action);
      }else if(!e.repeat){
        if(e.code==='Escape')close.current();
        else if(e.code==='KeyC')camera(views[(views.indexOf(tour.view)+1)%views.length]);
        else if(e.code==='KeyR')continuous(!auto.current);
        else speed(Number(e.code.slice(-1))-1);
      }
    };
    const animate=(now:number)=>{
      if(!document.hidden){
        if(held.has('back')||held.has('forward')){
          if(auto.current)continuous(false);
        }
        world.tourFrame((now-last)/1000,{forward:auto.current||held.has('forward'),back:held.has('back'),
          left:held.has('left'),right:held.has('right')});
        if(auto.current&&tour.blocked)continuous(false);
        if(enter)setAtDoor(Math.hypot(tour.x+124,tour.y+42)<12);
        const metres=Math.floor(tour.distance);
        if(metres!==displayed){displayed=metres;setMetres(metres)}
      }
      last=now;
      frame=requestAnimationFrame(animate);
    };
    frame=requestAnimationFrame(animate);
    window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
    window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
    return ()=>{
      cancelAnimationFrame(frame);held.clear();
      window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);
      window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);
    };
  },[world,tour]);
  const labels=en?['Behind','Front','Eyes']:['Atrás','Frente','Olhos'];
  const speeds=en?['Slow','Normal','Fast']:['Devagar','Normal','Rápido'];
  const pad=(action:keyof WalkKeys,label:string,icon:string)=><button aria-label={label}
    {...inputs.current.pad(action)}>{icon}</button>;
  return <section className="wp-drive wp-walk" aria-label={en?'Free walk':'Passeio a pé'} onContextMenu={e=>e.preventDefault()}
    onPointerDown={e=>{
      if(e.target!==e.currentTarget||pointer.current||e.button!==0)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};
    }}
    onPointerMove={e=>{
      const p=pointer.current;
      if(p?.id!==e.pointerId)return;
      const gain=120/Math.min(640,e.currentTarget.clientWidth);
      tour.look((e.clientX-p.x)*gain,(p.y-e.clientY)*gain);
      p.x=e.clientX;p.y=e.clientY;
    }}
    onLostPointerCapture={e=>{if(pointer.current?.id===e.pointerId)pointer.current=null}}>
    {atDoor&&<button className="abbey-enter" onClick={enter}><Token icon="door"/> {en?'Enter monastery':'Entrar no Mosteiro'}</button>}
    <div className="walk-top">
      <button onClick={exit} title="Esc" data-testid="walk-exit">✕ {en?'Exit':'Sair'}</button>
      <div className="walk-options" role="group" aria-label={en?'Camera':'Câmara'}>
        {views.map((v,i)=><button key={v} data-testid={'walk-'+v} aria-pressed={view===v} onClick={()=>camera(v)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[v]}/></svg>{labels[i]}
        </button>)}
      </div>
      <output>{metres} m</output>
    </div>
    <div className="drive-pads">
      <div>{pad('left',en?'Turn left':'Virar à esquerda','↶')}{pad('right',en?'Turn right':'Virar à direita','↷')}</div>
      <div className="walk-center">
        <div className="walk-options" role="group" aria-label={en?'Pace':'Ritmo'}>
          {paces.map((v,i)=><button key={v} data-testid={'pace-'+i} aria-pressed={pace===i}
            onClick={()=>speed(i)}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              {paces.slice(0,i+1).map((pace,j)=><path key={pace} transform={'translate('+(j-i/2)*7+' 0)'} d="M10 6L15 12L10 18"/>)}
            </svg>{speeds[i]}
          </button>)}
        </div>
        <span>WASD / ↑ ↓ ← →  ·  C {en?'camera':'câmara'}  ·  1–3 {en?'pace':'ritmo'}  ·  R auto  ·  {en?'Drag to look':'Arraste para olhar'}</span>
      </div>
      <div>
        <button className="walk-auto" aria-pressed={cruise} title={en?'Continuous walk':'Passo contínuo'}
          onClick={()=>continuous(!auto.current)}><b aria-hidden="true">{cruise?'■':'▶'}</b>{cruise?(en?'Stop':'Parar'):'Auto'}</button>
        {pad('back',en?'Back':'Recuar','↓')}{pad('forward',en?'Forward':'Avançar','↑')}
      </div>
    </div>
  </section>;
}
