import type {CameraGuard} from './CameraGuard';
import type {Traffic} from './Traffic';
import type {WalkSpace} from './WalkSpace';

export type WalkKeys={forward:boolean;back:boolean;left:boolean;right:boolean};
export const views=['behind','front','eyes'] as const;
export type WalkView=typeof views[number];
export const paces=[.8,1.5,3.6] as const;
type Bounds={minX:number;maxX:number;minY:number;maxY:number};
const rad=Math.PI/180;
const radius=.41;

// East/north in local metres. Heading is clockwise from north, like the map.
export class FootTour {
  view:WalkView='behind';
  pace=1;
  distance=0;
  velocity=0;
  blocked=false;
  x=0;y=0;z=0;
  bearing=0;
  private reach=1;
  private slope=0;
  private tilt=0;
  private turnDelta=0;
  private tiltDelta=0;

  // Accumulate pointer motion between display frames, including a second
  // finger while the first one holds the forward control.
  look(horizontal:number,vertical:number){
    this.turnDelta+=horizontal;
    if(this.view==='eyes')this.tiltDelta+=vertical;
  }

  constructor(private bounds:Bounds,private space:WalkSpace,private traffic:Traffic,
    private ground:(x:number,y:number)=>number,private guard:CameraGuard){}

  get dx(){return Math.sin(this.bearing*rad)}
  get dy(){return Math.cos(this.bearing*rad)}
  get cameraBearing(){return this.bearing+(this.view==='front'?180:0)}

  private clear(x:number,y:number){
    const b=this.bounds;
    if(x<b.minX||x>b.maxX||y<b.minY||y>b.maxY||!this.space.clear(x,y,radius))return false;
    for(const a of this.traffic.agents){
      const u=x-a.x,v=y-a.y;
      if(Math.abs(u)>3||Math.abs(v)>3)continue;
      if(a.car?Math.abs(u*a.dx+v*a.dy)<2.78&&Math.abs(u*a.dy-v*a.dx)<1.36:u*u+v*v<.56)return false;
    }
    return true;
  }

  spawn(x:number,y:number,bearing:number){
    // Search outwards from the selected point, including large public buildings.
    const b=this.bounds;
    if(x<b.minX||x>b.maxX||y<b.minY||y>b.maxY)return false;
    for(let i=0;i<=48;i++){
      const count=i?32:1;
      for(let j=0;j<count;j++){
        const angle=j*2*Math.PI/count;
        const u=x+i*.8*Math.cos(angle),v=y+i*.8*Math.sin(angle);
        if(!this.clear(u,v))continue;
        this.x=u;this.y=v;this.z=this.ground(u,v);
        this.bearing=bearing;
        return true;
      }
    }
    return false;
  }

  advance(seconds:number,keys:WalkKeys){
    const looked=this.turnDelta!==0||this.tiltDelta!==0;
    this.bearing=(this.bearing+this.turnDelta)%360;
    this.tilt=this.view==='eyes'?Math.max(-32,Math.min(45,this.tilt+this.tiltDelta)):0;
    this.turnDelta=this.tiltDelta=0;
    const dt=Math.max(0,Math.min(seconds,.15));
    const turn=Number(keys.right)-Number(keys.left);
    const input=Number(keys.forward)-Number(keys.back);
    const speed=paces[this.pace]*input*(input<0?.65:1);
    const steps=Math.max(1,Math.ceil(dt/.025));
    let moved=0;
    for(let i=0;i<steps;i++){
      this.bearing=(this.bearing+turn*104*dt/steps+360)%360;
      if(!input)continue;
      const len=speed*dt/steps;
      const x=this.x,y=this.y;
      // Try the intended stride, then slide along a free tangent. No road or graph snapping.
      for(const angle of [0,30,-30,60,-60,80,-80]){
        const a=(this.bearing+angle)*rad,amount=len*Math.cos(angle*rad);
        const dx=Math.sin(a),dy=Math.cos(a),u=x+dx*amount,v=y+dy*amount;
        if(!this.clear(u,v)||!this.traffic.canWalk(x,y,input*dx,input*dy))continue;
        this.x=u;this.y=v;this.z=this.ground(u,v);
        moved+=Math.abs(amount);
        break;
      }
    }
    this.distance+=moved;
    this.velocity=dt?input*moved/dt:0;
    this.blocked=!!input&&moved<.00001;
    const rise=this.ground(this.x+this.dx*2,this.y+this.dy*2)-this.z;
    this.slope+=(Math.max(-.25,Math.min(.25,Math.atan2(rise,2)))-this.slope)*(1-Math.exp(-dt*5));
    return looked;
  }

  // The scene is shifted vertically by -z before drawing. Use the same lens
  // for every view so the map's pitch/zoom caps never change the framing.
  camera(dt:number,portrait:boolean){
    const front=this.view==='front',eye=this.view==='eyes';
    const dx=this.dx*(front?-1:1),dy=this.dy*(front?-1:1);
    if(eye)return {x:this.x,y:this.y,height:1.61,dx,dy,pitch:86+this.slope/rad+this.tilt,fov:portrait?78:66};
    const range=front?4.7:6.4;
    const elevation=front?.21:.58;
    const target=front?1.03:1.24;
    const desired=range*Math.cos(elevation);
    let allowed=desired;
    // Rotate the boom up near obstacles, keeping the subject the same size.
    for(let i=.18;i<desired+.18;i+=.18){
      const t=Math.min(i,desired);
      if(!this.guard.clear({x:this.x-dx*t,y:this.y-dy*t,z:this.z+target+t*Math.tan(elevation)},.23)){
        allowed=Math.max(.035,t-.23);
        break;
      }
    }
    const limit=allowed/desired;
    this.reach=Math.min(limit,this.reach+(1-this.reach)*(1-Math.exp(-dt*5)));
    const horizontal=desired*this.reach;
    const height=Math.sqrt(range*range-horizontal*horizontal);
    return {x:this.x-dx*horizontal,y:this.y-dy*horizontal,height:target+height,dx,dy,
      pitch:Math.atan2(horizontal,height)/rad,fov:portrait?59:47};
  }
}
