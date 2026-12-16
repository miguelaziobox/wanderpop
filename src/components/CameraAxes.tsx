import {useEffect, useRef, useState} from 'react';
import './cameraAxes.css';

const directions = [
  ['up', 0, 4, 'Inclinar para o horizonte', 'Tilt toward horizon'],
  ['right', 6, 0, 'Rodar à direita', 'Rotate right'],
  ['down', 0, -4, 'Inclinar para o chão', 'Tilt toward ground'],
  ['left', -6, 0, 'Rodar à esquerda', 'Rotate left'],
] as const;

export function CameraAxes({en, adjust}: {
  en: boolean;
  adjust: (bearing: number, pitch: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const frame = useRef(0);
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

  const label = en ? 'Rotate and tilt camera' : 'Rodar e inclinar a vista';
  return <div className="camera-axes" onContextMenu={e => e.preventDefault()}>
    <button type="button" className="wp-zoom-btn" data-testid="camera-axes"
      aria-label={label} title={label} aria-expanded={open}
      onClick={() => {stop(); setOpen(!open)}}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="2"/>
        <path d="M12 9V2m-3 3 3-3 3 3M12 15v7m-3-3 3 3 3-3M9 12H2m3-3-3 3 3 3m10-3h7m-3-3 3 3-3 3"/>
      </svg>
    </button>
    {open && <div className="camera-pad" role="group" aria-label={label}>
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
