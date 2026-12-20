import {useEffect} from 'react';
import {Token} from './TravelBag';
import {groups,type Place} from '@/world/Places';
import './places.css';

import type {Sport} from './match';
type Props={play:(s:Sport)=>void;preview:(s:Sport|'castle')=>void;place:Place;en:boolean;close:()=>void;read:(id:'local'|'love'|'founding')=>void};
export function PlaceCard({place:p,en,close,read,preview,play,enter}:Props & {enter?:()=>void}){
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[close]);
  const sport=p.key==='stadium'?'football':p.key==='tennis'?'tennis':undefined;
  const abbey=p.key==='abbey',love=abbey||p.key==='garden';
  return <aside className="wp-place" aria-label={p.name} aria-live="polite">
    <button className="place-close" aria-label={en?'Close':'Fechar'} onClick={close}>×</button>
    <div><svg aria-hidden="true" viewBox="0 0 42 46" width="36" height="40">
      <path fill="#ba5538" d="M21 45Q3 25 3 19a18 18 0 1 1 36 0q0 7-18 26"/>
      <circle cx="21" cy="19" r="13" fill="#fff5da"/>
      <path fill="#306058" d={['M11 16l10-6 10 6zm2 2h3v7h-3zm6 0h4v7h-4zm7 0h3v7h-3zm-15 9h20v2H11Z','M11 16l10-6 10 6v11h-7v-8h-6v8h-7Z','M10 12l11 3 11-3v13l-11 3-11-3zm10 5v8h2v-8Z','M12 14h15v3h4v7h-5l-3 3h-7l-4-4zm15 5v3h2v-3Z','M12 12h18l2 6H10zm0 8h18v7h-6v-6h-6v6h-6Z'][p.group]}/>
    </svg>{groups[p.group][en?1:0]}</div>
    <h2>{p.name}</h2><p>{en?p.en:p.pt}</p>
    {sport&&<footer>
      <button onClick={()=>preview(sport)}>{en?'Watch':'Ver animação'}</button>
      <button onClick={()=>play(sport)}>{sport==='tennis'?(en?'Play tennis':'Jogar ténis'):(en?'Play football':'Jogar futebol')} →</button>
    </footer>}
    {p.group===0&&<footer>
      {abbey&&enter&&<button onClick={enter}><Token icon="door"/> {en?'Enter monastery':'Entrar no Mosteiro'}</button>}
      {p.key==='castle'&&<button onClick={()=>preview('castle')}>{en?'Raise castle':'Erguer castelo'}</button>}
      <button onClick={()=>read(love?'love':'local')}>{love?'Pedro & Inês':en?'Open paper story':'Abrir história de papel'} →</button>
      {abbey&&<button onClick={()=>read('founding')}>{en?'The founding':'A fundação'} →</button>}
    </footer>}
  </aside>
}
