import type {Face,Point} from './PaperFootprint';
import portals from './portals.json';
import {piece,type Travel} from './Plywood';
import type {westStair} from './AbbeyEntrance';

export const cream='#ffedcd', wood='#c59763',dark='#674e39',ivory='#fff4db';
export class Cards{
  constructor(readonly face:Face){}
  part(travel:Travel){return new Cards(piece(this.face,travel))}
  at(x:number,y:number,z:number,a=0){
    const c=Math.cos(a),s=Math.sin(a);
    return new Cards((points,color,travel)=>this.face(points.map(([u,v,w])=>[x+u*c-v*s,y+u*s+v*c,z+w]),color,travel));
  }
  box(x:number,y:number,z:number,w:number,d:number,h:number,color:string){
    const ring:Point[]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2,y+j*d/2,z]);
    const lid:Point[]=ring.map(([a,b])=>[a,b,z+h]);
    this.face(lid,color);
    this.face([...ring].reverse(),color);
    ring.forEach((v,i)=>{const j=(i+1)%4;this.face([v,ring[j],lid[j],lid[i]],color)});
  }
  round(x:number,y:number,z:number,r:number,R:number,h:number,color:string,n=8){
    const cap:Point[]=[];
    const pt=(i:number,l:number,H:number):Point=>[x+l*Math.cos(i*2*Math.PI/n),y+l*Math.sin(i*2*Math.PI/n),H];
    for(let i=0;i<n;i++){
      const a=pt(i,r,z),b=pt(i+1,r,z),c=pt(i+1,R,z+h),d=pt(i,R,z+h);
      this.face(R?[a,b,c,d]:[a,b,c],color);
      cap.push(d);
    }
    if(R)this.face(cap,color);
  }
  gable(w:number,d:number,h:number,rise:number,wall:string,roof:string){
    this.box(0,d/2,-1.7,w,d,h+1.7,wall);
    for(const j of [0,d]){
      const end:Point[]=[[-w/2,j,h],[w/2,j,h],[0,j,h+rise]];
      this.face(j?end.reverse():end,wall);
    }
    for(const s of [-1,1]){
      const x=s*(w/2+.24);
      const side:Point[]=[[0,-.32,h+rise+.12],[x,-.32,h],[x,d+.26,h],[0,d+.26,h+rise+.12]];
      this.face(s===1?side:side.reverse(),roof);
      this.box(x,d/2,h-.27,.19,d+.55,.27,wood);
      this.face([[0,-.34,h+rise-.1],[x,-.34,h-.26],[x,-.34,h+.045],[0,-.34,h+rise+.17]],cream);
    }
    this.box(0,d/2,h+rise+.08,.28,d+.72,.16,roof);
  }
}

export const churches:Record<string,[number,number,number,number,number,number,number,number]>={
  // Type, threshold in project metres, bearing of right-hand axis, nave dimensions and ridge rise.
  osm_way_497480587:[0,28.85,278,.021,9.5,16.75,8.35,2.52],
  lid_109:[1,-140.65,187.5,1.08,10.6,22.4,10.4,2.65],
  osm_way_415374532:[2,3.8,-79,-2.752,9,11.8,7.38,2.43],
};
export function church(id:string,ax:number,ay:number,ground:(x:number,y:number)=>number,face:Face,roof:string){
  const [i,x,y,a,w,d,h,rise]=churches[id];
  const m=new Cards(face).at(x-ax,y-ay,ground(x,y),a);
  m.gable(w,d,h,rise,ivory,roof);
  const palette=[cream,wood,'#496271','#683832','#482825'];
  for(const [k,...raw] of portals[i])m.face(raw as Point[],palette[k as number]);
  m.box(0,0,h-.23,w+.3,.56,.26,wood);
  m.box(0,-.15,h-.05,w+.48,.53,.18,cream);
  m.box(0,-.47,h+rise,.27,.25,1.65,dark);
  m.box(0,-.47,h+rise+.99,1.12,.24,.22,dark);
  if(i===0){
    // Scrolled stone surround, carved centre and deep threshold.
    for(const s of [-1,1]){
      for(let j=0;j<8;j++){
        const a=.24+j*.16;
        m.box(s*1.72*Math.cos(a),-.31,3.8+1.86*Math.sin(a),.28,.2,.29,cream);
      }
      m.round(s*1.58,-.34,.5,.18,.13,3.31,cream);
      m.round(s*1.58,-.34,3.81,.22,.21,.23,wood);
      m.box(s*.165,-.22,2.1,.07,.07,.34,wood);
    }
    m.round(0,-.39,4.84,.12,.33,.51,wood);
    m.round(0,-.39,5.35,.34,.11,.31,cream);
  }
  if(i===2){
    for(const s of [-1,1]){
      for(const x of [1.32,1.82]){
        m.round(s*x,-.39,.4,.21,.14,2.53,cream);
        m.box(s*x,-.39,2.93,.48,.42,.24,wood);
      }
    }
    m.round(0,-.28,7.64,.27,.15,.61,cream);
    m.round(0,-.28,8.25,.13,.14,.24,cream);
  }
  const count=[4,0,3][i];
  for(let j=0;j<count;j++){
    const l=1.1+(count-j)*.32;
    m.box(0,-l/2,-.55,i===1?4.8:5.6,l,.55+(j+1)*[.15,.175,.13][i],j%2?'#f0d7b1':'#d7b687');
  }
  for(const s of [-1,1]){
    const u=s*(w/2-.2);
    m.box(u,-.04,0,.49,.45,h,wood);
    m.box(u,-.04,h,.7,.62,.22,cream);
    m.round(u,0,h+.22,.31,.06,.88,wood);
    m.box(s*w/2,d/2,-.5,.18,d,1.18,wood);
    for(let j=0;j<3;j++){
      const v=d*(j+1)/4;
      m.box(s*w/2,v,h-2.37,.22,1.02,1.54,wood);
      m.box(s*(w/2+.12),v,h-2.23,.1,.7,1.12,'#496271');
      m.box(s*(w/2+.18),v,h-1.72,.1,.8,.064,cream);
    }
    if(i===1){
      // Two flights descend sideways from the church terrace.
      m.box(s*1.91,-.29,2.1,.32,.5,4.02,cream);
      m.box(s*1.91,-.29,5.84,.58,.61,.41,wood);
      for(let j=0;j<12;j++){
        const x=s*(1.71+j*.305),z=(12-j)*.175;
        m.box(x,-2.45,-.5,.31,1.72,z+.5,ivory);
        m.box(x,-2.45,z,.34,1.79,.075,cream);
        m.box(x,-3.28,z,.064,.08,.92,dark);
      }
      for(const z of [2.4,3.1]){
        m.face([[s*1.54,-3.29,z],[s*5.25,-3.29,z-2.1],[s*5.25,-3.29,z-2],[s*1.54,-3.29,z+.1]],dark);
      }
      for(let j=0;j<11;j++)m.box(s*(1.57+j*.36),-1.6,2.1,.06,.065,.97,dark);
      m.box(s*3.4,-1.6,3.07,3.8,.12,.1,dark);
    }
  }
  if(i===1){
    m.box(0,-.77,-.7,10.6,1.56,2.8,ivory);
    m.box(0,-2.42,-.62,3.17,1.75,2.72,ivory);
    m.box(0,-3.28,2.1,3.3,.28,.14,wood);
    for(let j=-5;j<=5;j++)m.box(j*.31,-3.27,2.2,.063,.078,.93,dark);
    m.box(0,-3.27,3.13,3.3,.13,.1,dark);
    const wing=m.at(-8.1,3,0);
    wing.gable(5.5,18,8.8,1.22,ivory,roof);
    for(const u of [-1.22,1.22]){
      for(const z of [1.5,5.26]){
        wing.box(u,-.08,z,1.49,.18,2,cream);
        wing.box(u,-.21,z+.14,1.23,.14,1.69,'#496271');
        wing.box(u,-.32,z+.14,.09,.08,1.69,cream);
        wing.box(u,-.32,z+1.32,1.23,.08,.11,cream);
      }
    }
    for(let j=0;j<5;j++){
      wing.box(-2.78,1.6+j*3.4,4,.2,1.3,2.3,wood);
      wing.box(-2.89,1.6+j*3.4,4.2,.1,.97,2,'#496271');
    }
  }
  if(i===2)m.at(0,d,0).gable(5.4,5.6,6.1,1.6,ivory,roof);
}

export function abbeySteps(m:Cards,{toe,run,first,rise,foot,width,landing,edge,inner,outer}:ReturnType<typeof westStair>){
  const stone='#d5c8b3',light='#faf3df',shade='#a28f78';
  for(let k=0;k<8;k++){
    const front=toe+k*run,back=k===7?-.28:front+run,z=first+rise*k;
    m.box(0,(front+back)/2,foot,width(k),back-front+.006,z-foot-.065,shade);
    m.box(0,(front+back)/2-.035,z-.065,width(k)+.04,back-front+.074,.065,stone);
  }
  // Returns on the raised terrace. The paired inner pinnacles frame the stair.
  for(const s of [-1,1]){
    const x=s*(outer+inner)/2,w=outer-inner;
    m.box(x,(edge-3.1)/2,foot,w,-3.1-edge,landing-foot,stone);
    m.box(x,edge+.44,landing,w,.88,1.58,stone);
    m.box(x,edge+.42,landing+1.58,w+.24,1.17,.23,light);
    m.box(x,edge,landing,w,.21,.17,shade);
    for(let i=-1;i<=1;i++){
      m.box(x+i*2.42,edge-.03,landing+.36,2.1,.08,.92,shade);
      m.box(x+i*2.42,edge-.09,landing+.43,1.95,.08,.78,stone);
    }
    m.box(s*15.83,(edge-3.1)/2,landing,.94,-3.1-edge,1.58,stone);
    m.box(s*15.83,(edge-3.1)/2,landing+1.58,1.12,-3.1-edge,.23,light);
    for(const [u,y] of [[9,edge+.44],[10.48,edge+.44],[15.83,edge+.44],[15.83,-6.14],[15.83,-4.14]]){
      const z=landing+1.81;
      m.box(s*u,y,z,.77,.77,1.39,stone);
      m.box(s*u,y,z+1.39,1.08,1.08,.22,light);
      for(let j=0;j<4;j++){
        m.round(s*u,y,z+1.61+j*.49,.57-.12*j,.34-.11*j,.5,j%2?stone:light);
      }
    }
  }
}
