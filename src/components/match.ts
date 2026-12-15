export type Difficulty='easy'|'challenge';
export type Sport='tennis'|'football';
export type Action={x:number;y:number;hit:boolean};
export type Spot={x:number;y:number};
const clamp=(v:number,limit=1)=>Math.min(limit,Math.max(-limit,v));
const gap=(p:Spot,q:Spot)=>Math.hypot(p.x-q.x,p.y-q.y);
function approach(p:Spot,x:number,y:number,d:number){
  const k=Math.min(1,d/(Math.hypot(x-p.x,y-p.y)||1));
  p.x+=(x-p.x)*k;p.y+=(y-p.y)*k;
}

// Normalised court, player on the near side. All velocities are per second.
// Substeps keep the ball from crossing a racket or goal line between frames.
export class Match{
  you={x:0,y:.8};cpu={x:0,y:-.8};
  keepers=[{x:0,y:-.93},{x:0,y:.93}];
  ball={x:0,y:0,z:0,vx:0,vy:0,vz:0};
  scores=[0,0];serve=true;pause=0;last=0;swings=[0,0];clock=0;
  private cooldown=0;
  private bounces=0;
  private rally=0;
  private owns=-1;
  get target(){return this.sport==='tennis'?5:3}
  get finished(){return this.scores.includes(this.target)}
  constructor(readonly sport:Sport,private sound:()=>void=()=>{},readonly difficulty:Difficulty='challenge'){this.reset()}
  private reset(){
    this.rally=0;this.cooldown=0;this.owns=-1;this.serve=true;
    const y=this.sport==='tennis'?.81:.27;
    this.you={x:0,y};this.cpu={x:0,y:-y};
    this.ball={x:0,y:y-.09,z:this.sport==='tennis'?.075:0,vx:0,vy:0,vz:0};
    this.keepers.forEach(p=>p.x=0);
  }
  private point(who:number){
    this.scores[who]++;this.last=who;this.pause=1.35;this.sound();
  }
  advance(dt:number,a:Action){
    if(this.finished)return;
    const steps=Math.ceil(Math.min(dt,.1)*120);
    for(let i=0;i<steps;i++){
      const t=Math.min(dt,.1)/steps;
      this.clock+=t;
      if(this.pause>0){
        this.pause-=t;
        if(this.pause<=0)this.reset();
        continue;
      }
      this.cooldown-=t;
      this.swings[0]-=t;this.swings[1]-=t;
      const tennis=this.sport==='tennis',p=this.you,b=this.ball;
      const speed=tennis?1.33:.94;
      approach(p,p.x+a.x,p.y+a.y,t*speed*Math.min(1,Math.hypot(a.x,a.y)));
      p.x=clamp(p.x,.94);p.y=clamp(p.y,.96);
      if(tennis)p.y=Math.max(.15,p.y);
      if(this.serve){
        b.x=p.x;b.y=p.y-.09;
        if(!a.hit&&(tennis||!(a.x||a.y)))continue;
        this.serve=false;
      }
      if(tennis)this.tennis(t,a);else this.football(t,a);
      if(this.finished)break;
    }
  }
  private tennis(t:number,a:Action){
    const b=this.ball,c=this.cpu,easy=this.difficulty==='easy';
    // Beginners can concentrate on timing. Direction keys take over from tracking.
    if(easy&&b.vy>0&&!a.x&&!a.y)approach(this.you,b.x,.77,t*1.17);
    const hit=(who:number,aim:number)=>{
      const sign=who===0?-1:1;
      const time=easy?1.18:.91-Math.min(this.rally,4)*.032;
      b.vx=(aim-b.x)/time;b.vy=(sign*.71-b.y)/time;
      b.z=.081;b.vz=(.71*time*time-b.z)/time;
      this.last=who;this.bounces=0;this.rally++;this.swings[who]=.24;this.sound();
    };
    if(!this.rally)hit(0,clamp(a.x*.72+this.you.x*.5,.86));
    b.x+=b.vx*t;b.y+=b.vy*t;b.vz-=1.42*t;b.z+=b.vz*t;
    if(b.z<0){
      b.z=0;b.vz*=-.65;this.bounces++;this.sound();
      if(this.bounces===1&&(Math.abs(b.x)>1||Math.abs(b.y)>1))return this.point(1-this.last);
      if(this.bounces>1)return this.point(this.last);
    }
    if(Math.abs(b.y)>1.12||Math.abs(b.x)>1.17)return this.point(this.last);
    if(b.vy<0){
      approach(c,b.x,-.82,t*(easy?.54:.78+.04*Math.min(5,this.rally)));
      if(b.y<-.69&&b.y>-.93&&Math.abs(c.x-b.x)<.185){
        hit(1,(easy?.45:.73)*Math.sin(1.7*this.rally+this.scores[0]+this.scores[1]*2));
      }
    }else{
      approach(c,0,-.82,t*.45);
      if(a.hit&&Math.abs(this.you.y-b.y)<(easy?.27:.2)&&Math.abs(this.you.x-b.x)<(easy?.36:.26)&&b.z<(easy?.33:.24))
        hit(0,easy&&!a.x?(c.x>0?-.8:.8):clamp(a.x*.85-this.you.x*.89,.91));
    }
  }
  private football(t:number,a:Action){
    const b=this.ball,c=this.cpu,p=this.you,easy=this.difficulty==='easy';
    const kick=(who:number,aim:number,power:number)=>{
      const dx=aim-b.x,dy=(who===0?-1:1)-b.y;
      const k=power/Math.max(.02,Math.hypot(dx,dy));
      b.vx=dx*k;b.vy=dy*k;b.vz=.16;this.owns=-1;this.cooldown=.22;
      this.swings[who]=.24;this.sound();
    };
    approach(c,this.owns===1?Math.sin(this.clock*3)*.29:b.x,this.owns===1?.7:b.y-.045,t*(easy?.4:this.owns===1?.57:.64));
    // Resolve tackles without stacking the two players on top of each other.
    const distance=gap(c,p);
    if(distance<.115){
      c.x=clamp(p.x+(c.x-p.x)*.115/(distance||1),.98);
      c.y=clamp(p.y+(c.y-p.y||-.01)*.115/(distance||.01),.98);
    }
    if(this.cooldown<=0){
      const near=gap(p,b),far=gap(c,b);
      if(near<(easy?.2:.145)&&near<=far+(easy?.04:0))this.owns=0;
      else if(far<.12)this.owns=1;
    }
    if(this.owns>=0){
      const carrier=this.owns===0?p:c;
      b.x=carrier.x;b.y=carrier.y+(this.owns===0?-.088:.088);b.z=b.vx=b.vy=b.vz=0;
      if(this.owns===0&&a.hit)kick(0,easy&&!a.x?(this.keepers[0].x>0?-.255:.255):clamp(a.x*.249+p.x*.25,.26),2.6);
      if(this.owns===1&&c.y>.28)kick(1,Math.sin(this.clock*5)*.32,easy?1.4:1.94);
    }else{
      b.x+=b.vx*t;b.y+=b.vy*t;b.z=Math.max(0,b.z+b.vz*t);b.vz-=t;
      b.vx*=Math.exp(-t*.73);b.vy*=Math.exp(-t*.73);
    }
    if(Math.abs(b.x)>.98){b.x=clamp(b.x,.98);b.vx*=-.76}
    for(const [i,k] of this.keepers.entries()){
      approach(k,clamp(b.x*.7+Math.sin(this.clock*3+i)*.09,.205),k.y,t*(easy&&i===0?.19:.4));
      if(gap(b,k)<.103&&(this.owns===i||b.vy*k.y>0)){
        b.vy=i?-1.35:1.35;b.vx=.71*(b.x<k.x?-1:1);this.owns=-1;this.cooldown=.23;this.sound();
      }
    }
    if(Math.abs(b.y)>1){
      if(Math.abs(b.x)<.285)return this.point(b.y<0?0:1);
      b.y=clamp(b.y,.977);b.vy*=-.73;
    }
  }
}
