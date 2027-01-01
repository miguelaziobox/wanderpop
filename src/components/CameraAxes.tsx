import {useEffect, useRef, useState} from 'react';
import './cameraAxes.css';
import {Token} from './TravelBag';

const directions = [
  ['up', 0, 4, 'Inclinar para o horizonte', 'Tilt toward horizon'],
  ['right', 6, 0, 'Rodar à direita', 'Rotate right'],
  ['down', 0, -4, 'Inclinar para o chão', 'Tilt toward ground'],
  ['left', -6, 0, 'Rodar à esquerda', 'Rotate left'],
] as const;

export function CameraAxes({en, adjust, zoomIn,zoomOut}: {
  zoomIn?:()=>void;zoomOut?:()=>void;
  en: boolean;
  adjust: (bearing: number, pitch: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const frame = useRef(0);
  const drag=useRef<{id:number;x:number;y:number;moved:boolean}|null>(null);
  const stop = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };
  useEffect(() => {
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, []);

  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    const dismiss=(e:PointerEvent)=>{if(!host.current?.contains(e.target as Node)){stop();setOpen(false)}};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){stop();setOpen(false);e.stopPropagation()}};
    document.addEventListener('pointerdown',dismiss,true);
    window.addEventListener('keydown',escape,true);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      window.removeEventListener('keydown',escape,true);
    }
  },[open]);
  const label = (en ? 'Rotate and tilt camera' : 'Rodar e inclinar a vista')+
    (zoomIn?(en?' · Drag or tap':' · Arrastar ou tocar'):'');
  return <div ref={host} className="camera-axes" onContextMenu={e => e.preventDefault()}>
    <button type="button" className="wp-zoom-btn" data-testid="camera-axes"
      aria-label={label} title={label} aria-expanded={open}
      onPointerDown={e=>{
        if(!zoomIn||!e.isPrimary||e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      }}
      onPointerMove={e=>{
        const p=drag.current;
        if(!p||p.id!==e.pointerId||!e.currentTarget.hasPointerCapture(p.id))return;
        const dx=e.clientX-p.x,dy=e.clientY-p.y;
        if(!p.moved&&Math.hypot(dx,dy)<6)return;
        p.moved=true;p.x=e.clientX;p.y=e.clientY;
        adjust(dx*.45,-dy*.3);
      }}
      onPointerCancel={()=>{drag.current=null}}
      onClick={e=>{stop();if(!e.detail||!drag.current?.moved)setOpen(!open);drag.current=null}}>
      <Token icon={zoomIn?'compass':'camera'}/>
    </button>
    {open && <div className="camera-pad" role="group" aria-label={label}>
      {zoomIn&&<button type="button" className="kit-in" data-testid="zoom-in-btn" onClick={zoomIn} aria-label={en?'Zoom in':'Aproximar'}>+</button>}
      {zoomOut&&<button type="button" className="kit-out" data-testid="zoom-out-btn" onClick={zoomOut} aria-label={en?'Zoom out':'Afastar'}>−</button>}
      {directions.map(([id, turn, tilt, pt, english], index) =>
        <button type="button" key={id} data-axis={id} aria-label={en ? english : pt}
          title={en ? english : pt}
          onPointerDown={e => {
            if (e.button !== 0 || frame.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            adjust(turn, tilt);
            let last = performance.now() + 240;
            const repeat = (now: number) => {
              if (now > last) {
                const scale = Math.min(now - last, 64) / 80;
                adjust(turn * scale, tilt * scale);
                last = now;
              }
              frame.current = requestAnimationFrame(repeat);
            };
            frame.current = requestAnimationFrame(repeat);
          }}
          onLostPointerCapture={stop} onPointerCancel={stop} onPointerUp={stop}
          onClick={e => {if (e.detail === 0) adjust(turn, tilt)}}>
          <svg viewBox="0 0 24 24" aria-hidden="true" style={{transform:'rotate('+index*90+'deg)'}}>
            <path d="M5 11 12 4 19 11M12 4V20"/>
          </svg>
        </button>)}
      <button type="button" className="camera-close" aria-label={en ? 'Close' : 'Fechar'}
        onClick={() => {stop(); setOpen(false)}}>×</button>
    </div>}
  </div>;
}
