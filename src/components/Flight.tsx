import {useEffect,useRef,useState} from 'react';
import {maxLift,type BalloonFlight,type FlightKey} from '@/world/BalloonFlight';
import type {CityWorldLayer} from '@/world/CityWorld';
import {PadInputs} from './padInputs';
import {DriveGestures} from './driveGestures';
import {CameraAxes} from './CameraAxes';
import './flight.css';

const bindings:Record<string,FlightKey>={
  KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyE:'rise',KeyQ:'lower',
  ShiftLeft:'boost',ShiftRight:'boost'
};
function readings(f:BalloonFlight){
  return {height:Math.round(f.z-f.area.ground(f.x,f.y)),speed:Math.round(f.speed*3.6),
    bearing:Math.round(f.cameraBearing),lift:f.lift,edge:f.edge,airborne:f.airborne,linked:f.steeringByView};
}
export function Flight({world,flight,en,exit}:{world:CityWorldLayer;flight:BalloonFlight;en:boolean;exit:()=>void}){
  const inputs=useRef(new PadInputs<FlightKey>()).current;
  const gestures=useRef(new DriveGestures()).current;
  const [dash,setDash]=useState(()=>readings(flight));
  const close=useRef(exit);
  close.current=exit;
  useEffect(()=>{
    let frame=0,last=performance.now(),display=0;
    const clear=()=>{inputs.clear();gestures.clear();last=performance.now()};
    const key=(e:KeyboardEvent)=>{
      if(!bindings[e.code]&&e.code!=='Escape'&&e.code!=='KeyC'&&e.code!=='KeyV')return;
      e.preventDefault();e.stopPropagation();
      if(e.type==='keyup')inputs.delete(e.code);
      else if(e.code==='Escape')close.current();
      else if(e.code==='KeyC')flight.centerView();
      else if(e.code==='KeyV'){if(!e.repeat)flight.toggleSteering()}
      else inputs.set(e.code,bindings[e.code]);
    };
    const held=(action:FlightKey)=>inputs.has(action);
    const animate=(now:number)=>{
      if(!document.hidden){
        world.flightFrame((now-last)/1000,held);
        if(now-display>70){setDash(readings(flight));display=now}
      }
      last=now;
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
  },[world,flight,inputs,gestures]);
  const pad=(action:FlightKey,label:string,angle:number,shortcut:string)=>
    <button aria-label={label} title={label+' ('+shortcut+')'} {...inputs.pad(action)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" style={{transform:'rotate('+angle+'deg)'}}>
        <path d="M4 13 12 4 20 13M12 5V21"/>
      </svg>
      {action!=='left'&&action!=='right'&&<span>{label}</span>}
    </button>;
  const reset=en?'Reset camera (C)':'Repor câmara (C)';
  const boost=en?'Double speed (Shift)':'Velocidade dupla (Shift)';
  return <section className="wp-drive wp-flight" aria-label={en?'Balloon flight':'Voo de balão'}
    onPointerDown={e=>gestures.startView(e)} onPointerMove={e=>gestures.moveView(e,flight)}
    onPointerUp={e=>gestures.release(e.pointerId)} onPointerCancel={e=>gestures.release(e.pointerId)}
    onLostPointerCapture={e=>gestures.release(e.pointerId)}
    onWheel={e=>flight.adjustView(0,Math.exp(Math.sign(e.deltaY)*.08))} onContextMenu={e=>e.preventDefault()}>
    <header>
      <button onClick={exit} title="Esc" data-testid="land">↩ {en?'Return':'Voltar'}</button>
      <button className="flight-link" data-testid="steer-view" aria-pressed={dash.linked}
        title={en?'Turn the balloon with the camera (V)':'Rodar o balão com a câmara (V)'}
        onClick={()=>{flight.toggleSteering();setDash(readings(flight))}}>
        <span aria-hidden="true">{dash.linked?'✓':''}</span>{en?'Steer with view':'Guiar pela vista'}
      </button>
      <div className="flight-meter">
        <span>{en?'Height':'Altura'} <b>{dash.height} m</b></span>
        <span>{en?'Speed':'Velocidade'} <b>{dash.speed} km/h</b></span>
      </div>
      <button className="flight-compass" title={reset} aria-label={reset} onClick={()=>flight.centerView()}>
        <svg viewBox="0 0 64 64" style={{transform:'rotate('+-dash.bearing+'deg)'}}><path d="M32 15 39 33 32 30 25 33Z" fill="#c24923"/><path d="M32 49 39 31 32 34 25 31Z" fill="#204860"/>
          <text x="32" y="13" textAnchor="middle" fill="#943418">N</text>
          <path d="M4 32h7M53 32h7M32 53v7" stroke="#996430" strokeWidth="2"/>
        </svg>
      </button>
    </header>
    <CameraAxes en={en} adjust={(turn, tilt) => flight.adjustView(-turn * Math.PI / 180, 1, tilt)}/>
    <div className="flight-notice" role="status">{dash.edge?(en?'Terrain edge · Turn back':'Limite do terreno · Mude de direção'):
      !dash.airborne?(en?'Taking off from Monastery Square':'A descolar da Praça do Mosteiro'):''}</div>
    <div className="flight-course">
      {pad('forward',en?'Forward':'Avançar',0,'W / ↑')}
      {pad('left',en?'Turn left':'Virar à esquerda',-90,'A / ←')}
      {pad('right',en?'Turn right':'Virar à direita',90,'D / →')}
      {pad('back',en?'Back':'Recuar',180,'S / ↓')}
    </div>
    <div className="flight-help">{dash.linked?(en?'Drag to steer':'Arraste para guiar'):(en?'Drag to orbit':'Arraste para rodar a vista')}
      {en?' · ↑ Forward · ↓ Back · E/Q for height · Shift for 2×':' · ↑ Avançar · ↓ Recuar · E/Q para altura · Shift para 2×'}</div>
    <div className="flight-lift">
      <button className="flight-boost" data-testid="boost" title={boost} aria-label={boost}
        aria-pressed={flight.fast||inputs.has('boost')} onClick={()=>{flight.fast=!flight.fast;setDash(readings(flight))}}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 5 7 7-7 7m10-14 7 7-7 7"/></svg>2×
      </button>
      <div className="flight-gauge" aria-hidden="true"><i style={{height:dash.lift/maxLift*100+'%'}}/></div>
      {pad('rise',en?'Climb':'Subir',0,'E')}
      {pad('lower',en?'Descend':'Descer',180,'Q')}
    </div>
  </section>;
}
