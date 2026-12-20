import {MapTools} from './FullscreenButton';
import {useImperativeHandle,useCallback,useEffect,useRef,useState} from 'react';
import {keys,names,restore,storageKey,type Stamp} from './passportData';
import './passport.css';
import {Collection} from '@/abbey/Collection';
import {readProgress} from '@/abbey/layout';

export function usePassport(sound:(index:number)=>void){
  const [progress,setProgress]=useState(()=>{
    try{return restore(localStorage.getItem(storageKey),localStorage.getItem('wanderpop:alcobaca:passport:v1'))}
    catch{return restore(null)}
  });
  const known=useRef(progress);
  const [queue,enqueue]=useState<Stamp[]>([]);
  const latest=queue[0];
  const [temporary,setTemporary]=useState(false);
  const collect=useCallback((k:Stamp,street?:string)=>{
    const {stamps,streets}=known.current;
    if(stamps.includes(k))return;
    if(k==='streets'&&(!street||streets.includes(street)))return;
    const visited=street?[...streets,street]:streets;
    const earned=k!=='streets'||visited.length>=10;
    const next={stamps:earned?[...stamps,k]:stamps,streets:visited};
    known.current=next;
    setProgress(next);
    if(earned)enqueue(q=>[...q,k]);
    try{localStorage.setItem(storageKey,JSON.stringify(next))}catch{setTemporary(true)}
  },[]);
  useEffect(()=>{
    if(!latest)return;
    sound(keys.indexOf(latest));
    const id=setTimeout(()=>enqueue(q=>q.slice(1)),3000);
    return ()=>clearTimeout(id);
  },[latest,sound]);
  return {collected:progress.stamps,streets:progress.streets,known,latest,temporary,collect};
}

// Paths share a 40-unit engraving area inside the postmark.
const stamps:Record<Stamp,[string,string,string,string]>={
  bells:['Toca no Mosteiro para ouvir os sinos.','Tap the monastery to ring the bells.','#ad482d','M7 29Q11 25 11 16A9 9 0 0 1 29 16Q29 25 33 29ZM17 33Q20 38 23 33M20 4V7M6 9L3 15M34 9L37 15M15 17Q15 13 19 12'],
  founding:['Descobre como nasceu o Mosteiro.','Discover how the monastery began.','#936222','M8 5H30Q36 5 35 12H29V26M8 5Q12 6 12 12V28M12 28H5Q4 35 10 35H20M16 12H25M16 17H24M16 22H19M23 27A6 6 0 1 1 35 27A6 6 0 1 1 23 27M26 32L25 38L29 36L33 38L32 32'],
  monastery:['Visita o portal do Mosteiro.','Visit the entrance of the monastery.','#98502f','M3 35V12L8 4L13 12V17L20 10L27 17V12L32 4L37 12V35ZM13 17V35M27 17V35M17 35V29Q20 22 23 29V35M8 16V21M32 16V21M17 19A3 3 0 1 0 23 19A3 3 0 1 0 17 19'],
  apple:['Procura uma maçã dourada junto ao Mercado Municipal.','Find the golden apple near the municipal market.','#b37610','M20 14C3 4 2 26 12 35Q16 38 20 35Q26 38 29 34C39 20 33 7 20 14ZM20 14Q20 7 15 4M21 10Q23 3 32 4Q29 11 21 10M12 19Q9 23 13 27'],
  love:['Toca no coração e lê a carta até ao fim.','Tap the heart and finish the letter.','#ac3b50','M20 35Q-3 17 7 9Q14 3 20 13Q26 3 33 9Q43 17 20 35ZM12 17L15 24H25L28 17L23 20L17 20Z'],
  garden:['Passeia pelo jardim da Câmara Municipal.','Explore the Town Hall gardens.','#407344','M20 36V17M20 26L12 19M20 22L26 15M17 29C1 33 1 16 9 15C8 0 28 1 29 12C41 14 38 33 23 29M13 36H27'],
  night:['Depois das 19:45 no mapa, explora a cidade.','Explore the city after 19:45 on the map.','#494884','M29 30A16 16 0 0 1 14 4A16 16 0 1 0 29 30ZM28 3L30 10L37 12L30 14L28 21L26 14L19 12L26 10ZM33 22V28M30 25H36'],
  photo:['Transforma a vista atual num postal.','Make a postcard of the current view.','#196c84','M3 12H12L15 7H25L28 12H37V33H3ZM13 22A7 7 0 1 0 27 22A7 7 0 1 0 13 22M30 16H33M6 8H9'],
  streets:['Explora dez ruas diferentes.','Explore ten different streets.','#2d7063','M3 9L14 5L26 10L37 6V31L26 35L14 30L3 34ZM14 5V30M26 10V35M6 25L11 19L19 22L24 15M29 13L34 18M34 13L29 18'],
  castle:['Toca nas ruínas do castelo na colina.','Tap the castle ruins on the hill.','#87513c','M5 34V8H10V13H15V8H19V18H23V8H27V13H31V8H35V34ZM16 34V28A4 4 0 0 1 24 28V34M11 19V22M29 19V22'],
};

function Seal({id,earned}:{id:Stamp;earned:boolean}){
  const [,,ink,path]=stamps[id];
  return <svg viewBox="0 0 68 68" aria-hidden="true" fill="none" stroke="currentColor" style={{color:earned?ink:undefined}}>
    <circle cx="34" cy="34" r="31" strokeWidth="2" strokeDasharray={earned?undefined:'3 3'}/>
    <circle cx="34" cy="34" r="27"/>
    <path d={path} transform="translate(14 14)" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round"/>
    {earned&&<path d="M47 54l5 5 10-12" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>}
  </svg>
}

export function Passport({book,en,go,opener}:{opener:React.Ref<()=>void>;book:ReturnType<typeof usePassport>;en:boolean;go:(k:Stamp)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [opened,setOpened]=useState(false);
  const [abbey,setAbbey]=useState(false);
  const {collected,latest,temporary,streets}=book;
  const [selected,select]=useState<Stamp>('monastery');
  const count=collected.length,complete=count===keys.length;
  const printed=latest?collected.indexOf(latest)+1:count;
  const title=en?'Passport':'Passaporte';
  const name=(k:Stamp)=>names[k][en?1:0];
  const open=()=>{
    setAbbey(false);
    select(latest??keys.find(k=>!collected.includes(k))??'monastery');
    dialog.current?.showModal();
    setOpened(true);
  };
  useImperativeHandle(opener,()=>open);
  return <>
    <div role="status" className="wp-stamped">{latest&&<button key={latest} onClick={open}>
      <Seal id={latest} earned/><span>{printed===keys.length?(en?'Passport complete!':'Passaporte completo!'):(en?'New stamp':'Novo carimbo')} · {printed}/{keys.length}<strong>{name(latest)}</strong></span>
    </button>}</div>
    <dialog className="wp-book" ref={dialog} aria-labelledby="book-title" onClose={()=>setOpened(false)} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <div className="wp-spread">
        <div className="wp-fold" aria-hidden="true"><span>WanderPop</span>✦<b>PORTUGAL</b></div>
        <button className="wp-book-close" aria-label={en?'Close':'Fechar'} onClick={()=>dialog.current?.close()}>×</button>
        <section className="wp-binding">
          <small>WANDERPOP · PORTUGAL</small>
          <h2 id="book-title">{title}</h2>
          <svg className="wp-abbey" viewBox="0 0 240 90" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <circle cx="120" cy="46" r="42" strokeDasharray="1 4" strokeWidth="5"/>
            <path fill="#204839" d="M8 83V51H75V24L85 7L95 24V36L120 16L145 36V24L155 7L165 24V51H232V83Z"/>
            <path d="M2 84H238M75 26H95V83M75 83V51M145 83V26H165M165 51V83M8 57H75M165 57H232M95 55H145M120 16V4M115 9H125M108 83V71Q120 50 132 71V83M113 83V72Q120 60 127 72V83M82 34V42H88V34Q85 27 82 34M152 34V42H158V34Q155 27 152 34"/>
            <circle cx="120" cy="40" r="9"/><path d="M111 40H129M120 31V49M114 34L126 46M114 46L126 34"/>
            {[17,31,45,59,174,188,202,216].map(x=><path key={x} d={'M'+x+' 83v-15q4-9 8 0v15'}/>)}
          </svg>
          <h3>Alcobaça</h3>
          <div className="wp-tally">{keys.map((k,i)=><i key={k} className={i<count?'filled':''}/>)}</div>
          <b>{complete?(en?'Collection complete!':'Coleção completa!'):count+' / '+keys.length+(en?' stamps':' carimbos')}</b>
          <p>{temporary?(en?'Saved for this session only.':'Apenas nesta sessão.'):(en?'Saved in this browser.':'Guardado neste navegador.')}</p>
        </section>
        <section className="wp-page">
          <button className="abbey-tab" onClick={()=>setAbbey(!abbey)}>{abbey?(en?'← City':'← Cidade'):(en?'Monastery →':'Mosteiro →')}</button>
          {abbey?<Collection data={readProgress()} en={en}/>:<>
          <h3>{en?'My discoveries':'As minhas descobertas'}</h3>
          <p>{complete?(en?'All ten stamps are yours. Choose a favourite to revisit.':'Já tens os dez carimbos. Escolhe uma descoberta para repetir.'):en?'Choose a stamp for a clue. Earn it on the map.':'Escolhe um carimbo para ver a pista. Ganha-o no mapa.'}</p>
          <div className="wp-seals">{keys.map(k=>{
            const earned=collected.includes(k);
            return <button key={k} className={earned?'earned':''} onClick={()=>select(k)} aria-pressed={selected===k}
              aria-label={name(k)+' · '+(earned?(en?'Collected':'Obtido'):(en?'To discover':'Por descobrir'))}>
              <Seal id={k} earned={earned}/>{name(k)}
            </button>
          })}</div>
          <div className="wp-clue">
            <span aria-live="polite">{stamps[selected][en?1:0]}
              {selected==='streets'&&<small className="wp-street-count">{streets.length}/10 · {streets[streets.length-1]??(en?'Start exploring':'Começa a explorar')}</small>}</span>
            <button onClick={()=>{dialog.current?.close();go(selected)}}>{selected==='founding'?(en?'Open charter':'Abrir carta'):selected==='photo'?(en?'Create':'Criar'):selected==='night'?(en?'Dusk':'Anoitecer'):selected==='streets'?(en?'Next street':'Outra rua'):(en?'Go there':'Ir até lá')} →</button>
          </div>
          </>}
        </section>
      </div>
      {opened&&<MapTools en={en}/>}
    </dialog>
  </>
}
