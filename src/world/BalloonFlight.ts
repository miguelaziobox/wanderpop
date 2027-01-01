import {fullIndices} from './DrawRuns';
import type {BufferGeometry} from 'three';
import type {Ground,XY} from './PublicRealm';

export const square={x:-157,y:-77};
export const maxLift=120;
export type FlightKey='forward'|'back'|'left'|'right'|'rise'|'lower'|'boost';
type Bounds={minX:number;maxX:number;minY:number;maxY:number};
const step=5;
const cell=(x:number,y:number)=>x*4096+y;
const index=(x:number)=>Math.round(x/step);

// The terrain bounds define the flight area. Roof data only affects clearance.
export class Airspace{
  private roofs=new Map<number,number>();
  private scanned=new WeakSet<BufferGeometry>();
  constructor(overview:Record<string,[number,number,XY[][]][]>,readonly ground:Ground,readonly bounds:Bounds){
    for(const group of Object.values(overview))for(const [height,,[ring]] of group){
      const top=Math.max(...ring.map(([x,y])=>ground(x,y)))+height+Math.min(4.5,height*.3);
      // Fill the outer outline including inner courtyards and narrow wings.
      const rows=ring.map(p=>index(p[1]));
      for(let j=Math.min(...rows);j<=Math.max(...rows);j++){
        const y=j*step,crossings:number[]=[];
        for(let i=0,k=ring.length-1;i<ring.length;k=i++){
          const [a,b]=ring[k],[c,d]=ring[i];
          if((b>y)!==(d>y))crossings.push(index(a+(y-b)*(c-a)/(d-b)));
        }
        crossings.sort((a,b)=>a-b);
        for(let k=0;k<crossings.length;k+=2)
          for(let i=crossings[k];i<=crossings[k+1];i++)this.raise(i,j,top);
      }
      for(const [x,y] of ring)this.raise(index(x),index(y),top);
    }
  }
  private raise(i:number,j:number,z:number){
    const key=cell(i,j);
    if(z>(this.roofs.get(key)??-Infinity))this.roofs.set(key,z);
  }
  // Include custom towers, chimneys and skylights. Cache the upper bound
  // of each triangle in local metres, independent of the unfolding animation.
  include(geometry:BufferGeometry,x:number,y:number){
    if(this.scanned.has(geometry)||!geometry.index)return;
    this.scanned.add(geometry);
    const p=geometry.getAttribute('position'),ids=fullIndices(geometry)!;
    for(let n=0;n<ids.length;n+=3){
      const a=ids[n],b=ids[n+1],c=ids[n+2];
      const z=Math.max(p.getZ(a),p.getZ(b),p.getZ(c));
      const l=index(x+Math.min(p.getX(a),p.getX(b),p.getX(c)));
      const r=index(x+Math.max(p.getX(a),p.getX(b),p.getX(c)));
      const s=index(y+Math.min(p.getY(a),p.getY(b),p.getY(c)));
      const t=index(y+Math.max(p.getY(a),p.getY(b),p.getY(c)));
      for(let i=l;i<=r;i++)for(let j=s;j<=t;j++)this.raise(i,j,z);
    }
  }
  contains(x:number,y:number){
    const b=this.bounds;
    return x>=b.minX&&x<=b.maxX&&y>=b.minY&&y<=b.maxY;
  }
  floor(x:number,y:number){
    // A continuous slope towards approaching roofs avoids steps at cell
    // boundaries. Keep the whole basket clear including half a cell diagonal.
    let z=this.ground(x,y)+27;
    const u=index(x),v=index(y);
    for(let i=u-15;i<=u+15;i++)for(let j=v-15;j<=v+15;j++){
      const top=this.roofs.get(cell(i,j));
      if(top===undefined||top+7<=z)continue;
      const distance=Math.hypot(x-i*step,y-j*step);
      z=Math.max(z,top+7-Math.max(0,distance-5.5)*.38);
    }
    return z;
  }
}

export class BalloonFlight{
  readonly maxLift=maxLift;
  x=square.x;
  y=square.y;
  bearing=85;
  speed=0;
  lift=10;
  fast=false;
  orbit=0;
  private steerWithView=true;
  get steeringByView(){return this.steerWithView}
  rangeFactor=1;
  pitch=67;
  get cameraBearing(){return this.bearing-this.orbit*180/Math.PI}
  toggleSteering(){
    this.steerWithView=!this.steerWithView;
    if(this.steerWithView){
      // Adopt the current view without snapping the camera back to the old course.
      this.bearing=this.cameraBearing;
      this.orbit=0;
    }
  }
  adjustView(turn:number,scale=1,tilt=0){
    if(this.steerWithView)this.bearing-=turn*180/Math.PI;
    else this.orbit=(this.orbit+turn)%(Math.PI*2);
    this.rangeFactor=Math.max(.56,Math.min(1.7,this.rangeFactor*scale));
    this.pitch=Math.max(38,Math.min(79,this.pitch+tilt));
  }
  centerView(){this.orbit=0;this.rangeFactor=1;this.pitch=67}
  edge=false;
  z:number;
  private elapsed=0;
  constructor(readonly area:Airspace,private launchZ:number,still=false){
    this.z=launchZ;
    if(still)this.elapsed=2;
    this.advance(0,()=>false);
  }
  get airborne(){return this.elapsed>=2}
  advance(seconds:number,held:(action:FlightKey)=>boolean){
    const dt=Math.max(0,Math.min(seconds,.12));
    if(!this.airborne){
      this.elapsed+=dt;
      const t=Math.max(0,Math.min(1,(this.elapsed-.32)/1.68));
      this.z=this.launchZ+(this.area.floor(this.x,this.y)+this.lift-this.launchZ)*t*t*(3-2*t);
      return;
    }
    const axis=(a:FlightKey,b:FlightKey)=>Number(held(a))-Number(held(b));
    this.bearing+=axis('right','left')*dt*56;
    this.lift=Math.max(0,Math.min(maxLift,this.lift+axis('rise','lower')*dt*12));
    const target=axis('forward','back')*15*(this.fast||held('boost')?2:1);
    if(this.speed*target<0)this.speed=0;
    this.speed+=(target-this.speed)*(1-Math.exp(-dt*3.4));
    if(Math.abs(this.speed)<.02)this.speed=0;
    const angle=this.bearing*Math.PI/180;
    // Clip the last step to the terrain, including at double speed.
    const b=this.area.bounds;
    const x=this.x+Math.sin(angle)*this.speed*dt,y=this.y+Math.cos(angle)*this.speed*dt;
    this.edge=!this.area.contains(x,y);
    this.x=Math.max(b.minX,Math.min(b.maxX,x));
    this.y=Math.max(b.minY,Math.min(b.maxY,y));
    if(this.edge)this.speed=0;
    this.z=this.area.floor(this.x,this.y)+this.lift;
  }
}
