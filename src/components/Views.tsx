import {places,groups,type Place} from '@/world/Places';
import {useState,type ReactNode} from 'react';
import {TravelBag,Choice,Token} from './TravelBag';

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
  ['Portal do Mosteiro','Monastery entrance',-8.979304,39.548169,18.46,81.5,95],
  ['Praça ao nível da rua','Square at street level',-8.98039,39.54898,21.45,84,-128],
  ['Luz na praça','Light across the square',-8.98042,39.54858,21.27,85.3,-162],
  ['Praça D. Afonso Henriques','Afonso Henriques Square',-8.979362,39.549088,19.52,53,165],
  ['Rua do Castelo','Rua do Castelo',-8.9823092,39.5510374,20,57,57],
  ['Rua Dr. Afonso Lopes Vieira','Rua Dr. Afonso Lopes Vieira',-8.9798512,39.551792,20.45,77,79],
  ['Av. Manuel da Silva Carolino','Av. Manuel da Silva Carolino',-8.9754594,39.5500044,19.65,60,-22],
  ['Rua Miguel Bombarda','Rua Miguel Bombarda',-8.9809928,39.5497708,20.05,47,24],
  ['Rua Cândido dos Reis','Rua Cândido dos Reis',-8.9816568,39.5497259,20.05,53,24],
  ['Rua Maria e Oliveira','Rua Maria e Oliveira',-8.9831945,39.5497977,19.9,51,-19],
  ['Avenida dos Combatentes','Avenida dos Combatentes',-8.9757157,39.5495283,19.03,49,-23],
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
type Extras={
  sound:boolean;onSound:(on:boolean)=>void;onPassport?:()=>void;count:number;onAbout:()=>void;
  onLanguage:()=>void;alcobaca:boolean;journey:(close:(fn:()=>void)=>()=>void)=>ReactNode;
};
export function Views(props:Props&Extras){
  const {onPlace,onDrive,onFly,onWalk,onSound,sound,street,onStreet,clouds,onClouds,en,city,hour,onHour,ambient,onAmbient,onView,onOrbit}=props;
  const [directory,browse]=useState(false);
  const t=(pt:string,english:string)=>en?english:pt;
  const evening=hour>=19.75;
  const motion=ambient?(en?'Freeze street life':'Parar movimento nas ruas'):(en?'Animate street life':'Animar as ruas');
  const level=street?(en?'Return overhead':'Vista aérea'):(en?'Street level':'Ao nível da rua');
  const cover=en?'Cloud cover':'Nebulosidade';
  const time=en?'Time of day':'Hora do dia';
  const display=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round(hour%1*60)).padStart(2,'0');
  const light=evening?(en?'Daylight':'Dia'):(en?'Dusk':'Anoitecer');
  const orbit=en?'Orbit camera':'Rodar câmara';
  return <TravelBag en={en} initiallyOpen>{({page,go,choose})=>{
    if(page==='main')return <>
      {props.alcobaca&&city&&<>
        <Choice test="walk" icon="walk" label={t('A pé','Walk')} hint={t('Passeio a pé','Free walk')} run={choose(onWalk)}/>
        <Choice test="drive" icon="drive" label={t('Conduzir','Drive')} run={choose(onDrive)}/>
        <Choice test="fly" icon="fly" label={t('Voar','Fly')} hint={t('Voar de balão','Fly in a balloon')} run={choose(onFly)}/>
      </>}
      {props.alcobaca&&<Choice test="views" icon="map" label={t('Vistas','Views')} run={()=>go('views')}/>}
      {props.onPassport&&<Choice test="passport" icon="passport" label={t('Passaporte','Passport')}
        count={props.count+'/10'} run={choose(props.onPassport)}/>}
      <Choice test="more" icon="settings" label={t('Mais','More')} run={()=>go('more')}/>
    </>;
    if(page==='views')return <div className="wp-view-list">
      <nav className="wp-place-switch">
        <button aria-pressed={!directory} onClick={()=>browse(false)}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
          {en?'Views':'Vistas'}
        </button>
        <button data-testid="places" aria-pressed={directory} onClick={()=>browse(true)}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 22S4 14 4 9A8 8 0 0 1 20 9Q20 14 12 22Z"/><circle cx="12" cy="9" r="3"/></svg>
          {en?'Places':'Locais'}
        </button>
      </nav>
      {directory?groups.map((titles,g)=><section className="wp-place-group" key={g}>
        <small>{titles[en?1:0]}</small>
        {places.filter(p=>p.group===g).map(p=><button key={p.key} data-testid={'place-'+p.key} onClick={choose(()=>onPlace(p))}>{p.name}</button>)}
      </section>):views.map((view,i)=><button key={view[0]} data-testid={'view-'+i} onClick={choose(()=>onView(view))}>
        <small>{String(i+1).padStart(2,'0')}</small>{view[en?1:0]}
      </button>)}
    </div>;
    if(page==='route')return props.journey(choose);
    if(page==='weather')return <div className="kit-weather">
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
    </div>;
    return <div className="kit-options">
      {city&&<button data-testid="route" onClick={()=>go('route')}><Token icon="route"/>{t('Passeio','Tour')}</button>}
      {city&&props.alcobaca&&<>
        <button data-testid="weather" onClick={()=>go('weather')}><Token icon="weather"/>{t('Tempo','Weather')}</button>
        <button data-testid="sound" aria-pressed={sound} onClick={()=>onSound(!sound)}><Token icon="sound"/>{sound?t('Silenciar','Mute'):t('Ativar som','Sound on')}</button>
        <button data-testid="ambient" aria-pressed={ambient} onClick={onAmbient}><Token icon="walk"/>{motion}</button>
        <button data-testid="orbit" onClick={choose(onOrbit)}><Token icon="camera"/>{orbit}</button>
        <button data-testid="street" onClick={choose(onStreet)}><Village/>{level}</button>
      </>}
      <button onClick={props.onLanguage} data-testid="language"><b>{t('EN','PT')}</b>{t('English','Português')}</button>
      <button onClick={choose(props.onAbout)} data-testid="about"><span className="wp-info">i</span>{t('Sobre e cidades','About & cities')}</button>
    </div>
  }}</TravelBag>
}
