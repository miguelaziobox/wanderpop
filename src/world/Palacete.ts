import {Cards,ivory,cream,wood,dark} from './CardModel';
import type {Face,Point} from './PaperFootprint';
import windows from './rinoWindows.json';
import {capTravel,ply} from './Plywood';

export const rinoId='osm_way_1120313963';
const blue='#8fc1dc',tile='#c46244',metal='#55473c';
const tau=2*Math.PI;
function sash(m:Cards,x:number,z:number,style:number,scale=1){
  m=m.part(style===3?capTravel:[1.1,-2.65,z>5?3.5:2.1,z>5?.24:.19]);
  for(const [k,...poly] of windows[style]){
    m.face(poly.map(p=>{const [u,v,w]=p as number[];return [x+u*scale,v*scale,z+w*scale]}),[ivory,wood,'#48606a'][k as number]);
  }
}
function cap(m:Cards,w:number,d:number,z:number,h:number,tw:number,td:number){
  m=m.part(capTravel);
  const ring=(w:number,d:number,z:number):Point[]=>[[-w,-d,z],[w,-d,z],[w,d,z],[-w,d,z]];
  const a=ring(w/2,d/2,z),b=ring(tw/2,td/2,z+h);
  for(let i=0;i<4;i++){const j=(i+1)%4;ply(m.face,[a[i],a[j],b[j],b[i]],tile,[0,0,-.17])}
  ply(m.face,b,tile,[0,0,-.17]);
  m.box(0,0,z+h,tw+.12,td+.1,.12,wood);
}
function facade(m:Cards,w:number,cols:number,door=false){
  for(const [z,h] of [[.7,.32],[5.3,.28],[9.54,.21],[9.97,.35]]){
    m.box(w/2,-.08,z,w+.08,.31,h,ivory);
    m.box(w/2,-.12,z-.11,w+.08,.26,.1,wood);
  }
  for(const x of [.15,w-.15])m.box(x,-.06,.92,.28,.21,9.21,cream);
  for(let i=0;i<cols;i++){
    const x=(i+.5)*w/cols;
    sash(m,x,6.21,1,Math.min(1.05,w/cols/2.09));
    if(door){
      for(const [r,d,col] of [[1.24,.17,ivory],[.97,.29,dark]] as const){
        m.face(Array.from({length:17},(_,j)=>[x+r*Math.cos(j*Math.PI/16),-d,3.8+r*Math.sin(j*Math.PI/16)]),col);
      }
      m.box(x,-.11,.61,2.38,.22,3.54,ivory);
      m.box(x,-.25,.61,1.93,.11,3.25,dark);
      m.box(x,-.34,.62,.086,.05,3.21,wood);
      m.box(x,-.35,3.18,2,.07,.11,cream);
      for(let j=0;j<4;j++)m.box(x,-1.23+j*.27,-.28,3.8-j*.16,2.46-j*.54,.5+.16*j,cream);
    }else sash(m,x,1.42,0,Math.min(1.1,w/cols/1.94));
  }
}
// Local origin at the south-west corner of the tower. +X follows the main façade.
export function palacete(ax:number,ay:number,ground:(x:number,y:number)=>number,face:Face){
  const z=ground(138.36,85);
  const m=new Cards(face).at(138.36-ax,85-ay,z,.4548);
  const body=(x:number,y:number,w:number,d:number,h=10.21)=>{
    m.box(x,y,-1.4,w,d,h+1.4,blue);
    m.box(x,y,-1.42,w+.14,d+.14,2.1,wood);
    m.box(x,y,h-.28,w+.45,d+.45,.31,cream);
  };
  body(10.49,6.37,20.98,12.74);
  cap(m.at(10.49,6.37,0),21.63,13.43,10.22,3.55,13.16,.22);
  facade(m.at(4.56,0,0),11.03,3);
  facade(m.at(16.36,12.74,0,Math.PI),12.9,4);
  facade(m.at(20.98,0,0,tau/4),15.82,5);
  for(const [x,y,w,d] of [[.65,9.46,5.6,13.1],[18.67,12.53,4.62,6.6]]){
    body(x,y,w,d);
    cap(m.at(x,y,0),w+.56,d+.56,10.27,2.57,.18,d-w+.2);
    facade(m.at(x+w/2,y+d/2,0,Math.PI),w,2);
  }
  facade(m.at(-2.15,2.91,0),2.15,1);
  facade(m.at(-2.15,16.01,0,-tau/4),13.1,4);
  // Splayed bay. Each window is normal to its individual wall.
  const bay=m.at(18.28,0,0);
  bay.round(0,0,-1.1,2.7,2.7,11.3,blue,10);
  for(const j of [5,6,7,8,9]){
    const a=(j+.5)*tau/10;
    const wall=bay.at(2.57*Math.cos(a),2.57*Math.sin(a),0,a+tau/4);
    sash(wall,0,6.39,1,.82);sash(wall,0,1.53,0,.81);
    wall.box(.81,0,.77,.13,.16,9,ivory);
  }
  for(const t of [.72,5.29,9.54,10])bay.round(0,0,t,2.83,2.86,.24,cream,10);
  bay.round(0,0,10.24,2.93,.16,1.64,tile,10);
  bay.round(0,0,11.88,.16,0,.56,metal);
  // Three circular dormers on the street slope and five on the garden side.
  for(const back of [false,true])for(const x of back?[4,7.1,10.2,13.3,16.4]:[6.22,9.77,13.32]){
    const unit=m.part(capTravel).at(x,back?11.82:.92,11.39,back?Math.PI:0);
    unit.box(0,.8,-.64,1.24,1.65,.73,cream);
    for(let i=0;i<8;i++){
      const p=(j:number,y:number):Point=>[.66*Math.cos(j*Math.PI/8),y,.66*Math.sin(j*Math.PI/8)];
      unit.face([p(i,0),p(i,2.42),p(i+1,2.42),p(i+1,0)],tile);
    }
    sash(unit,0,0,3);
  }
  body(2.28,2.28,4.56,4.56,14.95);
  for(let i=0;i<4;i++){
    const t=m.at(2.28,2.28,0,i*tau/4).at(-2.28,-2.28,0);
    if(i===0)facade(t,4.56,1,true);
    sash(t,2.28,10.98,2);
    for(const x of [.2,4.36])t.box(x,-.062,9.96,.29,.26,4.82,cream);
    for(const h of [10.26,14.37,14.78])t.box(2.28,-.16,h,5.03,.59,.19,ivory);
  }
  const tower=m.part(capTravel).at(2.28,2.28,0);
  cap(tower,4.47,4.47,14.96,4.05,1.46,1.46);
  tower.box(0,0,19.09,1.73,1.73,.27,cream);
  for(const r of [.69,2.13])for(const a of [-r,r])for(const b of [-r,r]){
    const base=r===.69?19.34:14.94;
    tower.round(a,b,base,.157,.1,.38,wood);
    tower.round(a,b,base+.38,.1,.012,.67,metal);
  }
  tower.round(0,0,19.35,.095,.01,2.22,metal);
  // West and garden returns of the main staircase tower.
  for(const [x,y,a] of [[0,2.91,-tau/4],[4.56,0,tau/4]]){
    const t=m.at(x,y,0,a);
    for(const z of [1.46,6.16])sash(t,1.44,z,z>5?1:0,.86);
  }
  m.box(10,-1,.12,11.3,2,.58,cream);
  for(let j=0;j<=42;j++){
    const x=4.5+j*.262;
    m.box(x,-2,.69,.041,.045,.93,metal);
    if(j%7===0)m.box(x,-2,.69,.26,.26,1.05,ivory);
  }
  m.box(10,-2,1.59,11.15,.095,.086,wood);
}

export function rinoGate(m:Cards,g:(x:number,y:number)=>number){
  // Intersection of the boundary wall with the centre of driveway 863622273.
  const a=.406,x=154.33,y=61.09;
  const height=(d:number)=>g(x+Math.cos(a)*d,y+Math.sin(a)*d);
  const post=2.57;
  for(const side of [-1,1]){
    const length=(side<0?21.71:12.29)-post,n=Math.ceil(length/.55);
    for(let j=0;j<n;j++){
      const d=(j+.5)*length/n,s=side*(post+d);
      const u=m.at(x,y,height(s),a);
      const h=1.77+1.24*Math.max(0,1-d/3.5)**2;
      u.box(s,0,-.52,length/n+.008,.42,h+.52,ivory);
      u.box(s,0,h,length/n+.014,.49,.11,cream);
    }
    const p=m.at(x,y,height(side*post),a).at(side*post,0,0);
    p.box(0,0,-.45,.74,.72,4.37,wood);
    p.box(0,0,-.36,.91,.92,.72,cream);
    for(let i=0;i<8;i++)p.box(0,0,.34+i*.48,.78,.76,.062,dark);
    p.box(0,0,3.92,.94,.94,.23,cream);
    p.round(0,0,4.15,.62,0,.6,wood,4);
    // Swing both leaves beyond 90° into the garden to clear the path.
    const leaf=p.at(-side*.28,.36,0,Math.PI/2+.099-side*.48);
    for(let j=0;j<=12;j++){
      const h=3.12+.68*Math.sin(j*Math.PI/24);
      leaf.box(j*.18,0,.18,.053,.085,h,metal);
      leaf.round(j*.18,0,h+.18,.084,0,.24,dark,5);
    }
    for(const h of [.48,1.41,2.68,3.25])leaf.box(1.08,0,h,2.2,.082,.068,metal);
  }
}
