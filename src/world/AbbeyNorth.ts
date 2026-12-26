import {Cards} from './CardModel';
import type {Face,Point} from './PaperFootprint';

// Praça D. Afonso Henriques. The north elevation turns the corner from the
// five west arches. Bay spacing and trim are visual estimates, not survey data.
const wings:Record<string,{edge:number;bays:number}|undefined>={
  osm_relation_15257346:{edge:0,bays:8},
  osm_way_1120540578:{edge:3,bays:3},
  osm_way_1120540579:{edge:3,bays:2},
  osm_way_1120306744:{edge:5,bays:5},
};
export const northWing=(id:string)=>wings[id];
const stone='#d4c8b3',pale='#f5ecd9',shade='#a99881',iron='#343d3a',glass='#48606a';
export const northStone=new Set([stone,pale,shade,'#afa18d','#887e70','#bfaf98',
  '#80786a','#908678','#998d79','#b2a28c','#d0bfa5','#bba991']);
type Wall=(x:number,y:number,z:number)=>Point;

export function northElevation(id:string,len:number,top:number,floor:(x:number)=>number,point:Wall,face:Face){
  const wing=northWing(id);
  if(!wing)return;
  const n=wing.bays,span=len/n,palace=id==='osm_relation_15257346';
  // The approach road runs close to the portal. Compress its relief to the pavement.
  const portal=id==='osm_way_1120306744';
  // Allow for the slight bend across its three footprint edges.
  const relief=(d:number)=>portal ? .11+d*.47:d;
  const m=new Cards((ps,c)=>face(ps.map(([x,y,z])=>point(x,-relief(-y),z)),c));
  // Flat grilles and muntins keep the repeated details in the existing wall batch.
  function panel(x:number,d:number,z:number,w:number,h:number,c:string){
    d=relief(d);
    face([point(x-w/2,-d,z),point(x+w/2,-d,z),point(x+w/2,-d,z+h),point(x-w/2,-d,z+h)],c);
  }
  const base=floor(len/2),height=top-base,mid=base+height*.31,upper=base+height*.62;
  m.box(len/2,-.08,top-.69,len,.36,.48,stone);
  m.box(len/2,-.21,top-.28,len,.64,.24,pale);
  const cx=len/2, recess='#28282a', ash='#afa18d', aged='#887e70';
  function disc(x:number,z:number,r:number,d:number,c:string){
    m.face(Array.from({length:32},(_,i)=>[x+r*Math.cos(i*Math.PI/16),-d,z+r*Math.sin(i*Math.PI/16)]),c);
  }
  // Nested round heads leave a dark reveal inside each limestone surround.
  function arch(x:number,z:number,w:number,h:number,grille=false){
    const spring=z+h-w/2;
    for(const [extra,d,c] of [[.38,.14,aged],[.32,.19,stone],[.19,.23,pale],[.12,.25,shade],[0,.27,recess]] as const){
      const r=w/2+extra;
      m.face([[x-r,-d,z],[x+r,-d,z],...Array.from({length:13},(_,i):Point=>
        [x+r*Math.cos(i*Math.PI/12),-d,spring+r*Math.sin(i*Math.PI/12)])],c);
    }
    for(const s of [-1,1]){
      const u=x+s*(w/2+.21);
      m.box(u,-.28,z,.18,.17,spring-z,stone);
      m.box(u,-.3,spring-.13,.44,.28,.16,pale);
    }
    m.box(x,-.25,z-.15,w+.74,.56,.15,stone);
    if(grille)grid(x,z,w,spring-z);
  }
  function grid(x:number,z:number,w:number,h:number){
    panel(x,.28,z,w,h,'#393739');
    for(let i=1;i<7;i++)panel(x-w/2+w*i/7,.31,z,.047,h,iron);
    for(let i=1;i<6;i++)panel(x,.32,z+h*i/6,w,.05,iron);
  }
  if(id==='osm_way_1120540579'){
    for(const x of [len*.22,len*.49])for(const high of [false,true]){
      const z=base+height*(high ? .65:.36),h=height*(high ? .28:.21);
      panel(x,.1,z-.2,2.38,h+.42,stone);
      grid(x,z,1.94,h);
    }
    const f=m.at(len*.38,0,floor(len*.38)+.12);
    // Lobed trough, with a continuous projecting lip and inset water.
    const edge=(i:number,offset:number,z:number):Point=>[
      (i-12)*.35,-1.34+.31*Math.cos(i*Math.PI/4)+offset,z];
    for(let i=0;i<24;i++){
      const a=edge(i,0,.8),b=edge(i+1,0,.8);
      f.face([edge(i,0,-.24),edge(i+1,0,-.24),b,a],stone);
      f.face([edge(i,-.09,.77),edge(i+1,-.09,.77),edge(i+1,-.09,.93),edge(i,-.09,.93)],pale);
      f.face([edge(i,-.09,.93),edge(i+1,-.09,.93),edge(i+1,.15,.93),edge(i,.15,.93)],stone);
      f.face([a,b,[b[0],0,.8],[a[0],0,.8]],'#669996');
    }
    for(const x of [-4.18,4.18])f.box(x,-.52,-.2,.2,1.05,1.13,stone);
    f.box(0,-.14,.65,1.29,.34,.94,stone);
    for(const [r,d,c] of [[.61,.34,stone],[.45,.36,shade],[.33,.4,pale]] as const)disc(len*.38,floor(len*.38)+1.71,r,d,c);
    f.box(0,-.59,1.29,.21,.65,.19,ash);
    f.round(0,-.2,2.06,.12,.29,.45,stone);
    return;
  }
  if(!palace){
    const cap=portal?base+height*.65:top-.69;
    panel(cx,.06,base-1,len,cap-base+1,portal?aged:'#bfaf98');
    // Staggered individual stones, denser and darker near the pavement.
    for(let row=0;row<20;row++)for(let j=0;j<15;j++){
      const seed=(row*37+j*17+row*j)%23;
      if(seed>7)continue;
      const unit=len/16,z=base+(cap-base)*row/20;
      panel((j+.5+row%2*.5)*unit,.09,z,unit-.025,(cap-base)/20-.017,
        (portal?['#80786a','#908678','#998d79']:['#b2a28c','#d0bfa5','#bba991'])[seed%3]);
    }
    m.box(cx,-.18,base-.5,len,.49,1.28,aged);
    m.box(cx,-.25,base+.78,len,.65,.18,ash);
    m.box(cx,-.19,cap-.27,len,.68,.29,stone);
    const piers=portal?[.85,len-.85]:[.7,len*.31,len*.59,len*.865];
    for(const x of piers){
      m.box(x,-.49,base-.42,1.27,1.17,cap-base+.42,portal?aged:ash);
      m.box(x,-.69,base-.33,1.39,1.48,1.64,aged);
      for(const z of [base+1.31,cap-.55])m.box(x,-.64,z,1.49,1.49,.28,stone);
    }
    if(!portal){
      for(const i of [0,1,2]){
        const x=(piers[i]+piers[i+1])/2;
        for(const s of [-1,1])arch(x+s*1.03,base+height*.24,1.01,height*.205);
        if(i!==1)arch(x,base+height*.59,1.09,height*.206);
        else for(const [r,d,c] of [[2.03,.15,ash],[1.9,.21,pale],[1.73,.26,stone],[1.52,.3,aged],[1.38,.33,recess]] as const)
          disc(x,base+height*.69,r,d,c);
      }
      m.box(len-1,-.56,base-.4,2,1.4,height+.31,ash);
      for(let j=0;j<3;j++)panel(len-.9,1.28,base+2+j*3.61,.16,.99,recess);
      m.box(len-1,-.61,top-.46,2.16,1.62,.35,stone);
      return;
    }
    function balcony(x:number,z:number,w:number){
      m.box(x,-.62,z-.33,w,1.33,.33,stone);
      m.box(x,-1.16,z+.79,w,.27,.15,pale);
      for(let i=-5;i<=5;i++)m.round(x+i*(w-.2)/10,-1.16,z,.1,.074,.8,stone,5);
      for(const s of [-1,1])m.box(x+s*(w/2-.1),-.64,z,.2,1.2,.88,stone);
    }
    const sill=base+height*.325;
    arch(cx,base+.12,2.47,sill-base-.69,true);
    panel(cx,.36,base,2.47,3.15,'#50372a');
    for(const s of [-1,1]){
      panel(cx+s*.61,.39,base+.28,1.07,2.69,'#674e39');
      arch(cx+s*5.15,base+2.35,1.38,2.65,true);
      for(const u of [4,6.43])arch(cx+s*u,sill+1.14,1.07,2.19);
      const x=cx+s*2.35;
      panel(x,.16,cap+.28,2.58,3.77,stone);
      grid(x,cap+.48,1.92,3.31);
      balcony(x,cap+.42,2.86);
      for(const [r,d,c] of [[1.63,.32,ash],[1.48,.37,pale]] as const)
        m.face(Array.from({length:17},(_,j)=>[x+r*Math.cos(j*Math.PI/16),-d,cap+4+.66*Math.sin(j*Math.PI/16)]),c);
      m.box(x,-.24,cap+3.89,3.28,.6,.22,stone);
      m.box(cx+s*7,-.19,cap,.66,.54,top-cap,stone);
      m.round(cx+s*7,0,top,.49,.09,1.85,stone);
    }
    arch(cx,sill,2.2,4.06,true);
    balcony(cx,sill,3.79);
    for(const [w,d,c] of [[7.44,.52,shade],[7.12,.56,pale],[6.26,.59,stone]] as const)
      m.face([[cx-w,-d,top-.16],[cx+w,-d,top-.16],[cx,-d,top+w*.42]],c);
    disc(cx,cap+3.52,.96,.44,ash);
    disc(cx,cap+3.52,.74,.47,pale);
    for(const s of [-1,1]){
      const x=cx+s*.32;
      for(let j=0;j<2;j++)panel(x,.52,cap+3.26+j*.44,.2,.24,aged);
    }
    panel(cx,.52,cap+3.46,.21,.26,aged);
    m.box(cx,-.23,top-.16,14.95,.87,.23,pale);
    m.round(cx,0,top+2.88,.48,.21,1.31,pale);
    m.round(cx,0,top+4.19,.24,.14,.36,stone);
    return;
  }
  m.box(len/2,-.09,upper-.39,len,.37,.22,stone);
  for(let i=0;i<n;i++){
    const x=(i+.5)*span,g=floor(x);
    panel(x,.045,g-.35,span,.99,stone);
    m.box(x,-.1,g+.6,span,.27,.15,shade);
    for(const high of [false,true]){
      const z=high?upper:mid,w=high?1.54:1.28,h=Math.min(high?2.89:2.28,(high?top-.8:upper)-z-1.08);
      panel(x,.06,z-.19,w+.56,h+.48,shade);
      panel(x,.09,z-.1,w+.42,h+.29,stone);
      panel(x,.12,z,w,h,glass);
      for(const s of [-1,1])m.box(x+s*(w/2+.11),-.14,z,.22,.21,h+.14,stone);
      for(let j=1;j<4;j++)panel(x,.2,z+h*j/4,w,.074,high?pale:iron);
      for(let j=-1;j<=1;j++)panel(x+j*w/4,.21,z,j===0?.092:.06,h,high?pale:iron);
      m.box(x,-.2,z-.18,w+.7,.57,.18,pale);
      m.box(x,-.16,z+h+.11,w+.61,.42,.25,stone);
      m.box(x,-.24,z+h+.35,w+.87,.61,.13,pale);
      if(high){
        panel(x,.07,z+h+.48,1.31,.48,shade);
        panel(x,.09,z+h+.49,1.09,.36,pale);
        m.box(x,-.45,z+.79,w+.29,.095,.086,iron);
        for(let j=-4;j<=4;j++)panel(x+j*.21,.46,z,.052,.8,iron);
      }
    }
    if(i===Math.floor(n/2)){
      const h=Math.min(3.12,mid-g-1.14);
      panel(x,.18,g,2.52,h+.26,stone);
      panel(x,.21,g,1.96,h,'#50372a');
      for(const s of [-1,1]){
        m.box(x+s*1.14,-.27,g,.27,.39,h+.2,stone);
        for(let j=0;j<2;j++)panel(x+s*.49,.24,g+.12+j*h*.48,.74,h*.42,'#674e39');
      }
      m.box(x,-.29,g+h,2.87,.64,.24,pale);
      m.box(x,-.36,g+h+.24,3.04,.78,.12,stone);
      m.box(x,-.28,g-.12,2.8,.82,.22,stone);
      for(const [r,d,c] of [[.43,.2,stone],[.3,.24,iron]] as const){
        face(Array.from({length:16},(_,j)=>point(x+r*Math.cos(j*Math.PI/8),-d,g+h+.7+r*Math.sin(j*Math.PI/8))),c);
      }
    }else{
      panel(x,.09,g+.42,1.54,.72,stone);
      panel(x,.13,g+.54,1.14,.44,glass);
    }
  }
  for(const x of [.49,len-.49]){
    const g=floor(x);
    m.box(x,-.17,g-.2,.83,.62,top-g-.16,stone);
    for(let j=0;j<5;j++)m.box(x,-.22,g+1.43+j*.53,1.02,.64,.47,j%2?stone:pale);
    m.box(x,-.23,g,1.13,.77,1.13,shade);
    for(const z of [g+1.12,upper-.42,top-.91])m.box(x,-.24,z,1.21,.81,.29,pale);
  }
}
