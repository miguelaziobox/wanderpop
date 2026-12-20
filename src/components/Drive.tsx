import {Token} from './TravelBag';
import {DriveGestures} from './driveGestures';
import {PadInputs} from './padInputs';
import {useEffect,useRef,useState} from 'react';
import type {CityWorldLayer} from '@/world/CityWorld';
import {streetLabel,type Controls,type Driver} from '@/world/Driver';
import './drive.css';

const bindings:Record<string,keyof Controls>={
  KeyW:'gas',ArrowUp:'gas',KeyS:'reverse',ArrowDown:'reverse',KeyA:'left',ArrowLeft:'left',
  KeyD:'right',ArrowRight:'right',Space:'brake'
};
export function Drive({world,d,en,exit}:{world:CityWorldLayer;d:Driver;en:boolean;exit:()=>void}){
  const inputs=useRef(new PadInputs<keyof Controls|'horn'>());
  const street=()=>streetLabel(d,en);
  const [dash,setDash]=useState({speed:0,metres:0,name:street(),hit:''});
  const [inside,setInside]=useState(d.cockpit);
  const [hint,showHint]=useState(true);
  useEffect(()=>{
    const timer=setTimeout(()=>showHint(false),5200);
    return ()=>clearTimeout(timer);
  },[]);
  const wheel=useRef<SVGGElement>(null);
  const cursor=useRef<{x:number;y:number} | undefined>(undefined);
  const streetSign=useRef<HTMLOutputElement>(null);
  const gestures=useRef(new DriveGestures()).current;
  const horn=()=>world.surprises.cue('car');
  const clearInputs=()=>{inputs.current.clear();gestures.clear()};
  const switchCamera=()=>{clearInputs();d.centerView();d.cockpit=!d.cockpit;setInside(d.cockpit)};
  const close=useRef(exit);
  close.current=exit;
  const reset=()=>{
    clearInputs();d.centerView();
    d.spawn(d.x,d.y,d.heading+Math.PI);
  };
  useEffect(()=>{
    const held=inputs.current;
    const clear=()=>{clearInputs();last=performance.now()};
    const key=(e:KeyboardEvent)=>{
      if(!bindings[e.code]&&!['Escape','KeyR','KeyC','KeyH'].includes(e.code))return;
      e.preventDefault();e.stopPropagation();
      if(e.type==='keyup')held.delete(e.code);
      else if(e.code==='Escape')close.current();
      else if(e.code==='KeyH'){if(!e.repeat)horn()}
      else if(e.code==='KeyC'){if(!e.repeat)switchCamera()}
      else if(e.code==='KeyR'){if(!e.repeat)reset()}
      else held.set(e.code,bindings[e.code]);
    };
    let frame=0,last=performance.now(),display=0;
    const animate=(now:number)=>{
      if(document.hidden){clear();frame=requestAnimationFrame(animate);return}
      const keys:Controls={left:held.has('left'),right:held.has('right'),gas:held.has('gas'),
        steering:gestures.steering,reverse:held.has('reverse'),brake:held.has('brake')};
      world.driveFrame((now-last)/1000,keys);
      if(wheel.current)wheel.current.setAttribute('transform','rotate('+(gestures.steering===undefined?-d.steer*190:-gestures.steering*110)+')');
      last=now;
      if(now-display>90){
        display=now;
        const sign=streetSign.current,point=cursor.current;
        if(sign&&point){
          const name=world.drivingStreetAt(point.x,point.y);
          sign.hidden=!name;
          if(name){
            sign.textContent=name;
            sign.style.left=Math.max(6,Math.min(point.x-sign.offsetWidth/2,innerWidth-sign.offsetWidth-6))+'px';
            sign.style.top=(point.y<55?point.y+22:point.y-46)+'px';
          }
        }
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
  const pad=(action:keyof Controls,label:string,text:string)=><button aria-label={label} data-action={action}
    {...inputs.current.pad(action)}>
    <svg aria-hidden="true" viewBox="0 0 24 24">
      {action==='brake'?<path fill="currentColor" d="M7 2H17L22 7V17L17 22H7L2 17V7Z"/>:
        <path d="M12 21V3M4 11L12 3L20 11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>}
    </svg>
    {text}
  </button>;
  const notices:Record<string,string>=en?{traffic:'Traffic ahead',edge:'Road edge',wall:'Obstacle',person:'Pedestrian'}:
    {traffic:'Trânsito',edge:'Limite da estrada',wall:'Obstáculo',person:'Peão'};
  return <section className="wp-drive"
    onPointerDown={e=>{if(!inside)gestures.startView(e)}}
    onPointerMove={e=>{
      gestures.moveWheel(e);
      if(!inside)gestures.moveView(e,d);
      if(e.pointerType==='mouse'&&!e.buttons&&e.target===e.currentTarget){
        cursor.current={x:e.clientX,y:e.clientY};
      }else{
        cursor.current=undefined;
        if(streetSign.current)streetSign.current.hidden=true;
      }
    }}
    onPointerLeave={()=>{cursor.current=undefined;if(streetSign.current)streetSign.current.hidden=true}}
    onPointerUp={e=>gestures.release(e.pointerId)}
    onPointerCancel={e=>gestures.release(e.pointerId)}
    onLostPointerCapture={e=>gestures.release(e.pointerId)}
    onWheel={e=>{if(!inside)d.adjustView(0,Math.exp(Math.sign(e.deltaY)*.08))}} onContextMenu={e=>e.preventDefault()} aria-label={en?'Driving':'Condução'}>
    <output hidden ref={streetSign} className="drive-street-sign"/>
    {inside&&<div className="cockpit" aria-hidden="true">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none">
        <path d="M0 56Q500 -30 1000 56V220H0Z" fill={d.choice.color}/>
        <path d="M0 68Q500 5 1000 68V220H0Z" fill="#523b2b" stroke="#eabd7a" strokeWidth="8"/>
        <path d="M0 88Q500 25 1000 88V220H0Z" fill="#cf985b"/>
        <path d="M0 96Q500 38 1000 96M0 103Q500 45 1000 103" fill="none" stroke="#f7cf8e" strokeWidth="3"/>
      </svg>
    </div>}
    <div className="drive-top">
      <button onClick={exit} data-testid="park">✕ {en?'Exit':'Sair'}</button>
      <strong>{dash.name||'Alcobaça'}</strong>
      <button onClick={switchCamera} data-testid="camera" title="C" aria-label={inside?(en?'Chase':'Exterior'):(en?'Cockpit':'Interior')} aria-pressed={inside}>
        <Token icon="camera"/>
        {inside?(en?'Chase':'Exterior'):(en?'Cockpit':'Interior')}
      </button>
      <button onClick={reset} title="R">↶ {en?'Turn around':'Inverter'}</button>
    </div>
    <div className="drive-meter" data-testid="speed"><b>{dash.speed<0?'R ':''}{Math.abs(dash.speed)}</b> km/h <span>{dash.metres} m</span></div>
    {!inside&&hint&&!dash.hit&&<div className="orbit-tip">{en?'Drag to rotate · Pinch to zoom':'Arraste para rodar · Use dois dedos ou a roda para ampliar'}</div>}
    {dash.hit&&<div className="drive-hit">{notices[dash.hit]}</div>}
    <div className="drive-tools">
      {!inside&&<button onClick={()=>d.centerView()} title={en?'Reset camera':'Repor câmara'}>↺ 360°</button>}
    </div>
    <div className="drive-pads driver-seat">
      <div className="steering-column">
        <svg className="instruments" viewBox="155 49 252 136" aria-hidden="true">
        <rect x="163" y="56" width="238" height="122" rx="56" fill="#39352c" stroke="#ffe2a1" strokeWidth="7"/>
        {[228,334].map(x=><g key={x}>
          <circle cx={x} cy="117" r="45" fill="#1e4642" stroke="#fce8b6" strokeWidth="4"/>
          <circle cx={x} cy="117" r="36" stroke="#ffedc9" strokeWidth="6" fill="none" strokeDasharray="3 8"/>
          <path d={'M'+x+' 117v-32'} stroke="#fb6b36" strokeWidth="4" transform={'rotate('+(-125+Math.abs(dash.speed)*4.7)+' '+x+' 117)'}/>
        </g>)}
        </svg>
      <svg className="drive-wheel" viewBox="-110 -110 220 220" role="slider" aria-label={en?'Steering wheel':'Volante'}
        aria-valuemin={-110} aria-valuemax={110} aria-valuenow={Math.round(gestures.steering===undefined?-d.steer*190:-gestures.steering*110)} tabIndex={0}
        onPointerDown={e=>gestures.startWheel(e)}>
        <g ref={wheel}>
          <circle r="109" fill="transparent"/>
          <path d="M-94 -10Q0 2 94 -10L94 9Q11 6 12 95H-12Q-11 6 -94 9Z" fill="#deb070" stroke="#67442f" strokeWidth="4"/>
          <circle r="94" fill="none" stroke="#503428" strokeWidth="28"/>
          <circle r="94" fill="none" stroke="#9d5931" strokeWidth="20"/>
          <circle r="98" fill="none" stroke="#d88f50" strokeWidth="5"/>
          <path d="M0 -105V-83" stroke="#ffe5ab" strokeWidth="10"/>
        </g>
      </svg>
      <button className="drive-horn"
        {...inputs.current.pad('horn',horn)}
        onClick={e=>{if(e.detail===0)horn()}} aria-label={en?'Honk':'Buzinar'} title={en?'Honk (H)':'Buzinar (H)'}>
        <Token icon="sound"/>
      </button>
      </div>
      <div className="pedals">
        {pad('reverse',en?'Reverse':'Marcha atrás','R')}
        {pad('brake',en?'Brake':'Travar',en?'Brake':'Travar')}
        {pad('gas',en?'Accelerate':'Acelerar',en?'Go':'Avançar')}
      </div>
    </div>
  </section>;
}
