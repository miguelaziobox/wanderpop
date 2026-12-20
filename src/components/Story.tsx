import {MapTools} from './FullscreenButton';
import type {Place} from '@/world/Places';
import {Token} from './TravelBag';
import localStories from './localStories.json';
import {useEffect,useRef,useState} from 'react';
import type {Map as CityMap} from 'maplibre-gl';
import type {CityWorldLayer} from '@/world/CityWorld';
import {chapters as loveChapters} from './storyChapters';
import {foundingChapters} from './foundingChapters';
import {PaperStage} from './PaperStage';
import './story.css';

type Props={id:'love'|'founding'|'local';place?:Place;map:CityMap;world:CityWorldLayer;hour:number;en:boolean;still:boolean;muted:boolean;exit:(finished:boolean)=>void};

export default function Story({id,place,map,world,hour,en,still,muted,exit}:Props){
  const narration=useRef<HTMLAudioElement|null>(null);
  const founding=id==='founding';
  const chapters=place?localStories[place.key as keyof typeof localStories].map(([a,b,c,d])=>({
    title:[a,b],text:[c,d],seconds:13,note:[place.pt,place.en]
  })):founding?foundingChapters:loveChapters;
  const dialog=useRef<HTMLDialogElement>(null);
  const [page,turn]=useState(0);
  const [paused,pause]=useState(false);
  const [notes,expand]=useState(false);
  const [voice,speak]=useState(false);
  const [lang,language]=useState(en?1:0);
  const [failed,fail]=useState(false);
  const [elapsed,time]=useState(0);
  const stopped=paused||notes;
  const chapter=chapters[page],last=page===chapters.length-1;
  const t=(pt:string,eng:string)=>lang?eng:pt;
  const title=place?.name??(founding?t('A Fundação do Mosteiro','The Founding of the Monastery'):'Pedro & Inês');
  const change=(n:number)=>{time(0);turn(n);expand(false)};
  const back=useRef({center:map.getCenter(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()});
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const camera=back.current;
    return ()=>{
      el.close();
      world.setStoryFold(0);world.setHour(hour);
      map.stop().jumpTo(camera);
    };
  },[map,world,hour]);
  useEffect(()=>{
    if(page>0){
      if(!place)world.setStoryFold(1,founding);
      world.setHour((founding?[8,9,13,16,10]:[19,17,20.6,18.3,19.5])[page]);
    }
  },[page,world]);
  useEffect(()=>{
    if(stopped)return;
    const target=place?world.projection.localToLonLat(place.x,place.y):{lon:-8.98009,lat:39.54822};
    const start=performance.now()-elapsed;
    let frame=0,lastPaint=-1,approached=false;
    const tick=(now:number)=>{
      const ms=Math.min(chapter.seconds*1000,now-start);
      if(page===0&&lastPaint<7800){
        const camera=back.current;
        const u=still?1:Math.min(1,ms/5400),f=u*u*(3-2*u);
        const zoom=(place?.key==='hotel'?18.6:place?.key==='wine'?18.95:place?19.2:19.75)+Math.min(0,Math.log2(map.getContainer().clientWidth/760)*.68);
        const angle=(((place?.bearing??85)-camera.bearing+540)%360)-180;
        if(!approached){
          approached=u===1;
          const startZoom=Math.min(camera.zoom,zoom-1.15);
          map.jumpTo({center:[camera.center.lng+(target.lon-camera.center.lng)*f,camera.center.lat+(target.lat-camera.center.lat)*f],
            zoom:startZoom+(zoom-startZoom)*f,pitch:camera.pitch+((place?.key==='cinema'?36:place?.key==='hotel'?42:place?.key==='wine'?49:68)-camera.pitch)*f,bearing:camera.bearing+angle*f});
          world.setHour(hour+((founding?7.5:19.3)-hour)*f);
        }
        const leaf=still?1:Math.max(0,Math.min(1,(ms-4900)/2800));
        if(!place)world.setStoryFold(leaf*leaf*(3-2*leaf),founding);
      }
      if(ms-lastPaint>=100){time(ms);lastPaint=ms}
      if(ms<chapter.seconds*1000||(!last&&narration.current&&!narration.current.ended))frame=requestAnimationFrame(tick);
      else if(!last)change(page+1);
      else time(ms);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[page,stopped,world,map,still,hour]);
  // Local audio avoids relying on the browser's installed speech voices.
  // Never request a recording until the visitor chooses narration.
  useEffect(()=>{
    if(!voice||muted)return;
    const clip=new Audio('/stories/'+(place?'places/'+place.key+'-':founding?'founding/':'pedro-ines/')+(lang?'en':'pt')+'-'+page+'.mp3');
    narration.current=clip;
    return ()=>{
      narration.current=null;
      clip.pause();clip.removeAttribute('src');clip.load();
    };
  },[voice,lang,page,muted]);
  useEffect(()=>{
    const clip=narration.current;
    if(!clip)return;
    if(stopped){clip.pause();return}
    if(!clip.ended)void clip.play().catch(error=>{
      if(clip===narration.current&&error.name!=='AbortError'){fail(true);speak(false)}
    });
  },[stopped,voice,page,lang,muted]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden)pause(true)};
    document.addEventListener('visibilitychange',hide);
    return ()=>document.removeEventListener('visibilitychange',hide);
  },[]);
  return <dialog ref={dialog} className={'wp-story'+(stopped?' is-paused':'')+(still?' still':'')} aria-label={title} onCancel={e=>{e.preventDefault();exit(false)}}>
    <header>
      <strong>{title}</strong>
      <button onClick={()=>{fail(false);language(1-lang)}}>{t('EN','PT')}</button>
      {!muted&&<button aria-label={t('Narração','Narration')} aria-pressed={voice} onClick={()=>{fail(false);speak(!voice)}}><Token icon="sound"/><span>{t('Narração','Narration')}</span></button>}
      <button aria-label={t('Sair','Exit')} onClick={()=>exit(false)}>×</button>
    </header>
    <div className="story-window">
      {!place&&page===0&&elapsed>6700&&<div className="story-glow" aria-hidden="true"/>}
      {(page>0||(place&&(still||elapsed>=5300)))&&<PaperStage site={place?.key} key={page} page={page} founding={founding}/>}
      {notes&&<aside>{chapter.note[lang]}</aside>}
    </div>
    <section>
      <div className="story-steps">{chapters.map((c,i)=><i key={i}><b style={{width:(i<page?100:i>page?0:elapsed/(10*c.seconds))+'%'}}/></i>)}</div>
      <div aria-live="polite">
        <h2>{chapter.title[lang]}</h2>
        <p>{chapter.text[lang]}</p>
      </div>
      {failed&&<small>{t('Não foi possível reproduzir a narração.','Could not play narration.')}</small>}
      <footer>
        <button disabled={!page} aria-label={t('Anterior','Previous')} onClick={()=>change(page-1)}>←</button>
        <button onClick={()=>{expand(false);pause(!stopped)}}>{stopped?t('Continuar','Resume'):t('Pausa','Pause')}</button>
        <button aria-expanded={notes} onClick={()=>expand(!notes)}>{notes?t('Fechar','Close'):t('Saiba mais','History')}</button>
        <button className="story-next" onClick={()=>last?exit(true):change(page+1)}>{last?(place?t('Voltar','Back to map'):t('Carimbar','Stamp passport')):page===3?(founding?t('Entrar','Enter church'):t('Ver túmulos','See tombs')):t('Seguinte','Next')} →</button>
      </footer>
    </section>
    <MapTools en={lang===1}/>
  </dialog>
}
