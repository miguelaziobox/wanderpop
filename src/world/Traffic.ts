import type {XY} from './PublicRealm';

type Route={pts:XY[];width:number;speed:number;length:number;lengths:number[];seed:number;count:number};
export type Body={x:number;y:number;dx:number;dy:number;v:number;id:number;car:boolean};
type Turn={x:number;y:number;dx:number;dy:number;radius:number;remaining:number};
type Agent=Body&{minX:number;maxX:number;minY:number;maxY:number;turn?:Turn;yieldTo?:Body;retreated:number;r:Route;d:number;j:number;goal:number;future:Body[];ready:boolean;wait:number;dir:number;paint:number;chassis:number};

function locate(actor:Agent,offset=0,a:Body=actor,segment=0){
  const {pts,lengths,length}=actor.r;
  const turn=actor.turn;
  if(turn){
    if(offset<turn.remaining){
      const theta=Math.PI-(turn.remaining-offset)/turn.radius,c=Math.cos(theta),s=Math.sin(theta);
      a.dx=turn.dx*c-turn.dy*s;a.dy=turn.dy*c+turn.dx*s;
      a.x=turn.x+turn.radius*(a.dy-turn.dy);
      a.y=turn.y+turn.radius*(turn.dx-a.dx);
      return 0;
    }
    offset-=turn.remaining;
  }
  const d=(actor.d+offset*actor.dir+length)%length;
  let lo=1,hi=lengths.length-1;
  // Forecast samples are usually on the same segment or the next one.
  // Keep the lower-bound search for seams, turns and short segments.
  if(segment && lengths[segment-1]<d){
    if(d<=lengths[segment])lo=hi=segment;
    else if(d<=lengths[segment+1])lo=hi=segment+1;
    else lo=segment+1;
  }
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(lengths[mid]<d)lo=mid+1;else hi=mid;
  }
  const [u,v]=pts[lo-1],len=Math.max(.0001,lengths[lo]-lengths[lo-1]);
  a.dx=(pts[lo][0]-u)/len;a.dy=(pts[lo][1]-v)/len;
  a.x=u+a.dx*(d-lengths[lo-1]);a.y=v+a.dy*(d-lengths[lo-1]);
  a.dx*=actor.dir;a.dy*=actor.dir;
  return lo;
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
  let segment=0;
  a.minX=a.maxX=a.x;
  a.minY=a.maxY=a.y;
  for(let i=1;i<=horizon;i++){
    const p=a.future[i]??={x:0,y:0,dx:0,dy:0,id:a.id,v:0,car:a.car};
    segment=locate(a,a.yieldTo?-Math.min(3,i*.24):i*a.r.speed*.16,p,segment);
    a.minX=Math.min(a.minX,p.x);a.maxX=Math.max(a.maxX,p.x);
    a.minY=Math.min(a.minY,p.y);a.maxY=Math.max(a.maxY,p.y);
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
  // A car fits inside a 2.5 m radius and a walker inside 0.54 m.
  // Reject disjoint paths before comparing the 20 x 20 sample pairs.
  const pad=a.car&&b.car?5:a.car||b.car?3.1:.75;
  if(a.minX>b.maxX+pad||a.maxX<b.minX-pad||a.minY>b.maxY+pad||a.maxY<b.minY-pad)return;
  // Earliest occupied distance on each route. If already in the conflict
  // zone, finish crossing. Otherwise give precedence to the earlier arrival.
  let ia=99,ib=99;
  for(let i=0;i<=horizon;i++){
    const p=i?a.future[i]:a;
    if(p.x>b.maxX+pad||p.x<b.minX-pad||p.y>b.maxY+pad||p.y<b.minY-pad)continue;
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
  driver?:Body & {steer?:number;reversing?:boolean};
  private path:Body[]=[];
  private nearby:{car:Agent;gap:number}[]=[];
  private giveWay=new Set<Agent>();
  private clearing=new Set<Agent>();
  private buckets=new Map<number,Agent[]>();
  private active:Agent[][]=[];
  constructor(private routes:Route[],private fits?:(pose:Body)=>boolean){
    for(const r of routes){
      if(!r.length)continue;
      for(let j=0;j<r.count;j++){
        const a:Agent={minX:0,maxX:0,minY:0,maxY:0,id:this.agents.length,r,j,d:r.length*((r.seed+j/r.count)%1),v:r.speed,
          wait:0,retreated:0,dir:1,paint:this.agents.length*5,chassis:(Math.floor(43*r.seed)+j)%3*.5,future:[],ready:false,goal:r.speed,x:0,y:0,dx:1,dy:0,car:!!r.width};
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
    if(i>=0){
      const car=this.agents.splice(i,1)[0];
      car.yieldTo=undefined;
      this.borrowed.push(car);
    }
  }
  release(){
    for(let j=this.borrowed.length-1;j>=0;j--){
      const a=this.borrowed[j];
      for(let i=0;i<60;i++){
        if(!this.agents.some(b=>overlap(a,b))&&(!this.traveler||!overlap(a,this.traveler))){
          a.v=0;a.ready=false;this.agents.push(a);this.borrowed.splice(j,1);break;
        }
        a.turn=undefined;a.d=(a.d+5.5)%a.r.length;locate(a);
      }
    }
  }
  advance(seconds:number){
    if(this.borrowed.length&&!this.driver)this.release();
    const dt=Math.min(.25,seconds),steps=Math.ceil(dt/.05);
    for(let i=0;i<steps;i++)this.step(dt/steps);
  }
  // Prefer a free branch sharing this lane. Otherwise turn only onto a
  // mapped return lane after checking the swept footprint on the road deck.
  private reroute(a:Agent){
    const sample={...a};
    const clear=(body:Body)=>!(this.driver&&overlap(body,this.driver))&&
      !(this.traveler&&overlap(body,this.traveler))&&
      !this.agents.some(b=>a!==b&&Math.abs(body.x-b.x)<6&&Math.abs(body.y-b.y)<6&&overlap(body,b));
    if(!a.car){
      sample.dir=-a.dir;
      locate(sample,.9);
      if(clear(sample)){a.dir=sample.dir;locate(a)}
      return;
    }
    if(a.turn)return;
    for(const returning of [false,true])for(const r of this.routes){
      if(!r.width||(!returning&&r===a.r)||!r.length)continue;
      for(let i=1;i<r.pts.length;i++){
        const [u,v]=r.pts[i-1],len=r.lengths[i]-r.lengths[i-1];
        if(len<.01||Math.abs(u-a.x)>len+4||Math.abs(v-a.y)>len+4)continue;
        const dx=(r.pts[i][0]-u)/len,dy=(r.pts[i][1]-v)/len;
        const along=dx*(a.x-u)+dy*(a.y-v);
        if(along<0||along>len)continue;
        const dot=dx*a.dx+dy*a.dy,side=dx*(a.y-v)-dy*(a.x-u);
        if(returning){
          if(!this.fits||dot>-.9999||side<1.95||side>3.9)continue;
          sample.turn={x:a.x,y:a.y,dx:a.dx,dy:a.dy,radius:side/2,remaining:Math.PI*side/2};
        }else if(dot<.99||Math.abs(side)>.06)continue;
        sample.r=r;sample.d=r.lengths[i-1]+along;
        let free=true;
        const arc=sample.turn?.remaining??0;
        for(let distance=0;distance<=arc+12;distance+=distance<arc?.16:.75){
          locate(sample,distance);
          if(!clear(sample)||(distance<arc+.8&&this.fits&&!this.fits(sample))){free=false;break}
        }
        if(free){a.yieldTo=undefined;a.turn=sample.turn;a.r=r;a.d=sample.d;locate(a);return}
      }
    }
  }
  // Follow the same steering geometry as Driver, including reverse and
  // the first part of a turn. A held steering lock must not predict a loop.
  private planApproach(){
    const player=this.driver;
    this.path.length=0;
    this.nearby.length=0;
    this.giveWay.clear();
    this.clearing.clear();
    if(!player)return;
    const direction=player.reversing||player.v<0?-1:1;
    const slip=Math.atan(.5*Math.tan(player.steer??0));
    const turn=direction*Math.sin(slip)/1.23;
    const range=Math.min(30,10+Math.abs(player.v)*1.8);
    let heading=Math.atan2(player.dy,player.dx),x=player.x,y=player.y;
    this.path.push(player);
    for(let i=1;i<=range&&Math.abs(turn*i)<1.65;i++){
      x+=direction*Math.cos(heading+slip+turn/2);
      y+=direction*Math.sin(heading+slip+turn/2);
      heading+=turn;
      this.path.push({x,y,dx:Math.cos(heading),dy:Math.sin(heading),car:true,v:player.v,id:player.id});
    }
    // Reserve the two closest approaches. Cars already leaving a junction
    // can always finish crossing, even if the player changes course.
    for(const a of this.agents){
      if(!a.car||Math.abs(a.x-player.x)>range+35||Math.abs(a.y-player.y)>range+35)continue;
      const gap=this.pathDistance(a);
      if(gap>32**2)continue;
      forecast(a);
      if(gap<12**2||a.future.some(p=>this.pathDistance(p)<gap))this.nearby.push({car:a,gap});
    }
    this.nearby.sort((a,b)=>a.gap-b.gap||a.car.id-b.car.id);
    for(let index=0;index<this.nearby.length;index++){
      const {car:a,gap}=this.nearby[index];
      // Do not trap a car that already occupies the crossing between the
      // player and its own queue. Keep the brakes for actual obstacles.
      if(!a.turn&&!a.yieldTo&&gap<25&&this.path.some(p=>Math.abs(p.dx*a.dx+p.dy*a.dy)<.72&&overlap(p,a))&&
        !a.future.some((p,i)=>i<=6&&overlap(p,player))){
        this.clearing.add(a);
        continue;
      }
      // If the player turns into an existing queue, move excess cars back
      // along their own lane only when that increases clearance.
      if(index>=2&&gap<12**2&&!a.turn){
        const behind={...a};
        locate(a,-.5,behind);
        if(this.pathDistance(behind)>gap+.25){
          this.giveWay.add(a);
          a.goal=0;
        }
      }
      if(a.yieldTo||a.turn)continue;
      if(gap<12**2&&this.pathDistance(a.future[1])>=gap)continue;
      for(let i=1;i<=horizon;i++){
        const next=a.future[i];
        const crowded=index>=2&&this.pathDistance(next)<Math.min(12**2,gap);
        const crossing=this.path.some(p=>Math.abs(p.dx*next.dx+p.dy*next.dy)<.8&&overlap(p,next));
        if(crowded||crossing){
          brake(a,i*.16*a.r.speed-(crossing?2:0));
          break;
        }
      }
    }
  }
  private pathDistance(body:Body){
    let best=Infinity;
    for(const p of this.path)best=Math.min(best,(body.x-p.x)**2+(body.y-p.y)**2);
    return best;
  }
  // A stopped oncoming car gives the player room to steer. A close queue
  // can pass this request backwards, but only along the same lane.
  private yieldSpace(a:Agent,dt:number){
    const player=this.driver;
    if(!player||a.turn){a.yieldTo=undefined;return false}
    const front=a.yieldTo??player;
    const direct=front===player;
    const extra=direct&&this.giveWay.has(a);
    const x=front.x-a.x,y=front.y-a.y;
    const ahead=x*a.dx+y*a.dy,side=Math.abs(x*a.dy-y*a.dx);
    const facing=a.dx*front.dx+a.dy*front.dy;
    const crossing=direct&&Math.abs(facing)<.75&&this.path.some(p=>overlap(p,a));
    const oncoming=player.reversing||player.v<-.2?facing>.55:facing<-.55;
    const aligned=direct?oncoming||crossing:facing>.85&&'yieldTo' in front&&!!front.yieldTo;
    if(!extra&&(!aligned||ahead<=0||ahead>12||side>(crossing?8:direct?1.88:1.55))){
      a.yieldTo=undefined;
      return false;
    }
    if(!a.yieldTo){
      if(a.wait<.35||(!extra&&ahead>7.5))return false;
      a.yieldTo=player;a.retreated=0;
    }
    // A child may keep holding the accelerator. Look for an exit as we
    // retreat instead of requiring both cars to come to another stop.
    if(a.retreated>=4){
      a.retreated=0;
      this.reroute(a);
      if(!a.yieldTo){a.v=0;return true}
    }
    // Keep the nose facing forward. Negative speed moves the chassis along
    // the already travelled lane and never turns it through a building.
    const missingGap=extra?12.5-Math.sqrt(this.pathDistance(a)):(direct?10:6.5)-ahead;
    a.v=-Math.min(2.8,Math.max(0,missingGap*1.6),Math.max(0,-a.v)+dt*3.8);
    if(a.v>-.08){a.v=0;return true}
    const next={...a};
    locate(a,dt*a.v,next);
    const probe={...a};
    locate(a,dt*a.v-.42,probe);
    const blocked=(b:Body)=>overlap(next,b)||overlap(probe,b);
    if(Math.hypot(next.x-a.x,next.y-a.y)>.15||blocked(player)||(this.traveler&&blocked(this.traveler))){
      a.v=0;return true;
    }
    for(const b of this.agents){
      if(b===a||Math.abs(b.x-a.x)>7||Math.abs(b.y-a.y)>7||!blocked(b))continue;
      if(b.car&&!b.turn&&!b.yieldTo&&Math.abs(b.v)<.2&&a.dx*b.dx+a.dy*b.dy>.85&&
        (b.x-a.x)*a.dx+(b.y-a.y)*a.dy<0){b.yieldTo=a;b.retreated=0}
      a.v=0;return true;
    }
    a.retreated-=dt*a.v;
    a.d=(a.d+dt*a.v+a.r.length)%a.r.length;
    locate(a);
    return true;
  }
  private step(dt:number){
    for(const cell of this.active)cell.length=0;
    this.active.length=0;
    for(const a of this.agents){
      a.wait=Math.abs(a.v)<.12?a.wait+dt:0;
      if(a.wait>(a.car?3:1.55)+a.id%9*.13){
        this.reroute(a);
        a.wait=0;
      }
      a.goal=a.r.speed;a.ready=false;
      if(a.car){
        const ahead=a.future[3]??={x:0,y:0,dx:0,dy:0,id:a.id,v:0,car:true};
        locate(a,5.6,ahead);
        const turn=Math.max(0,1-a.dx*ahead.dx-a.dy*ahead.dy);
        a.goal*=1-.49*Math.min(1,turn*2.7);
        if(a.turn)a.goal=Math.min(a.goal,1.35);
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
    this.planApproach();
    for(const a of this.agents){
      if(a.car&&!this.clearing.has(a)&&(a.yieldTo||this.driver&&a.wait>=.35)&&this.yieldSpace(a,dt))continue;
      if(a.v<0)a.v=0;
      a.v=Math.min(a.v+dt*(a.car?2.15:1.52),Math.max(a.goal,a.v-dt*(a.car?8:4.7)));
      if(this.driver&&Math.abs(a.x-this.driver.x)<7&&Math.abs(a.y-this.driver.y)<7){
        const next={...a};
        locate(a,dt*a.v,next);
        if(overlap(next,this.driver)){a.v=0;continue}
      }
      let travel=dt*a.v;
      if(a.turn){
        a.turn.remaining-=travel;
        if(a.turn.remaining>0)travel=0;
        else{travel=-a.turn.remaining;a.turn=undefined}
      }
      a.d=(a.d+travel*a.dir+a.r.length)%a.r.length;
      locate(a);
    }
  }
  // The guided walker waits at the kerb, but must be allowed to finish a
  // crossing once the driver has yielded.
  canWalk(x:number,y:number,dx:number,dy:number){
    for(const b of this.agents){
      if(!b.car||Math.abs(b.v)<.45)continue;
      const u=x-b.x,v=y-b.y;
      const ahead=(u*b.dx+v*b.dy)*Math.sign(b.v),side=u*b.dy-v*b.dx;
      if(ahead< -2.7||ahead>3.1+Math.abs(b.v)*1.6||Math.abs(side)>2.25)continue;
      if(side*(dx*b.dy-dy*b.dx)<0||ahead<3&&(dx*b.dx+dy*b.dy)*Math.sign(b.v)<-.7)return false;
    }
    return true;
  }
  stats(){
    let cars=0,braking=0,waiting=0;
    for(const a of this.agents){
      if(a.car)cars++;
      if(a.goal<a.r.speed-.1)braking++;
      if(Math.abs(a.v)<.12)waiting++;
    }
    return {cars,walkers:this.agents.length-cars,braking,waiting};
  }
}
