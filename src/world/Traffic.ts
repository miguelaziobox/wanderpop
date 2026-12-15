import type {XY} from './PublicRealm';

type Route={pts:XY[];width:number;speed:number;length:number;lengths:number[];seed:number;count:number};
export type Body={x:number;y:number;dx:number;dy:number;v:number;id:number;car:boolean};
type Agent=Body&{r:Route;d:number;j:number;goal:number;future:Body[];ready:boolean};

function locate(actor:Agent,offset=0,a:Body=actor){
  const {pts,lengths,length}=actor.r;
  const d=(actor.d+offset)%length;
  let lo=1,hi=lengths.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(lengths[mid]<d)lo=mid+1;else hi=mid;
  }
  const [u,v]=pts[lo-1],len=Math.max(.0001,lengths[lo]-lengths[lo-1]);
  a.dx=(pts[lo][0]-u)/len;a.dy=(pts[lo][1]-v)/len;
  a.x=u+a.dx*(d-lengths[lo-1]);a.y=v+a.dy*(d-lengths[lo-1]);
}

// Short reservations along the actual lane, including the turn after a junction.
// Test projected rectangles on both pairs of axes. Padding accounts for travel
// between forecast samples and the long folded nose of the estate model.
export function overlap(a:Body,b:Body){
  const x=b.x-a.x,y=b.y-a.y;
  if(!a.car&&!b.car)return x*x+y*y<.55;
  const l=a.car?2.31:.38,w=a.car?.913:.38;
  const m=b.car?2.31:.38,n=b.car?.913:.38;
  const dot=Math.abs(a.dx*b.dx+a.dy*b.dy),cross=Math.abs(a.dx*b.dy-a.dy*b.dx);
  return Math.abs(x*a.dx+y*a.dy)<l+m*dot+n*cross&&Math.abs(x*a.dy-y*a.dx)<w+n*dot+m*cross&&
    Math.abs(x*b.dx+y*b.dy)<m+l*dot+w*cross&&Math.abs(x*b.dy-y*b.dx)<n+w*dot+l*cross;
}
const horizon=19;
function forecast(a:Agent){
  if(a.ready)return;
  a.ready=true;
  for(let i=1;i<=horizon;i++){
    const p=a.future[i]??={x:0,y:0,dx:0,dy:0,id:a.id,v:0,car:a.car};
    locate(a,i*a.r.speed*.16,p);
  }
}
function brake(a:Agent,dist:number){
  const gap=Math.max(0,dist-a.r.speed*.16-(a.car?.42:.09));
  a.goal=Math.min(a.goal,Math.sqrt((a.car?8:4)*gap),gap*2);
}
function encounter(a:Agent,b:Agent){
  const x=b.x-a.x,y=b.y-a.y;
  if(x*x+y*y>(a.car||b.car?565:39))return;
  forecast(a);forecast(b);
  // Earliest occupied distance on each route. If already in the conflict
  // zone, finish crossing. Otherwise give precedence to the earlier arrival.
  let ia=99,ib=99;
  for(let i=0;i<=horizon;i++){
    const p=i?a.future[i]:a;
    if((p.x-b.x)**2+(p.y-b.y)**2>(b.car?28:8)**2)continue;
    for(let j=0;j<=horizon&&j<ib;j++){
      if(overlap(p,j?b.future[j]:b)){
        ia=Math.min(ia,i);ib=j;break;
      }
    }
    if(!ib)break;
  }
  if(ia===99)return;
  if(ib===0&&ia===0){
    // Tight bends can bring both safety margins into contact. Do not trap
    // someone moving away, or prevent the leader from pulling out.
    if(x*a.dx+y*a.dy>0&&x*b.dx+y*b.dy>0)brake(a,0);
    else if(x*b.dx+y*b.dy<0&&x*a.dx+y*a.dy<0)brake(b,0);
    return;
  }
  if(ia<ib||ia===ib&&(a.car!==b.car?!a.car:a.id<b.id))brake(b,ib*.16*b.r.speed);
  else brake(a,ia*.16*a.r.speed);
}

export class Traffic {
  readonly agents:Agent[]=[];
  traveler?:Body;
  driver?:Body;
  private buckets=new Map<number,Agent[]>();
  private active:Agent[][]=[];
  constructor(routes:Route[]){
    for(const r of routes){
      if(!r.length)continue;
      for(let j=0;j<r.count;j++){
        const a:Agent={id:this.agents.length,r,j,d:r.length*((r.seed+j/r.count)%1),v:r.speed,
          future:[],ready:false,goal:r.speed,x:0,y:0,dx:1,dy:0,car:!!r.width};
        // Some OSM circuits share long stretches of the same lane.
        for(let i=0;i<32;i++){
          locate(a);
          if(!this.agents.some(b=>(b.x-a.x)**2+(b.y-a.y)**2<(a.car||b.car?25:1))){
            this.agents.push(a);break;
          }
          a.d=(a.d+7.61)%r.length;
        }
      }
    }
  }
  private borrowed:Agent[]=[];
  take(id:number){
    const i=this.agents.findIndex(a=>a.id===id&&a.car);
    if(i>=0)this.borrowed.push(this.agents.splice(i,1)[0]);
  }
  release(){
    for(let j=this.borrowed.length-1;j>=0;j--){
      const a=this.borrowed[j];
      for(let i=0;i<60;i++){
        if(!this.agents.some(b=>overlap(a,b))&&(!this.traveler||!overlap(a,this.traveler))){
          a.v=0;a.ready=false;this.agents.push(a);this.borrowed.splice(j,1);break;
        }
        a.d=(a.d+5.5)%a.r.length;locate(a);
      }
    }
  }
  advance(seconds:number){
    if(this.borrowed.length&&!this.driver)this.release();
    const dt=Math.min(.25,seconds),steps=Math.ceil(dt/.05);
    for(let i=0;i<steps;i++)this.step(dt/steps);
  }
  private step(dt:number){
    for(const cell of this.active)cell.length=0;
    this.active.length=0;
    for(const a of this.agents){
      a.goal=a.r.speed;a.ready=false;
      if(a.car){
        const ahead=a.future[3]??={x:0,y:0,dx:0,dy:0,id:a.id,v:0,car:true};
        locate(a,5.6,ahead);
        const turn=Math.max(0,1-a.dx*ahead.dx-a.dy*ahead.dy);
        a.goal*=1-.49*Math.min(1,turn*2.7);
      }
      const key=Math.floor(a.x/24)*4096+Math.floor(a.y/24);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const neighbors=this.buckets.get(key+i*4096+j);
        if(neighbors)for(const b of neighbors)encounter(a,b);
      }
      const player=this.driver;
      if(player&&(a.x-player.x)**2+(a.y-player.y)**2<625){
        forecast(a);
        for(let i=1;i<=horizon;i++)if(overlap(a.future[i],player)){
          brake(a,i*.16*a.r.speed);break;
        }
      }
      const t=this.traveler;
      if(t&&(a.x-t.x)**2+(a.y-t.y)**2<225){
        forecast(a);
        for(let i=1;i<=horizon;i++)if(overlap(a.future[i],t)){
          if(!overlap(a,t)||(t.x-a.x)*a.dx+(t.y-a.y)*a.dy>0)brake(a,i*.16*a.r.speed);
          break;
        }
      }
      let cell=this.buckets.get(key);
      if(!cell){cell=[];this.buckets.set(key,cell)}
      if(!cell.length)this.active.push(cell);
      cell.push(a);
    }
    for(const a of this.agents){
      a.v=Math.min(a.v+dt*(a.car?2.15:1.52),Math.max(a.goal,a.v-dt*(a.car?8:4.7)));
      if(this.driver&&Math.abs(a.x-this.driver.x)<7&&Math.abs(a.y-this.driver.y)<7){
        const next={...a};
        locate(a,dt*a.v,next);
        if(overlap(next,this.driver)){a.v=0;continue}
      }
      a.d=(a.d+dt*a.v)%a.r.length;
      locate(a);
    }
  }
  // The guided walker waits at the kerb, but must be allowed to finish a
  // crossing once the driver has yielded.
  canWalk(x:number,y:number,dx:number,dy:number){
    for(const b of this.agents){
      if(!b.car||b.v<.45)continue;
      const u=x-b.x,v=y-b.y;
      const ahead=u*b.dx+v*b.dy,side=u*b.dy-v*b.dx;
      if(ahead< -2.7||ahead>3.1+b.v*1.6||Math.abs(side)>2.25)continue;
      if(side*(dx*b.dy-dy*b.dx)<0||ahead<3&&dx*b.dx+dy*b.dy<-.7)return false;
    }
    return true;
  }
  stats(){
    let cars=0,braking=0,waiting=0;
    for(const a of this.agents){
      if(a.car)cars++;
      if(a.goal<a.r.speed-.1)braking++;
      if(a.v<.12)waiting++;
    }
    return {cars,walkers:this.agents.length-cars,braking,waiting};
  }
}
