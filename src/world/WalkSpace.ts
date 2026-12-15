import {StreetClearance} from './StreetClearance';
import {LocalGeoProjection} from '@/geo/projections';
import type {RouteWaypoint} from '@/geo/routeGraph';
import type {XY,Ground} from './PublicRealm';

type Building=[number,number,XY[][]];
function inside(x:number,y:number,polygon:XY[][]){
  let hit=false;
  for(const ring of polygon)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[u,v]=ring[j];
    if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))hit=!hit;
  }
  return hit;
}

// Keep building interiors (including real courtyards) separate from thin obstacles.
// Only the latter need a swept-disc test at the edges of a footpath.
export class WalkSpace extends StreetClearance {
  readonly carriageways=new StreetClearance();
  private blocks=new Map<number,XY[][][]>();
  buildings(overview:Record<string,Building[]>){
    for(const group of Object.values(overview))for(const [,base,rings] of group){
      if(base>2||!rings.length)continue;
      let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
      for(const ring of rings)for(let i=0;i<ring.length;i++){
        const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length];
        this.add(x,y,u,v,.24);
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
      }
      for(let i=Math.floor(l/24);i<=r/24;i++)for(let j=Math.floor(b/24);j<=t/24;j++){
        const key=i*4096+j,cell=this.blocks.get(key);
        if(cell)cell.push(rings);else this.blocks.set(key,[rings]);
      }
    }
  }
  override clear(x:number,y:number,r:number){
    if(!super.clear(x,y,r))return false;
    const cell=this.blocks.get(Math.floor(x/24)*4096+Math.floor(y/24));
    return !cell?.some(p=>inside(x,y,p));
  }
  // Sample only upright edges of street furniture, leaving the paving, steps,
  // bridge decks and high canopies traversable.
  furniture(points: [number,number,number][],ground:Ground){
    if(points.length<4)return;
    const [x,y,z]=points[0],[u,v,h]=points[1],top=points[2];
    if(Math.abs(top[0]-u)+Math.abs(top[1]-v)>.01||Math.abs(top[2]-h)<.065)return;
    const g=ground(x,y);
    if(Math.min(z,top[2])<g+1.88&&Math.max(z,top[2])>g+.46)this.add(x,y,u,v,.07);
  }
  freeLine(a:XY,b:XY,r:number){
    const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.32);
    for(let i=1;i<=steps;i++)if(!this.clear(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps,r+.04))return false;
    return true;
  }
  // Locally widen a sampled pavement into two walking lanes. A dead end
  // becomes a turnaround, never a shortcut through a wall.
  circuits(path:XY[],roads?:StreetClearance){
    const loops:XY[][]=[];
    let left:XY[]=[],right:XY[]=[];
    const finish=()=>{
      if(left.length>=10)loops.push([...left,...right.reverse(),left[0]]);
      left=[];right=[];
    };
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y,len=Math.hypot(dx,dy);
      const n=Math.ceil(len/.82);
      for(let j=0;j<n;j++){
        const u=x+dx*j/n,v=y+dy*j/n;
        let found=false;
        for(let k=0;k<23;k++){
          const shift=Math.ceil(k/2)*.45*(k%2?1:-1);
          const center:XY=[u+shift*dy/len,v-shift*dx/len];
          if(!this.clear(...center,.84)||roads&&!roads.clear(...center,.89,dx/len,dy/len))continue;
          const a:XY=[center[0]+.43*dy/len,center[1]-.43*dx/len];
          const b:XY=[center[0]-.43*dy/len,center[1]+.43*dx/len];
          if(left.length&&Math.hypot(a[0]-left.at(-1)![0],a[1]-left.at(-1)![1])>2.42)continue;
          if(left.length&&(!this.freeLine(left.at(-1)!,a,.39)||!this.freeLine(right.at(-1)!,b,.39)))continue;
          left.push(a);right.push(b);found=true;break;
        }
        if(!found)finish();
      }
    }
    finish();
    return loops;
  }
  // Bounded A* for a graph edge through a terrace, fence or building corner.
  // Search only on route changes. Discard intermediate grid points whenever
  // a direct, body-width line is free.
  detour(start:XY,target:XY):XY[]{
    if(this.freeLine(start,target,.39))return [target];
    type Node={p:XY;i:number;j:number;cost:number;score:number;parent?:Node};
    const open:Node[]=[{p:start,i:0,j:0,cost:0,score:0}];
    const visited=new Map<number,number>([[0,0]]);
    const dist=(x:number,y:number)=>Math.hypot(target[0]-x,target[1]-y);
    for(let n=0;open.length&&n<4200;n++){
      let k=0;
      for(let j=1;j<open.length;j++)if(open[j].score<open[k].score)k=j;
      const cur=open[k];
      open[k]=open.at(-1)!;open.pop();
      if(cur.cost>visited.get(cur.i*65536+cur.j)!)continue;
      if(dist(...cur.p)<1.1&&this.freeLine(cur.p,target,.39)){
        const points=[target];
        let head=cur;
        while(head.parent){
          if(!this.freeLine(head.parent.p,points[0],.39))points.unshift(head.p);
          head=head.parent;
        }
        return points;
      }
      for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
        if(!u&&!v)continue;
        const i=cur.i+u,j=cur.j+v,key=i*65536+j;
        const cost=cur.cost+Math.hypot(u,v)*.62;
        if((visited.get(key)??Infinity)<=cost)continue;
        const p:XY=[start[0]+i*.62,start[1]+j*.62];
        if(!this.freeLine(cur.p,p,.39))continue;
        visited.set(key,cost);
        open.push({p,i,j,cost,score:cost+1.14*dist(...p),parent:cur});
      }
    }
    return [];
  }
  guide(path:RouteWaypoint[],projection:LocalGeoProjection){
    const out:RouteWaypoint[]=[];
    let prev:XY|undefined;
    const local=path.map(node=>projection.lonLatToLocal(node.lon,node.lat,0));
    let side=1;
    for(const [index,node] of path.entries()){
      const {x,y}=local[index];
      const a=local[Math.max(index-1,0)],b=local[Math.min(index+1,path.length-1)];
      const length=Math.hypot(b.x-a.x,b.y-a.y)||1,dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
      let next=this.nearest(x,y,.49);
      // Graph nodes may be on the road centreline. Prefer a continuous kerb
      // along the direction of travel, leaving cross streets traversable.
      if(node.nodeId!=='__start__'&&!this.carriageways.clear(x,y,.6,dx,dy)){
        for(let k=1;k<=22;k++){
          const dir=k<=11?side:-side;
          const amount=dir*(1.55+((k-1)%11)*.36);
          const p:XY=[x+dy*amount,y-dx*amount];
          if(this.clear(...p,.5)&&this.carriageways.clear(...p,.58,dx,dy)){
            next=p;side=dir;break;
          }
        }
      }
      if(!this.clear(...next,.41))return [];
      const section=prev?this.detour(prev,next):[next];
      if(!section.length)return [];
      for(const pt of section){
        const {lon,lat}=projection.localToLonLat(...pt),last=out.at(-1);
        const cumDistM=last?last.cumDistM+LocalGeoProjection.haversineDistanceM(last.lon,last.lat,lon,lat):0;
        if(!last||cumDistM>last.cumDistM+.015)out.push({lon,lat,cumDistM,nodeId:node.nodeId});
      }
      prev=next;
    }
    return out;
  }
  nearest(x:number,y:number,r=.41):XY{
    if(this.clear(x,y,r))return [x,y];
    for(let n=1;n<40;n++)for(let j=0;j<24;j++){
      const a=j*Math.PI/12,u=x+.37*n*Math.cos(a),v=y+.37*n*Math.sin(a);
      if(this.clear(u,v,r))return [u,v];
    }
    return [x,y];
  }
}
