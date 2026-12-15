import type {PointerEvent,MouseEvent} from 'react';

// Each physical key or finger owns one action. Two fingers can steer and
// accelerate together, and releasing either keeps the other action held.
export class PadInputs<K extends string>{
  private held=new Map<string,K>();
  private buttons=new Map<string,HTMLButtonElement>();
  has(action:K){
    for(const a of this.held.values())if(a===action)return true;
    return false;
  }
  set(key:string,action:K,button?:HTMLButtonElement){
    this.delete(key);
    this.held.set(key,action);
    if(button){
      this.buttons.set(key,button);
      button.dataset.held='true';
    }
  }
  delete(key:string){
    this.held.delete(key);
    const button=this.buttons.get(key);
    this.buttons.delete(key);
    if(button&&![...this.buttons.values()].includes(button))delete button.dataset.held;
  }
  clear(){
    this.buttons.forEach(b=>delete b.dataset.held);
    this.held.clear();this.buttons.clear();
  }
  pad(action:K,press?:()=>void){
    const release=(e:PointerEvent<HTMLButtonElement>)=>this.delete(String(e.pointerId));
    return {
      'data-control':action,
      onContextMenu:(e:MouseEvent<HTMLButtonElement>)=>e.preventDefault(),
      onPointerDown:(e:PointerEvent<HTMLButtonElement>)=>{
        e.currentTarget.setPointerCapture(e.pointerId);
        this.set(String(e.pointerId),action,e.currentTarget);
        press?.();
      },
      onPointerMove:(e:PointerEvent<HTMLButtonElement>)=>{
        const key=String(e.pointerId);
        if(press||!this.held.has(key)||!e.currentTarget.hasPointerCapture(e.pointerId))return;
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>('button[data-control]');
        if(target&&target!==this.buttons.get(key)&&target.parentElement===e.currentTarget.parentElement)
          this.set(key,target.dataset.control as K,target);
      },
      onPointerUp:release,onPointerCancel:release,onLostPointerCapture:release
    };
  }
}
