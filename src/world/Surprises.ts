import {raiseCastle} from './Castle';
import * as T from 'three';
import type {Ground} from './PublicRealm';

// Local east, north, camera zoom, pitch, bearing and ground hit radius.
export const spots={
  bells:['Sinos e pombas','Bells & doves',-128,-41,19.65,60,85,14],
  leaves:['Abanar a árvore','Shake the tree',-178,2,20.8,53,-35,4],
  water:['Dança da água','Dancing fountain',473.7,183,20.55,55,4,6],
  boat:['Barquinho no Baça','Sail the Baça',-59,250,20.45,62,-70,5],
  castle:['Erguer o castelo','Raise the castle',-328,215,19.08,55,-32,30],
  football:['Marcar um golo','Score a goal',484.555,468.145,18.55,46,18,40],
  tennis:['Jogar ténis','Tennis rally',107.67,381.78,20.1,50,6,9],
  cafe:['Café para dois','Coffee for two',169.54,387.24,21,59,-14,7],
  car:['Buzinar','Beep the horn',-197.19,-69.49,21,52,30,3],
} as const;
export type Surprise=keyof typeof spots;
export const keys=Object.keys(spots) as Surprise[];
export function atPoint(x:number,y:number){
  return keys.find(k=>{
    const [,,u,v,,,,r]=spots[k];
    if(k==='water'&&Math.hypot(x-303,y-385)<5)return true;
    if(k==='boat')return y>223&&y<272&&Math.abs(x+47+(y-215)*20/58)<2.7;
    if(k==='football')return Math.abs(.95*(x-u)+.31*(y-v))<35&&Math.abs(.95*(y-v)-.31*(x-u))<52;
    if(k==='tennis')return Math.abs(.995*(x-99.44)+.104*(y-380.9))<33&&Math.abs(.995*(y-380.9)-.104*(x-99.44))<18;
    return Math.hypot(u-x,v-y)<r;
  });
}
const tau=2*Math.PI,cream='#fff0ce',red='#c7482c',gold='#ecaa39',ink='#43332a',blue='#307484';
const notes:Record<Surprise,number[]>={boat:[330,440,494,659],bells:[392,587,784,392],leaves:[1175,1568,1319],water:[523,659,784,1047],castle:[294,370,440,587],football:[440,554,659,880],tennis:[740,554,740],cafe:[880,1319],car:[370,466]};

export class Surprises {
  private geo=new T.BoxGeometry();
  private mat=new T.MeshLambertMaterial();
  readonly mesh=new T.InstancedMesh(this.geo,this.mat,480);
  readonly ball=new T.Mesh(new T.SphereGeometry(1,20,14),new T.MeshStandardMaterial({roughness:.84}));
  private o=new T.Object3D();
  private tint=new T.Color();
  private audio?:AudioContext;
  private enabled=true;
  private voices:AudioScheduledSourceNode[]=[];
  private active?:Surprise;
  private elapsed=0;
  private variant=0;
  get sway(){return this.active==='leaves'?.23*Math.sin(this.elapsed*11)*Math.exp(-this.elapsed*.65):0}
  private base=new T.Vector3();
  private heading=0;
  car?:{x:number;y:number};
  constructor(){
    this.ball.visible=false;this.ball.castShadow=true;
    this.mesh.add(this.ball);
    this.mesh.count=0;this.mesh.visible=false;this.mesh.castShadow=true;
    this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  sound(enabled:boolean){
    this.enabled=enabled;
    if(!enabled){this.voices=[];void this.audio?.close();this.audio=undefined;return}
    if(typeof AudioContext!=='undefined'){
      this.audio??=new AudioContext();
      void this.audio.resume().catch(()=>{});
    }
  }
  play(k:Surprise,x=Number(spots[k][2]),y=Number(spots[k][3])){
    this.active=k;this.elapsed=0;this.variant++;
    this.car=undefined;
    if(k==='tennis'){
      const shift=(Math.round(((x-99.435)*.995+(y-380.915)*.104)/16.65-.5)+.5)*16.65;
      x=99.435+shift*.995;y=380.915+shift*.104;
    }
    this.base.set(x,y,0);
    this.cue(k);
  }
  stamp(index:number){
    if(!this.enabled)return;
    try{this.sound(true)}catch{return}
    const ctx=this.audio;
    if(!ctx)return;
    // A short paper scuff, then a pitched wooden impact and rebound.
    const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.085),ctx.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*.12*(1-i/samples.length)**3;
    const scuff=ctx.createBufferSource();
    scuff.buffer=noise;scuff.connect(ctx.destination);
    const start=ctx.currentTime+.105;
    scuff.start(start);
    for(const delay of [0,.064]){
      const tone=ctx.createOscillator(),gain=ctx.createGain(),t=start+delay;
      tone.frequency.setValueAtTime(215+index*14,t);
      tone.frequency.exponentialRampToValueAtTime(63+index*3,t+.075);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(delay ? .045 : .19,t+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.125);
      tone.connect(gain).connect(ctx.destination);tone.start(t);tone.stop(t+.13);
    }
  }
  cue(k:Surprise|'house'){
    if(!this.enabled)return;
    try{this.sound(true)}catch{return}
    const ctx=this.audio;
    if(!ctx)return;
    for(const voice of this.voices)voice.stop();
    this.voices=[];
    const sequence=k==='house'?[392,523,659]:notes[k];
    sequence.forEach((hz,i)=>{
      const start=ctx.currentTime+i*(k==='bells'?.56:k==='tennis'?1.01:.19);
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      this.voices.push(osc);
      osc.frequency.value=hz;osc.type=k==='car'||k==='castle'?'triangle':'sine';
      if(k==='water'||k==='leaves'||k==='boat')osc.frequency.exponentialRampToValueAtTime(hz*1.48,start+.125);
      if(k==='tennis')osc.frequency.exponentialRampToValueAtTime(120,start+.075);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(.085,start+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,start+(k==='bells'?2:k==='tennis'?.12:.38));
      osc.connect(gain).connect(ctx.destination);osc.start(start);osc.stop(start+2.1);
    });
  }
  private card(x:number,y:number,z:number,w:number,d:number,h:number,color:string,roll=0,yaw=0){
    const c=Math.cos(this.heading),s=Math.sin(this.heading),o=this.o;
    o.position.set(c*x-s*y,s*x+c*y,z).add(this.base);
    o.rotation.set(0,roll,yaw+this.heading,'ZYX');
    o.scale.set(w,d,h);o.updateMatrix();
    this.mesh.setMatrixAt(this.mesh.count,o.matrix);
    this.mesh.setColorAt(this.mesh.count++,this.tint.set(color));
  }
  tick(dt:number,g:Ground,reduced:boolean){
    this.ball.visible=false;
    const k=this.active;
    if(!k)return false;
    this.elapsed+=dt;
    if(this.elapsed>=(k==='car'?1.65:8)){
      this.active=undefined;this.mesh.visible=false;this.mesh.count=0;return false;
    }
    const t=reduced?(k==='football'?5.4:3.2):this.elapsed;
    const fade=Math.min(1,t*3,(8-t)*2);
    if(this.car)this.base.set(this.car.x,this.car.y,0);
    const {x,y}=this.base;
    this.base.z=g(x,y);
    this.heading=0;this.mesh.visible=true;this.mesh.count=0;
    const box=this.card.bind(this),sin=Math.sin,cos=Math.cos;
    const ball=(x:number,y:number,z:number,r:number,color:string)=>{
      this.ball.visible=true;
      this.ball.position.set(x*cos(this.heading)-y*sin(this.heading),y*cos(this.heading)+x*sin(this.heading),z).add(this.base);
      this.ball.scale.setScalar(r);
      this.ball.material.color.set(color);
    };
    const player=(u:number,v:number,z:number,c:string,s:number)=>{
      for(const side of [-1,1])box(u+side*.19*s,v,z+.4*s,.24*s,.32*s,.8*s,ink,side*.19);
      box(u,v,z+1.12*s,.78*s,.49*s,.81*s,c);
      box(u,v,z+1.76*s,.52*s,.48*s,.51*s,'#edb981');
      box(u,v,z+2*s,.54*s,.49*s,.16*s,ink);
    };
    if(k==='bells'||k==='leaves'){
      const tree=k==='leaves';
      for(let i=0;i<(tree?23:14);i++){
        const a=i*2.4+this.variant*.37,b=t*(tree?1.7:.67)+i;
        const r=(tree?3:12)*fade*(.45+.55*sin(b)**2);
        const u=r*cos(a+b*.4),v=r*sin(a+b*.4);
        const h=tree?3.1+sin(b)*1.5:2+fade*(3+i*.42+sin(b)*2);
        if(tree&&i>2)box(u,v,h,.66*fade,.28,.046,[gold,red,'#789943'][i%3],b,a);
        else{
          const w=(tree?.5:1.55)*fade;
          box(u,v,h,.31*w,.92*w,.27*w,cream,0,a);
          for(const j of [-1,1]){
            const angle=.94*sin(t*11+i);
            box(u+j*.46*w*cos(a)*cos(angle),v+j*.46*w*sin(a)*cos(angle),h+.46*w*sin(angle),w,.49*w,.075*w,cream,-j*angle,a);
          }
        }
      }
    }else if(k==='boat'){
      // The exposed reach of the Baça between two mapped OSM vertices.
      const north=240+t*2.7,east=-47-(north-215)*20/58;
      this.base.set(east,north,g(east,north)+.18+.08*sin(t*4));
      this.heading=Math.atan2(58,-20);
      box(0,0,.24,2.7,1.08,.54,red);
      for(const s of [-1,1]){
        box(s*1.52,0,.49,.93,1.08,.36,red,-s*.55);
        box(0,s*.53,.54,3.46,.13,.14,cream);
        for(let i=0;i<8;i++)box(-1.5-i*.45,s*(.63+i*.14),-.09,.35,.105,.05,cream,0,-s*.26);
      }
      box(0,0,1.85,.093,.093,2.94,ink);
      for(let i=0;i<16;i++){
        const w=1.38*(1-i/16);
        box(-w*.5,.13*sin(i*.2),.86+i*.14,w,.12,.15,cream);
        box(w*.44,0,.84+i*.12,w*.83,.1,.132,gold);
      }
      box(-.36,0,3.21,.68,.12,.34,red);
    }else if(k==='water'){
      for(let i=0;i<12;i++)for(let j=0;j<10;j++){
        const a=i*tau/12+t*.28,p=(j/10+t*.81)%1;
        const r=.55+4*p,h=fade*(5+2*sin(a*3+t*4));
        box(r*cos(a),r*sin(a),.83+4*p*(1-p)*h,.29,.26,.54*fade,j%3?'#7ccad3':cream,0,a);
      }
    }else if(k==='castle'){
      raiseCastle(box,g,t,this.base.z);
    }else if(k==='football'){
      this.heading=.315;
      const p=Math.min(1,t/5);
      for(let j=0;j<10;j++){
        const side=j%2?1:-1;
        player(side*(6+j*1.76+sin(t*3+j)*3),-33+j*6+p*18,.88,side>0?red:blue,1.48);
      }
      player(-4*sin(t*2),49,.88,gold,1.5);
      player(6*sin(3*p*Math.PI),-12+52*p,.88,red,1.48);
      ball(6*sin(3*p*Math.PI),-10+63*p,1.64+4*Math.abs(sin(p*Math.PI*3)),.8,cream);
      if(p===1)for(let i=0;i<36;i++)box(9*sin(i*3),49+cos(i)*4,2+Math.abs(sin(t+i))*12*fade,.65,.3,1,i%2?gold:red,t,i);
    }else if(k==='tennis'){
      this.heading=.104;
      const a=t*3.1;
      for(const s of [-1,1]){
        const u=s*3*cos(a*.5);
        player(u,10*s,.77,s>0?blue:red,1.14);
        box(u+.68,9.7*s,2.2,.56,.14,.72,cream,.5*sin(a));
      }
      ball(.68+3*cos(a*.5)*cos(a),9.5*cos(a),2.1+3*sin(a)**2,.285,'#ffec62');
    }else if(k==='cafe'){
      this.heading=.28;this.base.z=g(168,392.6)+1.225;
      for(const s of [-1,1]){
        box(s*.25,0,.1,.29,.29,.2,cream);
        box(s*.25,0,.21,.23,.23,.025,ink);
        box(s*.42,0,.14,.1,.08,.08,cream);
        for(let i=0;i<9;i++){
          const p=(t*.47+i/9)%1;
          box(s*(.26+.14*sin(9*p+t)),0,.3+p*1.64,.12,.08,.17,cream,p);
        }
        box(s*.29,0,2.5+.11*sin(t*3),.65,.12,1.23,red,s*.68);
      }
    }else{
      for(const s of [-1,1])for(let i=-1;i<=1;i++){
        const r=1.5+(t*2)%1;
        box(s*r,0,1.4+i*.7,.78,.14,.15,gold,-s*i*.55);
      }
    }
    this.mesh.instanceMatrix.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
    return true;
  }
  dispose(){this.ball.geometry.dispose();this.ball.material.dispose();this.sound(false);this.mesh.dispose();this.geo.dispose();this.mat.dispose()}
}
