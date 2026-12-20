import type {Ground,XY} from './PublicRealm';

type Eye={x:number;y:number;z:number};
type Block={rings:XY[][];top:number;underside:number};
const cell=(x:number,y:number)=>Math.floor(x/24)*4096+Math.floor(y/24);

// The eye can fly over a roof and enter an open courtyard. Check the
// footprint even when its detailed mesh has not streamed in yet.
export class CameraGuard{
  private cells=new Map<number,Block[]>();
  private previous?:Eye;
  constructor(overview:Record<string,[number,number,XY[][]][]>,private ground:Ground){
    for(const group of Object.values(overview))for(const [height,base,rings] of group){
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,z=-Infinity,low=Infinity;
      for(const ring of rings)for(const [x,y] of ring){
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
        const level=ground(x,y);
        z=Math.max(z,level);low=Math.min(low,level);
      }
      const block={rings,top:z+height+Math.min(8,2+.19*Math.min(r-l,t-b)),
        underside:base>2?low+base-.16:-Infinity};
      for(let i=Math.floor((l-2)/24);i<=(r+2)/24;i++)for(let j=Math.floor((b-2)/24);j<=(t+2)/24;j++){
        const key=i*4096+j;
        const list=this.cells.get(key);
        if(list)list.push(block);else this.cells.set(key,[block]);
      }
    }
  }
  clear({x,y,z}:Eye,margin=1.6){
    if(z<this.ground(x,y)+.85)return false;
    const blocks=this.cells.get(cell(x,y));
    if(!blocks)return true;
    for(const {rings,top,underside} of blocks){
      if(z>top||z+margin<underside)continue;
      let inside=false;
      for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const [a,b]=ring[j],[c,d]=ring[i],dx=c-a,dy=d-b;
        if((b>y)!==(d>y)&&x<a+dx*(y-b)/dy)inside=!inside;
        const u=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
        if((a+dx*u-x)**2+(b+dy*u-y)**2<margin**2)return false;
      }
      if(inside)return false;
    }
    return true;
  }
  reset(){this.previous=undefined}
  constrain(x:number,y:number,range:number,pitch:number,bearing:number,manual:boolean){
    const rad=Math.PI/180,u=Math.sin(bearing*rad),v=Math.cos(bearing*rad),z=this.ground(x,y);
    const eye=(p:number,r:number)=>({x:x-u*r*Math.sin(p*rad),y:y-v*r*Math.sin(p*rad),z:z+r*Math.cos(p*rad)});
    const end=eye(pitch,range);
    if(manual&&this.previous){
      const a=this.previous,dx=end.x-a.x,dy=end.y-a.y,dz=end.z-a.z;
      const n=Math.ceil(Math.hypot(dx,dy,dz)/.7);
      // Reject a gesture before it can tunnel through a wall between frames.
      for(let i=1;i<n;i++)if(!this.clear({x:a.x+dx*i/n,y:a.y+dy*i/n,z:a.z+dz*i/n}))return {blocked:true};
    }
    if(this.clear(end)){this.previous=end;return {}}
    // An interpolated tour or a direct jump may start in a wall. Swing the
    // eye above the target, widening the framing only if the roof is higher.
    let p=pitch,r=range;
    for(let i=0;i<80;i++){
      if(p>0)p=Math.max(0,p-2);
      else r*=1.14;
      const candidate=eye(p,r);
      if(this.clear(candidate)){
        this.previous=candidate;
        return {pitch:p,zoomDelta:Math.log2(range/r)};
      }
    }
    return {blocked:true};
  }
}
