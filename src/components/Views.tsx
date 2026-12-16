import {places,groups,type Place} from '@/world/Places';
import { useState, useRef, useEffect } from 'react';

export const views = [
  ['Portugal','Portugal',-8.12,39.58,6.1,0,0],
  ['Oeste','Oeste',-8.995,39.525,10.6,0,0],
  ['Alcobaça','Alcobaça',-8.979,39.548,16.32,38,12],
  ['Mosteiro','Monastery',-8.9798978,39.5482257,18.89,60,85],
  ['Câmara Municipal','Town Hall',-8.97651,39.55237,19.5,56,-14],
  ['Ruas do centro','Old town streets',-8.98087,39.54886,19.87,58,-26],
  ['Igreja da Conceição','Conceição Church',-8.978313,39.551113,20.05,56,4],
  ['Igreja da Misericórdia','Misericórdia Church',-8.980219,39.550307,20.18,38,-62],
  ['Capela do Desterro','Desterro Chapel',-8.978558,39.547856,19.55,53,162],
  ['Castelo de Alcobaça','Castle ruins',-8.982414,39.55049,18.68,49,-32],
  ['Jardim da Câmara','Town Hall gardens',-8.9769,39.55245,18.1,49,-18],
  ['Estádio Municipal','Municipal Stadium',-8.972982,39.5528,17.47,44,17],
  ['Clube de Ténis','Tennis Club',-8.97747,39.552016,19.05,48,-6],
  ['Jardim do Amor','Garden of Love',-8.97915,39.55067,19.32,51,18],
  ['Praça 25 de Abril','Monastery Square',-8.98028,39.548247,18.62,53,72],
  ['São Bernardo','Saint Bernard',-8.973478,39.54426,20,51,14],
  ['Mercado Municipal','Municipal Market',-8.977684,39.551258,19.86,47,105],
  ['Tribunal','Courthouse',-8.974704,39.552315,19.43,58,66],
  ['Fachadas da praça','Square façades',-8.9800492,39.5493216,19.5,56,11],
  ['Palacete Rino','Rino Palace',-8.9769621,39.5495193,19.69,57,-12],
  ['Claustro de D. Dinis','Cloister of King Dinis',-8.9795716,39.5485581,19.12,51,60],
  ['Escadaria da ala norte','North wing steps',-8.9800026,39.5490162,19.85,59,64],
  ['Rotunda do Palacete','Palace roundabout',-8.9765311,39.5489893,19.24,56,-23],
  ['Rotunda da Câmara','Town Hall roundabout',-8.976333,39.5519627,18.86,55,-24],
  ['Rotunda do repuxo','Fountain roundabout',-8.973106,39.550247,19.59,58,4],
  ['Praceta da Guiné','Praceta da Guiné',-8.976030,39.5450097,18.9,57,32],
  ['Rua Assunção Correia','Rua Assunção Correia',-8.962784,39.550148,18.5,53,38],
  ['Esplanada do Artur','Artur’s garden café',-8.976671,39.552099,20.05,55,-12],
  ['Portão do Palacete','Palace gate',-8.976836,39.549160,20.2,57,-51],
  ['Passeio da praça','Square walk',-8.980364,39.54898,19.85,56,61],
  ['Piscinas Municipais','Municipal pools',-8.975527,39.55411,19.2,53,-7],
  ['Pavilhão Gimnodesportivo','Municipal sports hall',-8.97586,39.554565,19.03,54,46],
  ['Escola Frei Estêvão Martins','Frei Estêvão Martins School',-8.9771,39.55412,18.05,46,-12],
  ['Escola D. Pedro I','D. Pedro I School',-8.970176,39.551567,17.92,44,-18],
  ['Centro Escolar de Alcobaça','Alcobaça School Centre',-8.97278,39.548594,18.46,51,54],
  ['Escola D. Inês de Castro','D. Inês de Castro School',-8.972233,39.541345,17.75,41,-11],
  ['Escola Profissional de Cister','Cister Agricultural School',-8.971128,39.542173,18.19,48,-32],
  ['Escola Adães Bermudes','Adães Bermudes School',-8.973408,39.551308,19.64,29,25],
  ['Portal do Mosteiro','Monastery entrance',-8.98009,39.54822,21,82,85],
  ['Praça ao nível da rua','Square at street level',-8.98039,39.54898,21.45,84,-128],
  ['Luz na praça','Light across the square',-8.98042,39.54858,21.27,85.3,-162],
] as const;
export type View = (typeof views)[number];

export function Village(){
  return <svg className="wp-village" aria-hidden="true" viewBox="0 0 64 50">
    <circle cx="44" cy="15" r="13" fill="#edb85e"/>
    <path d="M2 42Q21 27 59 32L62 43Q29 50 2 42" fill="#879355"/>
    <path d="M9 35Q3 30 10 5Q19 37 9 35M53 39Q47 27 55 18Q65 34 53 39" fill="#355b46"/>
    <path fill="#f3d9a8" stroke="#67472d" d="M10 42V31L20 23L30 31V42ZM27 41V16H39V41ZM39 42V27H48V42Z"/>
    <path d="M7 32L19 21H32L39 30H29L19 25L10 34ZM24 16L33 3L42 16ZM39 23H47L53 30H39Z" fill="#b75839"/>
    <path d="M16 42V35H21V42M30 42V32Q33 27 36 32V42M31 24V20Q33 16 35 20V24M42 37V32H45V37" fill="#385043"/>
    <path d="M4 43Q26 45 60 42M10 32V42M55 32V42" stroke="#69432b" fill="none" strokeWidth="1.5"/>
  </svg>
}

type Props={onPlace:(p:Place)=>void;onDrive:()=>void;onFly:()=>void;onWalk:()=>void;clouds:number;onClouds:(n:number)=>void;street:boolean;onStreet:()=>void;en:boolean; city:boolean; hour:number; onHour:(n:number)=>void; ambient:boolean; onAmbient:()=>void; onView:(v:View)=>void; onOrbit:()=>void};
export function Views({onPlace,onDrive,onFly,onWalk,onSound,street,onStreet,clouds,onClouds,en,city,hour,onHour,ambient,onAmbient,onView,onOrbit}:Props&{onSound:(on:boolean)=>void}){
  const [directory,browse]=useState(false);
  const [open,toggle]=useState(false);
  const [sound,setSound]=useState(true);
  const el=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    const dismiss=(e:PointerEvent)=>{if(!el.current?.contains(e.target as Node))toggle(false)};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){toggle(false);el.current?.querySelector('button')?.focus()}};
    document.addEventListener('pointerdown',dismiss);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)};
  },[open]);
  const evening=hour>=19.75;
  const motion=ambient?(en?'Freeze street life':'Parar movimento nas ruas'):(en?'Animate street life':'Animar as ruas');
  const level=street?(en?'Return overhead':'Vista aérea'):(en?'Street level':'Ao nível da rua');
  const cover=en?'Cloud cover':'Nebulosidade';
  const time=en?'Time of day':'Hora do dia';
  const display=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round(hour%1*60)).padStart(2,'0');
  const light=evening?(en?'Daylight':'Dia'):(en?'Dusk':'Anoitecer');
  const orbit=en?'Orbit camera':'Rodar câmara';
  return <div ref={el} className="wp-views">
    <button aria-expanded={open} onClick={()=>toggle(!open)} data-testid="views">
      <svg viewBox="0 0 24 24"><path d="M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21"/></svg>
      {en?'Views':'Vistas'}<svg viewBox="0 0 24 24"><path d={open?'M7 15l5-5 5 5':'M7 10l5 5 5-5'}/></svg>
    </button>
    {city&&<button data-testid="sound" aria-label={sound?(en?'Mute sounds':'Silenciar'):(en?'Enable sounds':'Ativar som')} aria-pressed={sound}
      onClick={()=>{onSound(!sound);setSound(!sound)}}>
      <svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z"/><path d={sound?'M15 8Q19 12 15 16M18 5Q25 12 18 19':'M16 9L22 15M16 15L22 9'}/></svg>
    </button>}
    {open&&<div className="wp-view-list">
      <nav className="wp-place-switch">
        <button aria-pressed={!directory} onClick={()=>browse(false)}>{en?'Views':'Vistas'}</button>
        <button data-testid="places" aria-pressed={directory} onClick={()=>browse(true)}>{en?'Places':'Locais'}</button>
      </nav>
      {directory?groups.map((titles,g)=><section className="wp-place-group" key={g}>
        <small>{titles[en?1:0]}</small>
        {places.filter(p=>p.group===g).map(p=><button key={p.key} data-testid={'place-'+p.key} onClick={()=>{toggle(false);onPlace(p)}}>{p.name}</button>)}
      </section>):views.map((view,i)=><button key={view[0]} data-testid={'view-'+i} onClick={()=>{toggle(false);onView(view)}}>
        <small>{String(i+1).padStart(2,'0')}</small>{view[en?1:0]}
      </button>)}
    </div>}
    {city&&<>
      <button title={light} aria-label={light} onClick={()=>onHour(evening?14:21)} data-testid="light">
        <svg viewBox="0 0 24 24">{evening?<><circle cx="12" cy="12" r="4"/><path d="M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M19 5L17 7M5 19L7 17"/></>:<path d="M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15ZM17 3V9M14 6H20"/>}</svg>
      </button>
      <button title={orbit} aria-label={orbit} onClick={onOrbit} data-testid="orbit">
        <svg viewBox="0 0 24 24"><path d="M7 10C-2 12 1 19 12 19S25 12 17 10M5 7L8 10L6 13M10 6H15V14H10Z"/></svg>
      </button>
      <button title={motion} aria-label={motion} onClick={onAmbient} aria-pressed={ambient} data-testid="ambient">
        <svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="M3 11H7L11 7L15 12H20M12 9L10 15L5 21M10 15L16 17L17 22"/></svg>
      </button>
      <button data-testid="walk" title={en?'Free walk':'Passeio a pé'} aria-label={en?'Free walk':'Passeio a pé'} onClick={()=>{toggle(false);onWalk()}}>
        <svg viewBox="0 0 24 24"><path d="M5 5Q8 1 10 5Q11 8 9 13L5 12Q3 8 5 5ZM5 15L9 16Q8 21 5 18ZM15 8Q18 4 20 9Q21 12 19 15L15 16Q13 11 15 8ZM15 19L19 18Q20 22 17 22Z"/></svg><span className="drive-label">{en?'Walk':'A pé'}</span>
      </button>
      <button data-testid="drive" title={en?'Drive':'Conduzir'} aria-label={en?'Drive':'Conduzir'} onClick={onDrive}>
        <svg viewBox="0 0 24 24"><path d="M3 17V11L6 5H18L21 11V17H3ZM4 10H20M5 17V20H7V17M17 17V20H19V17M6 14H8M16 14H18"/></svg><span className="drive-label">{en?'Drive':'Conduzir'}</span>
      </button>
      <button data-testid="fly" title={en?'Fly in a balloon':'Voar de balão'} aria-label={en?'Fly in a balloon':'Voar de balão'} onClick={()=>{toggle(false);onFly()}}>
        <svg viewBox="0 0 24 24"><path d="M9 17C7 14 4 12 4 8a8 7 0 0 1 16 0c0 4-3 6-5 9ZM11 17C6 8 10 1 12 1s6 7 1 16M10 19v3h4v-3"/></svg><span className="drive-label">{en?'Fly':'Voar'}</span>
      </button>
      <button title={level} aria-label={level} onClick={onStreet} data-testid="street">
        <svg viewBox="0 0 24 24"><path d={street?'M4 13L12 5L20 13M12 5V20':'M2 19L10 6H14L22 19ZM12 10V12M12 15V18'}/></svg>
      </button>
      <label title={cover} className="wp-sun wp-clouds">
        <svg viewBox="0 0 24 24"><path d="M6 18a4 4 0 0 1 0-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9Z"/></svg>
        <input type="range" min="0" max="100" aria-label={cover} aria-valuetext={clouds+'%'} value={clouds}
          data-testid="clouds" onChange={e=>onClouds(Number(e.target.value))}/>
        <output>{clouds}%</output>
      </label>
      <label className="wp-sun" title={time}>
        <input type="range" min="6" max="22" step=".25" aria-label={time} aria-valuetext={display} value={hour}
          data-testid="hour" onChange={e=>onHour(Number(e.target.value))}/>
        <output>{display}</output>
      </label>
    </>}
  </div>
}
