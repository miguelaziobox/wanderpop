import {PadInputs} from './padInputs';
import {useEffect,useRef,useState} from 'react';
import type {CityWorldLayer} from '@/world/CityWorld';
import type {Controls,Driver} from '@/world/Driver';
import './drive.css';

const bindings:Record<string,keyof Controls>={
  KeyW:'gas',ArrowUp:'gas',KeyS:'reverse',ArrowDown:'reverse',KeyA:'left',ArrowLeft:'left',
  KeyD:'right',ArrowRight:'right',Space:'brake'
};
export function Drive({world,d,en,exit}:{world:CityWorldLayer;d:Driver;en:boolean;exit:()=>void}){
  const inputs=useRef(new PadInputs<keyof Controls>());
  const street=()=>d.roadName||(d.nearbyStreet?(en?'Near · ':'Perto de · ')+d.nearbyStreet:en?'Unnamed road':'Via sem nome');
  const [dash,setDash]=useState({speed:0,metres:0,name:street(),hit:''});
  const [inside,setInside]=useState(d.cockpit);
  const wheel=useRef<SVGGElement>(null);
  const switchCamera=()=>{d.cockpit=!d.cockpit;setInside(d.cockpit)};
  const close=useRef(exit);
  close.current=exit;
  const reset=()=>{
    inputs.current.clear();
    d.spawn(d.x,d.y,d.heading+Math.PI);
  };
  useEffect(()=>{
    const held=inputs.current;
    const clear=()=>{held.clear();last=performance.now()};
    const key=(e:KeyboardEvent)=>{
      if(!bindings[e.code]&&!['Escape','KeyR','KeyC'].includes(e.code))return;
      e.preventDefault();e.stopPropagation();
      if(e.type==='keyup')held.delete(e.code);
      else if(e.code==='Escape')close.current();
      else if(e.code==='KeyC'){if(!e.repeat)switchCamera()}
      else if(e.code==='KeyR'){if(!e.repeat)reset()}
      else held.set(e.code,bindings[e.code]);
    };
    let frame=0,last=performance.now(),display=0;
    const animate=(now:number)=>{
      if(document.hidden){clear();frame=requestAnimationFrame(animate);return}
      const keys:Controls={left:held.has('left'),right:held.has('right'),gas:held.has('gas'),
        reverse:held.has('reverse'),brake:held.has('brake')};
      world.driveFrame((now-last)/1000,keys);
      if(wheel.current)wheel.current.setAttribute('transform','rotate('+(-d.steer*195)+' 280 190)');
      last=now;
      if(now-display>90){
        display=now;
        setDash({speed:Math.round(d.v*3.6),metres:Math.floor(d.distance),name:street(),hit:d.contact});
      }
      frame=requestAnimationFrame(animate);
    };
    frame=requestAnimationFrame(animate);
    window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
    window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
    return ()=>{
      cancelAnimationFrame(frame);clear();
      window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);
      window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);
    };
  },[world,d]);
  const pad=(action:keyof Controls,label:string,icon:string)=><button aria-label={label} data-action={action}
    {...inputs.current.pad(action)}>{icon}</button>;
  const notices:Record<string,string>=en?{traffic:'Traffic ahead',edge:'Road edge',wall:'Obstacle',person:'Pedestrian'}:
    {traffic:'Trânsito',edge:'Limite da estrada',wall:'Obstáculo',person:'Peão'};
  return <section className="wp-drive" onContextMenu={e=>e.preventDefault()} aria-label={en?'Driving':'Condução'}>
    {inside&&<div className="cockpit" aria-hidden="true">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none">
        <path d="M0 56Q500 -30 1000 56V220H0Z" fill={d.choice.color}/>
        <path d="M0 68Q500 5 1000 68V220H0Z" fill="#523b2b" stroke="#eabd7a" strokeWidth="8"/>
        <path d="M0 88Q500 25 1000 88V220H0Z" fill="#cf985b"/>
        <path d="M0 96Q500 38 1000 96M0 103Q500 45 1000 103" fill="none" stroke="#f7cf8e" strokeWidth="3"/>
        <rect x="163" y="56" width="238" height="122" rx="56" fill="#39352c" stroke="#ffe2a1" strokeWidth="7"/>
        {[228,334].map(x=><g key={x}>
          <circle cx={x} cy="117" r="45" fill="#1e4642" stroke="#fce8b6" strokeWidth="4"/>
          <circle cx={x} cy="117" r="36" stroke="#ffedc9" strokeWidth="6" fill="none" strokeDasharray="3 8"/>
          <path d={'M'+x+' 117v-32'} stroke="#fb6b36" strokeWidth="4" transform={'rotate('+(-125+Math.abs(dash.speed)*4.7)+' '+x+' 117)'}/>
        </g>)}
        <g ref={wheel}>
          <circle cx="280" cy="190" r="148" fill="none" stroke="#67442f" strokeWidth="29"/>
          <circle cx="280" cy="190" r="149" fill="none" stroke="#ad7441" strokeWidth="16"/>
          <path d="M132 190H428M280 190V340" stroke="#efca90" strokeWidth="22"/>
          <circle cx="280" cy="190" r="37" fill="#28554c" stroke="#f0c98e" strokeWidth="7"/>
          <path d="M260 180l10 23 10-17 10 17 10-23" stroke="#ffe5b1" fill="none" strokeWidth="5"/>
        </g>
      </svg>
    </div>}
    <div className="drive-top">
      <button onClick={exit} data-testid="park">✕ {en?'Exit':'Sair'}</button>
      <strong>{dash.name||'Alcobaça'}</strong>
      <button onClick={switchCamera} data-testid="camera" title="C" aria-pressed={inside}>{inside?(en?'Chase':'Exterior'):(en?'Cockpit':'Interior')}</button>
      <button onClick={reset} title="R">↶ {en?'Turn around':'Inverter'}</button>
    </div>
    <div className="drive-meter" data-testid="speed"><b>{dash.speed<0?'R ':''}{Math.abs(dash.speed)}</b> km/h <span>{dash.metres} m</span></div>
    {dash.hit&&<div className="drive-hit">{notices[dash.hit]}</div>}
    <div className="drive-pads">
      <div>{pad('left',en?'Left':'Esquerda','←')}{pad('right',en?'Right':'Direita','→')}</div>
      <small>WASD / ↑ ↓ ← →  ·  {en?'Space to brake':'Espaço para travar'}  ·  {en?'C for camera':'C para câmara'}  ·  Esc</small>
      <div>{pad('brake',en?'Brake':'Travar','Ⅱ')}{pad('reverse',en?'Reverse':'Marcha atrás','↓')}{pad('gas',en?'Accelerate':'Acelerar','↑')}</div>
    </div>
  </section>;
}
