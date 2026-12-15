import {PadInputs} from './padInputs';
import {useEffect,useRef,useState} from 'react';
import {Match,type Sport,type Difficulty} from './match';
import {court,paintMatch} from './matchArt';
import './sports.css';

export default function Sports({sport,en,muted,exit}:{sport:Sport;en:boolean;muted:boolean;exit:()=>void}){
  const tennis=sport==='tennis',tr=(pt:string,eng:string)=>en?eng:pt;
  const title=tennis?tr('Ténis','Tennis'):tr('Futebol','Football');
  const opponent=tennis?'Rita':'Diogo';
  const [level,choose]=useState<Difficulty>();
  const levelName=level==='easy'?tr('Fácil','Easy'):tr('Desafio','Challenge');
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    return ()=>panel.close();
  },[]);
  const canvas=useRef<HTMLCanvasElement>(null),held=useRef(new PadInputs<string>());
  const [round,replay]=useState(0),[paused,pause]=useState(false);
  const [hud,score]=useState({us:0,cpu:0,serve:true,end:false,point:-1});
  const stop=useRef(exit);stop.current=exit;
  const frozen=useRef(false);frozen.current=paused;
  const pressed=useRef(0);
  const audio=useRef<AudioContext|null>(null);
  function hit(){
    if(!muted&&typeof AudioContext!=='undefined'){
      audio.current??=new AudioContext();void audio.current.resume().catch(()=>{});
    }
    pressed.current=performance.now()+140;
  }
  useEffect(()=>{
    const surface=canvas.current!,ctx=surface.getContext('2d')!;
    if(!level){
      court(ctx,tennis);
      paintMatch(ctx,new Match(sport));
      return;
    }
    const sound=()=>{
      const a=audio.current;if(!a||muted)return;
      const o=a.createOscillator(),v=a.createGain(),t=a.currentTime;
      o.frequency.value=tennis?670:210;o.frequency.exponentialRampToValueAtTime(70,t+.095);
      v.gain.value=.18;v.gain.exponentialRampToValueAtTime(.001,t+.11);
      o.connect(v).connect(a.destination);o.start();o.stop(t+.12);
    };
    const game=new Match(sport,sound,level);
    const background=document.createElement('canvas');background.width=700;background.height=780;
    court(background.getContext('2d')!,tennis);
    const keys=held.current;
    let waitForRelease=false;
    const bindings:Record<string,string>={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Space:'hit'};
    const key=(e:KeyboardEvent)=>{
      const action=bindings[e.code];
      if(!action&&!['Escape','KeyP'].includes(e.code))return;
      e.stopPropagation();e.preventDefault();
      if(e.type==='keyup')keys.delete(e.code);
      else if(!e.repeat){
        if(e.code==='Escape')stop.current();
        else if(e.code==='KeyP'){if(!game.finished){keys.clear();pause(v=>!v)}}
        else if(!frozen.current&&!game.finished){
          keys.set(e.code,action);
          if(action==='hit')hit();
        }
      }
    };
    const blur=()=>{keys.clear();pressed.current=0;if(!game.finished)pause(true)};
    const hide=()=>{if(document.hidden)blur()};
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
    window.addEventListener('blur',blur);
    let frame=0,last=performance.now(),previous='';
    const update=(now:number)=>{
      if(!frozen.current){
        const hitDown=keys.has('hit')||now<pressed.current;
        if(!hitDown)waitForRelease=false;
        if(game.pause>0&&hitDown)waitForRelease=true;
        game.advance((now-last)*.001,{x:+keys.has('right')-+keys.has('left'),y:+keys.has('down')-+keys.has('up'),hit:hitDown&&!waitForRelease});
        ctx.drawImage(background,0,0);paintMatch(ctx,game);
        const [us,cpu]=game.scores,point=game.pause>0?game.last:-1;
        const id=[us,cpu,point,game.serve].join('/');
        if(id!==previous){score({us,cpu,point,serve:game.serve,end:game.finished});previous=id}
      }
      last=now;
      if(!game.finished)frame=requestAnimationFrame(update);
    };
    frame=requestAnimationFrame(update);
    return ()=>{
      cancelAnimationFrame(frame);keys.clear();pressed.current=0;
      window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hide);
      void audio.current?.close();audio.current=null;
    };
  },[round,tennis,sport,muted,level]);
  const selectLevel=()=>{pause(false);choose(undefined);score({us:0,cpu:0,serve:true,end:false,point:-1})};
  const pad=(action:string,label:string,text:string)=><button key={action} aria-label={label} data-pad={action}
    {...held.current.pad(action,action==='hit'?hit:undefined)}>{text}</button>;
  const action=tennis?(hud.serve?tr('Servir','Serve'):tr('Bater','Hit')):tr('Rematar','Shoot');
  return <dialog ref={dialog} className="wp-sport" aria-label={title} onCancel={e=>{e.preventDefault();exit()}}>
    <header><button onClick={exit}>× {tr('Sair','Exit')}</button>
      <div><small>{title}{level&&'  /  '+levelName}</small>
      <strong aria-live="polite"><i/> {tr('Tu','You')} {hud.us} – {hud.cpu} {opponent} <i/></strong></div>
      {level?<button disabled={hud.end} onClick={()=>{held.current.clear();pause(!paused)}}>{paused?tr('Retomar','Resume'):tr('Pausa','Pause')}</button>:<span/>}
    </header>
    <div className="sport-board">
      <canvas ref={canvas} width="700" height="780" aria-label={title}/>
      {!level&&<section className="sport-choice">
        <small>{tennis?tr('Clube de Ténis','Tennis Club'):tr('Estádio Municipal','Municipal Stadium')} · Alcobaça</small>
        <h2>{tr('Joga contra ','Play against ')}{opponent}</h2>
        <p>{tr('Escolhe o nível','Choose your level')}</p>
        <button onClick={()=>choose('easy')}><b>{tr('Fácil','Easy')}</b><span>
          {tennis?tr('A Rita joga devagar. Ajudamos-te a chegar à bola.','Rita plays slowly. We help you reach the ball.'):tr('O Diogo corre devagar e tens ajuda na pontaria.','Diogo runs slowly and you get help aiming.')}</span></button>
        <button onClick={()=>choose('challenge')}><b>{tr('Desafio','Challenge')}</b><span>
          {tennis?tr('Trocas rápidas. Controla a posição e a direção.','Faster rallies. Control your position and aim.'):tr('Defesas rápidas. Escolhe o canto da baliza.','Quick defenders. Aim for the corner of the goal.')}</span></button>
      </section>}
      {level&&(paused||hud.point>=0||hud.end)&&<div className="sport-note">
        {hud.end?(hud.us>hud.cpu?tr('Ganhaste!','You won!'):opponent+tr(' ganhou!',' wins!')):paused?tr('Em pausa','Paused'):
          (tennis?tr('Ponto','Point'):tr('Golo','Goal'))+' · '+(hud.point?opponent:tr('Tu','You'))}
        {paused&&!hud.end&&<button onClick={()=>pause(false)}>{tr('Retomar','Resume')}</button>}
        {(paused||hud.end)&&<button onClick={selectLevel}>{tr('Mudar de nível','Change level')}</button>}
        {hud.end&&<button onClick={()=>{pause(false);replay(round+1)}}>{tr('Jogar outra vez','Play again')}</button>}
      </div>}
    </div>
    <footer inert={!level||paused||hud.end}><div className="sport-arrows">
      {pad('left',tr('Esquerda','Left'),'←')}{pad('up',tr('Frente','Up'),'↑')}{pad('right',tr('Direita','Right'),'→')}{pad('down',tr('Recuar','Down'),'↓')}
    </div>
      <div><b>{tennis?tr('Primeiro a 5 pontos','First to 5 points'):tr('Primeiro a 3 golos','First to 3 goals')}</b>
        <span>{tennis?tr('Mantém o botão premido para devolver a bola.','Hold to return the ball.'):level==='easy'?tr('Aproxima-te e remata. A pontaria é automática.','Get close and shoot. Aiming is automatic.'):tr('Aproxima-te da bola e aponta com as setas.','Run to the ball and aim with the arrows.')}</span>
        <small>WASD / ↑↓←→  ·  {tr('Espaço','Space')}  ·  P</small>
      </div>{pad('hit',action,action)}</footer>
  </dialog>
}
