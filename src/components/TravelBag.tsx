import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import './travelBag.css';

// Row-major order in the transparent 4 × 4 sheet.
const art=['walk','drive','fly','map','passport','weather','compass','camera','story','find','door','settings','bag','open','route','sound'] as const;
type Icon=typeof art[number];
export function Token({icon}:{icon:Icon}){
  const n=art.indexOf(icon);
  return <i aria-hidden="true" className="kit-art" style={{backgroundPosition:(n%4)*100/3+'% '+Math.floor(n/4)*100/3+'%'}}/>;
}

export function Choice({icon,label,test,run,hint,count}:{icon:Icon;label:string;test:string;run:()=>void;hint?:string;count?:string}){
  return <button type="button" className="kit-choice" data-testid={test} onClick={run} title={hint??label} aria-label={hint??label}>
    <Token icon={icon}/><b>{label}</b>{count&&<em>{count}</em>}
  </button>
}

type Page='main'|'views'|'more'|'route';
type Menu={page:Page;go:(page:Page)=>void;choose:(fn:()=>void)=>()=>void};
export function TravelBag({en,children,pinned=false}:{en:boolean;children:(menu:Menu)=>ReactNode;pinned?:boolean}){
  const [open,setOpen]=useState(pinned);
  const [page,setPage]=useState<Page>('main');
  const host=useRef<HTMLDivElement>(null),toggle=useRef<HTMLButtonElement>(null);
  const id=useId();
  const bag=en?'Traveller’s backpack':'Mochila do viajante';
  const close=()=>{setOpen(false);toggle.current?.focus({preventScroll:true})};
  const go=(next:Page)=>{setPage(next);toggle.current?.focus({preventScroll:true})};
  const dismissPage=()=>pinned?go('main'):close();
  const choose=(fn:()=>void)=>()=>{dismissPage();fn()};
  useEffect(()=>{
    if(!open||(pinned&&page==='main'))return;
    const dismiss=(e:Event)=>{if(!host.current?.contains(e.target as Node)){if(pinned)setPage('main');else setOpen(false)}};
    const escape=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismissPage()}
    };
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('focusin',dismiss);
    window.addEventListener('keydown',escape,true);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('focusin',dismiss);
      window.removeEventListener('keydown',escape,true);
    };
  },[open,page,pinned]);
  return <div ref={host} className="travel-kit" data-open={open} data-page={page}>
    <button ref={toggle} type="button" className="kit-toggle" title={bag} aria-expanded={open} aria-controls={id}
      aria-label={bag} data-testid="backpack" onClick={()=>{if(!open)setPage('main');setOpen(!open)}}>
      <Token icon="bag"/><Token icon="open"/><i className="kit-flap" aria-hidden="true"/><b aria-hidden="true">+</b>
    </button>
    <div id={id} role="group" aria-label={bag} inert={!open} className={page==='main'?'kit-fan':'kit-sheet'}>
      {page!=='main'&&<div className="kit-heading">
        <button type="button" onClick={()=>go(page==='route'?'more':'main')} aria-label={en?'Back':'Voltar'}>←</button>
        <strong>{({views:en?'Explore':'Explorar',more:en?'More':'Mais',route:en?'Tour':'Passeio'})[page]}</strong>
        <button type="button" onClick={dismissPage} aria-label={en?'Close':'Fechar'}>×</button>
      </div>}
      {children({page,go,choose})}
    </div>
  </div>
}
