import {TravelBag,Choice,Token} from '@/components/TravelBag';
import {useEffect,useRef,useState} from 'react';
import {CameraAxes} from '@/components/CameraAxes';
import {PadInputs} from '@/components/padInputs';
import type {CityWorldLayer} from '@/world/CityWorld';
import {Interior} from './interior';
import {rooms,portals,readProgress,saveProgress,discoveryId,type Progress} from './layout';
import {Collection} from './Collection';
import stories from './stories.json';
import clues from './details.json';
import './visit.css';

type Panel='map'|'book'|'finds'|null;
type Props={world:CityWorldLayer;en:boolean;hour:number;muted:boolean;exit:()=>void};
const keys:Record<string,string>={ArrowUp:'go',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right',KeyW:'go',KeyS:'back',KeyA:'left',KeyD:'right'};
// North up. The dormitory is shown as a raised inset along the east range.
const plan=[[3,72,57,17],[60,56,13,42],[4,51,17,20],[22,27,37,44],[60,34,13,21],
  [60,2,13,31],[74,2,10,52],[26,2,20,24],[47,2,12,24],[85,2,14,52]];

export default function Visit({world,en,hour,muted,exit}:Props){
  const lang=en?1:0;
  const t=(pt:string,english:string)=>en?english:pt;
  const view=useRef<Interior|null>(null);
  const surface=useRef<HTMLElement>(null);
  const markers=useRef<(HTMLButtonElement|null)[]>([]);
  const inputs=useRef(new PadInputs<string>()).current;
  const fingers=useRef(new Map<number,{x:number;y:number}>()).current;
  const tap=useRef<{x:number;y:number}|null>(null);
  const progress=useRef<Progress|null>(null);
  if(!progress.current)progress.current=readProgress();
  const data=progress.current;
  const [resume,setResume]=useState(data.last);
  const [id,setId]=useState(0);
  const [panel,setPanel]=useState<Panel>(null);
  const [detail,setDetail]=useState(-1);
  const [guided,guide]=useState(false);
  const [eyes,firstPerson]=useState(false);
  const [chapter,setChapter]=useState(-1);
  const [paused,pause]=useState(false);
  const [voice,speak]=useState(!muted);
  const [failed,fail]=useState(false);
  const [saved,save]=useState(true);
  const [award,setAward]=useState(false);
  const clock=useRef(0);
  const audio=useRef<HTMLAudioElement|null>(null);
  const playing=chapter>=0;
  const narrating=useRef(false);
  narrating.current=playing;
  const story=stories[id];
  const exits=portals(id);
  const connected=(i:number)=>exits.some(portal=>portal.to===i);
  const exploring=!playing&&!panel&&detail<0;
  const persist=()=>save(saveProgress(data));
  function mark(list:number[],n:number){
    if(!list.includes(n))list.push(n);
    persist();
  }
  function clear(){
    inputs.clear();fingers.clear();tap.current=null;
  }
  function changeRoom(room:number,continuous=false){
    setId(room);setPanel(null);setDetail(-1);setAward(false);
    if(!continuous)clear();
    if(view.current||!resume){data.last=room;setResume(0)}
    mark(data.visited,room);
  }
  function stopGuide(){guide(false);view.current?.stop()}
  function jump(room:number){
    stopGuide();setResume(0);data.last=room;
    view.current?.enter(room);
  }
  function page(n:number){
    clear();clock.current=0;setChapter(n);pause(false);setAward(false);
  }
  function begin(){
    view.current?.stop();
    data.last=id;persist();setResume(0);page(0);
  }
  function startGuide(){
    clear();guide(true);setResume(0);data.last=id;persist();
    view.current?.guide(()=>page(0));
  }
  function finish(){
    mark(data.finished,id);
    page(-1);view.current?.sound.chime();
    setAward(true);
    if(guided&&id<9){
      view.current?.guide(()=>page(0),id+1);
    }else stopGuide();
  }
  function inspect(i:number,room=id){
    stopGuide();clear();setPanel(null);setDetail(i);
    mark(data.finds,discoveryId(room,i));
    view.current?.sound.chime();
  }
  function churchDetail(i:number){
    jump(1);
    view.current?.faceLandmark(i);
    inspect(i,1);
  }
  function sanctuary(){
    stopGuide();
    view.current?.enter(1,0);
  }
  function back(){
    if(panel)setPanel(null);
    else if(detail>=0)setDetail(-1);
    else if(playing){stopGuide();page(-1)}
    else exit();
  }
  function toggleSound(){
    if(voice)view.current?.sound.mute();else view.current?.sound.start();
    speak(!voice);
  }
  function flip(){
    if(view.current)view.current.eyes=!eyes;
    firstPerson(!eyes);
  }
  const frame=useRef<(dt:number)=>void>(()=>{});
  frame.current=dt=>{
    const v=view.current,el=surface.current;
    if(!v||!el)return;
    const {clientWidth:w,clientHeight:h}=el;
    if(!w||!h)return;
    if(v.camera.aspect!==w/h){
      v.camera.aspect=w/h;
      v.camera.fov=w<h?78:64;
      v.camera.updateProjectionMatrix();
    }
    const axis=(a:string,b:string)=>Number(inputs.has(a))-Number(inputs.has(b));
    v.frame(Math.min(dt,.1),axis('go','back'),axis('right','left'),
      playing?chapter*12+Math.min(clock.current,11.99):-1,detail,paused||!!panel);
    if(exploring)v.markers(markers.current,w,h);
    if(playing&&!paused){
      clock.current+=dt;
      if(clock.current>=12){
        if(chapter===5)finish();else page(chapter+1);
      }
    }
  };
  const keyHandler=useRef<(e:KeyboardEvent)=>void>(()=>{});
  keyHandler.current=e=>{
    if(e.type==='keyup')inputs.delete(e.code);
    if(e.type!=='keydown'||e.repeat)return;
    if(e.code==='Escape'){back();return}
    if(playing&&e.code==='Space'){pause(!paused);return}
    if(!exploring)return;
    if(keys[e.code]){stopGuide();inputs.set(e.code,keys[e.code])}
    if(e.code==='KeyC')flip();
    if(e.code==='KeyM')showPanel('map');
    if(e.code==='KeyH')begin();
  };
  useEffect(()=>{
    const v=new Interior(world,hour,matchMedia('(prefers-reduced-motion: reduce)').matches,changeRoom,exit);
    view.current=v;
    if(!muted)v.sound.start();
    let raf=0,last=performance.now();
    const tick=(now:number)=>{
      if(!document.hidden)frame.current(Math.min(.35,(now-last)/1000));
      last=now;raf=requestAnimationFrame(tick);
    };
    const key=(e:KeyboardEvent)=>{
      if(e.code==='Escape'&&surface.current?.querySelector('[aria-expanded=true]'))return;
      if(e.code==='Escape'||keys[e.code]||e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){
        e.preventDefault();e.stopPropagation();
      }else if(e.code==='Space')return;
      keyHandler.current(e);
    };
    const hide=()=>{
      clear();last=performance.now();
      if(narrating.current)pause(true);
      if(document.hidden)v.sound.mute();
    };
    raf=requestAnimationFrame(tick);
    window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
    window.addEventListener('blur',hide);document.addEventListener('visibilitychange',hide);
    return ()=>{
      cancelAnimationFrame(raf);v.dispose();view.current=null;
      window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);
      window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',hide);
    };
  },[world]);
  useEffect(()=>{
    if(!playing||!voice)return;
    const clip=new Audio('/stories/abbey/'+id+'-'+(en?'en':'pt')+'-'+chapter+'.mp3');
    audio.current=clip;fail(false);
    clip.currentTime=clock.current;
    return ()=>{audio.current=null;clip.pause();clip.removeAttribute('src');clip.load()};
  },[id,chapter,voice,en,playing]);
  useEffect(()=>{
    const clip=audio.current;
    if(!clip)return;
    if(paused)clip.pause();
    else void clip.play().catch(e=>{if(clip===audio.current&&e.name!=='AbortError')fail(true)});
  },[paused,voice,chapter,id,en]);
  useEffect(()=>{
    if(!award)return;
    const timer=setTimeout(()=>setAward(false),3500);
    return ()=>clearTimeout(timer);
  },[award]);
  function showPanel(name:Panel){clear();setPanel(name)}
  function pad(action:string,label:string,icon:string){
    return <button {...inputs.pad(action,stopGuide)} aria-label={label} title={label}>{icon}</button>
  }
  const sound=<button className="abbey-voice" aria-label={t('Som e narração','Sound and narration')} aria-pressed={voice} onClick={toggleSound}><Token icon="sound"/>{!voice&&' ×'}</button>;
  const close=<button aria-label={t('Fechar','Close')} onClick={back}>✕</button>;
  return <section ref={surface} className="wp-drive abbey-visit" data-room={id} role="dialog" aria-label={t('Visita ao Mosteiro','Monastery visit')}
    onPointerDown={e=>{
      if(voice)view.current?.sound.start();
      if(!exploring||e.target!==e.currentTarget)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const point={x:e.clientX,y:e.clientY};
      fingers.set(e.pointerId,point);tap.current=fingers.size===1?point:null;
    }}
    onPointerMove={e=>{
      const prev=fingers.get(e.pointerId);
      if(!prev||!exploring)return;
      const x=e.clientX,y=e.clientY;
      if(tap.current&&Math.hypot(x-tap.current.x,y-tap.current.y)>6)tap.current=null;
      if(fingers.size===1)view.current?.adjust((x-prev.x)*.24,(prev.y-y)*.19);
      else for(const [key,p] of fingers)if(key!==e.pointerId){
        view.current?.adjust(0,0,Math.max(5,Math.hypot(p.x-prev.x,p.y-prev.y))/Math.max(5,Math.hypot(p.x-x,p.y-y)));
      }
      fingers.set(e.pointerId,{x,y});
    }}
    onPointerUp={e=>{
      if(fingers.delete(e.pointerId)&&tap.current&&exploring){
        const rect=e.currentTarget.getBoundingClientRect();
        const i=view.current?.pick((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height,churchDetail)??-1;
        if(i>=0)inspect(i);
      }
      tap.current=null;
    }}
    onPointerCancel={()=>clear()} onWheel={e=>{if(exploring)view.current?.adjust(0,0,Math.exp(Math.sign(e.deltaY)*.12))}}>
    {exploring&&<>
      <header>
        <div className="abbey-links">
          <button data-testid="abbey-exit" onClick={exit} aria-label={t('Regressar à praça','Return to square')}><Token icon="door"/><span>{t('Praça','Square')}</span></button>
          <button data-testid="abbey-quick-map" aria-keyshortcuts="M" aria-label={t('Mapa do Mosteiro','Monastery map')} title={t('Mapa do Mosteiro (M)','Monastery map (M)')} onClick={()=>showPanel('map')}>
            <Token icon="map"/><span>{t('Mapa','Map')}</span>
          </button>
        </div>
        <strong>{story.name[lang]}</strong>
        <button onClick={flip} title={t('Mudar de câmara','Switch view')} aria-label={t('Mudar de câmara','Switch view')} aria-pressed={eyes}><Token icon={eyes?'walk':'camera'}/></button>
      </header>
      <aside>
        <CameraAxes en={en} adjust={(turn,tilt)=>view.current?.adjust(turn,tilt)}
          zoomIn={()=>view.current?.adjust(0,0,.78)} zoomOut={()=>view.current?.adjust(0,0,1.27)}/>
      </aside>
      <TravelBag en={en}>{({choose})=><>
        <Choice test="abbey-story" icon="story" label={t('História','Story')} run={choose(begin)}/>
        <Choice test="abbey-guide" icon="route" label={guided?t('Parar guia','Stop tour'):t('Visita guiada','Guided tour')} run={choose(guided?stopGuide:startGuide)}/>
        <Choice test="abbey-finds" icon="find" label={t('Detalhes','Details')} run={choose(()=>showPanel('finds'))}/>
        <Choice test="abbey-map" icon="map" label={t('Planta','Map')} run={choose(()=>showPanel('map'))}/>
        <Choice test="abbey-book" icon="passport" label={t('Passaporte','Passport')} count={data.finished.length+'/10'} run={choose(()=>showPanel('book'))}/>
        <Choice test="abbey-sound" icon="sound" label={voice?t('Silenciar','Mute'):t('Ativar som','Sound on')} run={choose(toggleSound)}/>
      </>}</TravelBag>
      {story.items.map((item,i)=><button key={i} className="abbey-marker" hidden ref={el=>{markers.current[i]=el}}
        title={item[lang]} aria-label={item[lang]} onClick={()=>inspect(i)}>{data.finds.includes(discoveryId(id,i))?'✓':'✦'}</button>)}
      {exits.map(({to},i)=>{
        const title=to<0?t('Praça','Square'):rooms[to][lang];
        return <button key={'door'+to} hidden className="abbey-marker abbey-door" ref={el=>{markers.current[story.items.length+i]=el}}
          aria-label={title} title={title} onClick={()=>{stopGuide();view.current?.through(to)}}>↗ {to<0?'⌂':to+1}</button>
      })}
      <footer>
        <div className="abbey-pad">{pad('go',t('Avançar','Forward'),'↑')}{pad('left',t('Esquerda','Left'),'↶')}{pad('right',t('Direita','Right'),'↷')}{pad('back',t('Recuar','Back'),'↓')}</div>
        {guided&&<button className="kit-stop" onClick={stopGuide}>Ⅱ {t('Parar guia','Stop tour')}</button>}
      </footer>
      {resume>0&&id===0&&!guided&&<button className="abbey-resume" onClick={()=>jump(resume)}>↪ {t('Continuar','Resume')} · {rooms[resume][lang]}</button>}
      {award&&<div className="abbey-award" role="status">★ {data.finished.length===10?t('Pequeno Explorador do Mosteiro','Little Monastery Explorer'):t('História concluída','Story complete')+' · '+data.finished.length+'/10'}</div>}
    </>}
    {panel&&<div className="abbey-scrim"><article className={panel==='map'?'abbey-atlas':''}>
      <header><strong>{panel==='map'?t('Planta do Mosteiro','Monastery map'):panel==='book'?t('Descobertas','Discoveries'):story.name[lang]}</strong>{close}</header>
      {panel==='map'&&<>
        <div className="abbey-atlas-body"><div>
        <div className="abbey-plan"><span className="abbey-north">↑ N</span>
        <button className="abbey-apse" data-testid="plan-sanctuary" aria-label={t('Cabeceira da igreja','Church sanctuary')} title={t('Cabeceira da igreja','Church sanctuary')} onClick={sanctuary}>✝</button>
        {plan.map(([left,top,width,height],i)=><button key={i} data-zone={i} data-testid={'plan-'+i} title={rooms[i][lang]} aria-label={rooms[i][lang]} aria-current={id===i} data-door={connected(i)} onClick={()=>jump(i)}
          style={{left:left+'%',top:top+'%',width:width+'%',height:height+'%'}}>{i+1}</button>)}</div>
        <div className="abbey-key"><span>● {t('Estás aqui','You are here')}</span><span>↗ {t('Ligação direta','Direct passage')}</span></div>
        <div className="abbey-treasures">{[0,1,3].map(i=><button key={i} data-testid={'church-'+i} onClick={()=>churchDetail(i)}>
          <Token icon="find"/>{stories[1].items[i][lang]}</button>)}</div>
        </div><div>
        <div className="abbey-list">{rooms.map((r,i)=><button key={i} aria-current={id===i} data-door={connected(i)} onClick={()=>jump(i)} data-testid={'room-'+i}>{connected(i)?'↗ ':''}{i+1} · {r[lang]} {data.finished.includes(i)?'★':''}</button>)}</div>
        <small>{t('7 · piso superior sobre 5 e 6  |  10 · extensão virtual','7 · upstairs above 5 and 6  |  10 · virtual extension')}</small>
        </div></div>
      </>}
      {panel==='book'&&<><Collection data={data} en={en} go={jump}/>{!saved&&<p>{t('Progresso apenas nesta sessão','Session only')}</p>}</>}
      {panel==='finds'&&story.items.map((item,i)=><button key={i} className="abbey-find" onClick={()=>inspect(i)}>{data.finds.includes(discoveryId(id,i))?'✓':'✦'} {item[lang]}</button>)}
    </article></div>}
    {detail>=0&&<div className="abbey-caption"><strong>{story.items[detail][lang]}</strong>
      <p>{clues[id][detail][lang]}</p>
      <div><button onClick={()=>inspect((detail+1)%story.items.length)}><Token icon="find"/> {t('Seguinte','Next')}</button>{close}</div></div>}
    {playing&&<>
      <header><strong>{t('Recriação','Recreation')} · {story.title[lang]}</strong>{sound}{close}</header>
      <div className="abbey-caption" data-testid="abbey-caption">
        <p aria-live="polite">{story.lines[chapter][lang]}</p>
        {failed&&<small>{t('Narração indisponível','Narration unavailable')}</small>}
        <div>
          <button aria-label={t('Repetir','Replay')} onClick={()=>{if(!chapter){clock.current=0;if(audio.current)audio.current.currentTime=0}page(0)}}>↺</button>
          <button aria-label={t('Anterior','Previous')} disabled={!chapter} onClick={()=>page(chapter-1)}>◀</button>
          <button onClick={()=>pause(!paused)}>{paused?t('▶ Continuar','▶ Resume'):t('Ⅱ Pausa','Ⅱ Pause')}</button>
          <b>{chapter+1}/6</b>
          <button data-testid="abbey-next" aria-label={chapter===5?t('Concluir','Finish'):t('Seguinte','Next')} onClick={()=>chapter===5?finish():page(chapter+1)}>{chapter===5?'✓':'▶'}</button>
        </div>
      </div>
    </>}
  </section>
}
