import extraNames from './alcobacaStreetNames.json';
import {overlap,type Body,type Traffic} from './Traffic';
import type {WalkSpace} from './WalkSpace';
import type {WalkGraph} from '@/schemas/citySchema';
import type {LocalGeoProjection} from '@/geo/projections';

export type CarChoice={color:string;shape:number;x?:number;y?:number;heading?:number;agent?:number};
export const cars=[
  {color:'#d94828',shape:0,pt:'Cereja',en:'Cherry'},
  {color:'#297563',shape:1,pt:'Pinheiro',en:'Pine'},
  {color:'#ecac32',shape:.5,pt:'Mel',en:'Honey'}
];
type Surface=(x:number,y:number)=>number|undefined;
export type Controls={gas:boolean;reverse:boolean;left:boolean;right:boolean;brake:boolean};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b));
const approach=(a:number,b:number,d:number)=>a+clamp(b-a,-d,d);
const path=new Set(['footway','steps','path','pedestrian','cycleway']);
export type Segment={x:number;y:number;dx:number;dy:number;length:number;lane:number;name:string};

export function driveSegments(graph:Pick<WalkGraph,'nodes'|'edges'>,proj:LocalGeoProjection){
  const nodes=new Map(graph.nodes.map(n=>[n.id,proj.lonLatToLocal(n.lon,n.lat)]));
  const result:Segment[]=[];
  for(const e of graph.edges){
    if(path.has(e.highway))continue;
    const a=nodes.get(e.from),b=nodes.get(e.to);
    if(!a||!b)continue;
    const length=Math.hypot(b.x-a.x,b.y-a.y);
    if(length<.025)continue;
    const lane=e.highway==='primary'?1.5:['secondary','tertiary'].includes(e.highway)?1.16:e.highway==='residential'?.8:0;
    result.push({x:a.x,y:a.y,dx:(b.x-a.x)/length,dy:(b.y-a.y)/length,length,lane,name:e.name||(extraNames as Record<string,string>)[e.osmId??'']||''});
  }
  return result;
}

export class Driver implements Body{
  readonly car=true;
  readonly id=-2;
  x=0;y=0;z=0;dx=1;dy=0;v=0;steer=0;pitch=0;roll=0;distance=0;wheelAngle=0;
  contact='';roadName='';heading=0;camera=0;braking=false;
  cockpit=false;
  private hold=0;
  private edgeX=0;
  private edgeY=0;
  nearbyStreet='';
  private label(){
    let best=Infinity,near=180**2,street='',neighbour='';
    for(const r of this.roads){
      const t=clamp((this.x-r.x)*r.dx+(this.y-r.y)*r.dy,0,r.length);
      const d=(r.x+t*r.dx-this.x)**2+(r.y+t*r.dy-this.y)**2;
      if(r.name&&d<near){near=d;neighbour=r.name}
      const score=d+3*(1-Math.abs(r.dx*this.dx+r.dy*this.dy));
      if(score<best){best=score;street=r.name}
    }
    this.roadName=street;this.nearbyStreet=neighbour;this.lastLabel=this.distance;
  }
  private lastLabel=-10;
  private reverseDelay=0;
  constructor(private surface:Surface,private space:WalkSpace,private traffic:Traffic,private roads:Segment[],readonly choice:CarChoice=cars[0]){}
  private obstruction(p:Body){
    for(const d of [-1.23,0,1.23]){
      const x=p.x+p.dx*d,y=p.y+p.dy*d;
      if(!this.space.clear(x,y,.91))return 'wall';
      for(const s of [-.86,.86]){
        const u=x-p.dy*s,v=y+p.dx*s;
        if(!Number.isFinite(this.surface(u,v))){this.edgeX=u;this.edgeY=v;return 'edge'}
      }
    }
    for(const a of this.traffic.agents){
      if(Math.abs(a.x-p.x)<6&&Math.abs(a.y-p.y)<6&&overlap(p,a))return a.car?'traffic':'person';
    }
    if(this.traffic.traveler&&overlap(p,this.traffic.traveler))return 'person';
    return '';
  }
  // Estimate the local inward normal from the actual deck at the offending tyre.
  // This also works across shared triangles and in reverse, without snapping
  // to a different centreline at intersections.
  private slide(travel:number){
    let nx=0,ny=0;
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,u=Math.cos(a),v=Math.sin(a);
      if(Number.isFinite(this.surface(this.edgeX+.55*u,this.edgeY+.55*v))){nx+=u;ny+=v}
    }
    const length=Math.hypot(nx,ny);
    if(length<.1)return 'edge';
    nx/=length;ny/=length;
    const sign=this.dx*ny-this.dy*nx>=0?1:-1;
    const tx=sign*ny,ty=-sign*nx;
    const diff=Math.atan2(this.dx*ty-this.dy*tx,this.dx*tx+this.dy*ty);
    const turn=clamp(diff,-Math.abs(travel)*.57,Math.abs(travel)*.57);
    // Rotate progressively parallel to the kerb. At a pinched corner try
    // progressively more inward motion, always validating the entire pose.
    for(const angle of [turn,0]){
      const heading=this.heading+angle,dx=Math.cos(heading),dy=Math.sin(heading);
      for(const inset of [0,.14,.35,.7,1.3]){
        const step=travel/Math.hypot(1,inset);
        const x=this.x+tx*step+nx*inset*Math.abs(step);
        const y=this.y+ty*step+ny*inset*Math.abs(step);
        if(!Number.isFinite(this.surface(x,y)))continue;
        const blocked=this.obstruction({x,y,dx,dy,v:this.v,car:true,id:this.id});
        if(blocked==='edge')continue;
        if(blocked)return blocked;
        this.x=x;this.y=y;this.dx=dx;this.dy=dy;this.heading=heading;
        this.steer*=.65;
        return '';
      }
    }
    return 'edge';
  }
  private nearby(x:number,y:number){
    return this.roads.map(r=>{
      const t=clamp((x-r.x)*r.dx+(y-r.y)*r.dy,0,r.length);
      const d=(r.x+t*r.dx-x)**2+(r.y+t*r.dy-y)**2;
      return {r,t,d};
    });
  }
  spawn(x:number,y:number,angle:number){
    const choices=this.nearby(x,y);
    choices.sort((a,b)=>a.d-b.d);
    // Take over the actual traffic pose when it fits. A parked car or a
    // blocked lane starts on the nearest free drivable stretch instead.
    if(this.choice.agent!==undefined&&x===this.choice.x&&y===this.choice.y&&angle===this.choice.heading){
      const dx=Math.cos(angle),dy=Math.sin(angle),z=this.surface(x,y);
      if(z!==undefined&&!this.obstruction({x,y,dx,dy,v:0,car:true,id:this.id})){
        Object.assign(this,{x,y,z,dx,dy,heading:angle,camera:angle,roadName:choices[0]?.r.name??''});
        this.align();this.label();return true;
      }
    }
    for(const {r,t} of choices){
      const sign=r.dx*Math.cos(angle)+r.dy*Math.sin(angle)>=0?1:-1;
      const dx=r.dx*sign,dy=r.dy*sign;
      for(const d of [t,clamp(t,Math.min(3,r.length/2),Math.max(r.length-3,r.length/2)),r.length/2,t+6,t-6,t+13,t-13]){
        if(d<0||d>r.length)continue;
        for(const lane of [r.lane,0]){
          const u=r.x+d*r.dx+dy*lane,v=r.y+d*r.dy-dx*lane;
          const z=this.surface(u,v);
          if(z===undefined||this.obstruction({x:u,y:v,dx,dy,v:0,car:true,id:this.id}))continue;
          Object.assign(this,{x:u,y:v,z,dx,dy,v:0,steer:0,contact:'',heading:Math.atan2(dy,dx),roadName:r.name});
          this.camera=this.heading;this.lastLabel=this.distance;this.reverseDelay=this.hold=0;
          this.align();this.label();return true;
        }
      }
    }
    return false;
  }
  private align(){
    const sample=(u:number,v:number)=>this.surface(this.x+this.dx*u-this.dy*v,this.y+this.dy*u+this.dx*v)??this.z;
    const fl=sample(1.23,.68),fr=sample(1.23,-.68),bl=sample(-1.23,.68),br=sample(-1.23,-.68);
    this.pitch=Math.atan((fl+fr-bl-br)/4.92);
    this.roll=0; // The suspension absorbs residual crossfall at junctions.
    this.z=(fl+fr+bl+br)*.25;
  }
  advance(seconds:number,keys:Controls){
    const dt=clamp(seconds,0,.15),steps=Math.ceil(dt*100);
    // End the frame at a solid impact. A remaining integration substep
    // must not immediately accelerate the car back into the obstacle.
    for(let i=0;i<steps;i++)if(this.step(dt/steps,keys))break;
    this.camera+=Math.atan2(Math.sin(this.heading-this.camera),Math.cos(this.heading-this.camera))*(1-Math.exp(-7*dt));
    if(this.distance-this.lastLabel>2)this.label();
  }
  private step(dt:number,k:Controls){
    this.hold-=dt;
    if(this.hold<=0)this.contact='';
    const throttle=Number(k.gas)-Number(k.reverse);
    const lock=.58/(1+.012*this.v*this.v);
    this.steer=approach(this.steer,(Number(k.left)-Number(k.right))*lock,dt*1.95);
    this.braking=k.brake||throttle*this.v<0;
    if(this.braking){
      this.v=approach(this.v,0,dt*(k.brake?10:7));
      this.reverseDelay=.23;
    }else if(this.reverseDelay>0&&this.v===0){
      this.reverseDelay-=dt;
    }else{
      const power=throttle*(throttle<0?3.5:4.7);
      const drag=.64+.018*this.v*this.v;
      this.v=clamp(approach(this.v+(power-9.81*Math.sin(this.pitch))*dt,0,drag*dt),-5,13.89);
      if(!throttle&&Math.abs(this.v)<.08)this.v=0;
    }
    if(!this.v)return;
    const travel=this.v*dt*Math.cos(this.pitch);
    // Bicycle model referenced to the chassis midpoint, 1.23 m ahead of the rear axle.
    const slip=Math.atan(.5*Math.tan(this.steer));
    const turn=travel*Math.sin(slip)/1.23;
    const heading=this.heading+turn;
    const x=this.x+travel*Math.cos(this.heading+slip+turn*.5),y=this.y+travel*Math.sin(this.heading+slip+turn*.5);
    const dx=Math.cos(heading),dy=Math.sin(heading);
    const z=this.surface(x,y);
    if(z===undefined){this.edgeX=x;this.edgeY=y}
    const hit=z===undefined?'edge':this.obstruction({x,y,dx,dy,v:this.v,car:true,id:this.id});
    if(hit){
      const blocked=hit==='edge'?this.slide(travel):hit;
      if(blocked){this.contact=blocked;this.hold=.55;this.v=0;return true}
      this.contact='edge';this.hold=.3;
    }else{
      this.x=x;this.y=y;this.dx=dx;this.dy=dy;this.heading=heading;
    }
    this.distance+=Math.abs(this.v)*dt;
    this.wheelAngle=(this.wheelAngle+this.v*dt/.36)%(2*Math.PI);
    this.align();
  }
}
