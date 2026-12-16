import type {PointerEvent} from 'react';

type Point={clientX:number;clientY:number};
const distance=(a:Point,b:Point)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
const lock=110*Math.PI/180;

export class DriveGestures{
  private touches=new Map<number,Point>();
  private grip?:{id:number;x:number;y:number;last:number};
  steering?:number;
  clear(){
    this.touches.clear();
    this.grip=undefined;
    this.steering=undefined;
  }
  startView(e:PointerEvent){
    if(e.currentTarget!==e.target||this.touches.size>=2)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    this.touches.set(e.pointerId,{clientX:e.clientX,clientY:e.clientY});
  }
  moveView(e:PointerEvent,d:{adjustView:(turn:number,scale?:number,tilt?:number)=>void}){
    const p=this.touches.get(e.pointerId);
    if(!p)return;
    if(this.touches.size===1){
      d.adjustView((e.clientX-p.clientX)*2*Math.PI/Math.max(300,e.currentTarget.clientWidth*.8),1,
        (e.clientY-p.clientY)*70/Math.max(300,e.currentTarget.clientHeight||0));
    }else{
      for(const q of this.touches.values())if(p!==q)
        d.adjustView(0,Math.max(12,distance(p,q))/Math.max(12,distance(e,q)));
    }
    p.clientX=e.clientX;p.clientY=e.clientY;
  }
  startWheel(e:PointerEvent){
    if(this.grip)return;
    const rect=e.currentTarget.getBoundingClientRect();
    const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    e.currentTarget.setPointerCapture(e.pointerId);
    this.grip={id:e.pointerId,x,y,last:Math.atan2(e.clientY-y,e.clientX-x)};
    this.steering=0;
  }
  moveWheel(e:PointerEvent){
    const g=this.grip;
    if(!g||g.id!==e.pointerId||Math.hypot(e.clientX-g.x,e.clientY-g.y)<10)return;
    const angle=Math.atan2(e.clientY-g.y,e.clientX-g.x);
    const change=Math.atan2(Math.sin(angle-g.last),Math.cos(angle-g.last));
    this.steering=Math.min(1,Math.max(-1,(this.steering??0)-change/lock));
    g.last=angle;
  }
  release(id:number){
    this.touches.delete(id);
    if(this.grip?.id===id){this.grip=undefined;this.steering=undefined}
  }
}
