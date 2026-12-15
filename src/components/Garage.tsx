import {useEffect} from 'react';
import {cars,type CarChoice} from '@/world/Driver';
import type {CityWorldLayer} from '@/world/CityWorld';

function Model({color,shape}:CarChoice){
  const rear=45-shape*16,roof=33-shape*8;
  return <svg viewBox="0 0 170 100" aria-hidden="true">
    <ellipse cx="85" cy="85" rx="74" ry="7" fill="#71472a30"/>
    <path d={'M13 57L'+rear+' '+roof+'H99L130 54L154 61V79H13Z'} fill={color} stroke="#614432" strokeWidth="2"/>
    <path d={'M14 56L'+(rear-1)+' '+roof+'L'+(rear+12)+' '+(roof-7)+'H109L144 50L130 54L99 '+roof+'H'+rear+'Z'} fill="#f3cf95" stroke="#67472f" strokeWidth="2"/>
    <path d={'M29 54L'+(rear+6)+' '+(roof+4)+'H66V54ZM72 54V'+(roof+4)+'H97L120 54Z'} fill="#254749" stroke="#fbe8bf" strokeWidth="2"/>
    <path d={'M101 '+roof+'L110 '+(roof-6)+'L141 49L130 53Z'} fill="#476975"/>
    <path d="M130 54L144 50L164 57L154 62Z" fill={color}/>
    <path d="M154 62L164 57V74L154 79Z" fill="#73402c"/>
    <path d="M13 74H154M54 61H62M108 61H116" stroke="#efc68b" strokeWidth="3"/>
    <path d="M155 63L162 60V65L155 68Z" fill="#fff5bf"/>
    {[41,126].map(x=><g key={x}><circle cx={x} cy="77" r="13" fill="#3b3630"/><circle cx={x} cy="77" r="8" fill="#efc786"/><circle cx={x} cy="77" r="4" fill="#99623c"/></g>)}
  </svg>
}
export function Garage({world,en,choose,close}:{world:CityWorldLayer;en:boolean;choose:(car:CarChoice)=>void;close:()=>void}){
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[close]);
  return <div className="drive-select" onClick={e=>{
    if(e.target!==e.currentTarget)return;
    const car=world.carAt(e.clientX,e.clientY);
    if(car)choose(car);
  }}>
    <section aria-labelledby="garage-title">
      <button className="garage-close" onClick={close} aria-label={en?'Close':'Fechar'}>×</button>
      <h2 id="garage-title">{en?'Choose your car':'Escolha o carro'}</h2>
      <p>{en?'Select a model below or click a car on the map.':'Escolha um modelo ou toque num carro no mapa.'}</p>
      <div>{cars.map(car=><button key={car.color} onClick={()=>choose(car)}>
        <Model {...car}/>{en?car.en:car.pt}
      </button>)}</div>
    </section>
  </div>
}
