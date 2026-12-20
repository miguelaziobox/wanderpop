import {Cards,ivory,cream} from './CardModel';
import {capTravel} from './Plywood';
import type {Point,Rings} from './PaperFootprint';
import type {Frontage} from './Frontage';

// South of Escola D. Pedro I. Measured axes from DGT Ortos2018, adjusted
// for the school path and the kerbs. Heights interpreted from street photos.
// Local u runs along the shopfronts, v towards the school.
const angle=Math.PI/18,c=Math.cos(angle),s=Math.sin(angle);
export function pedroPoint(u:number,v:number):[number,number]{
  return [800+c*u-s*v,170+s*u+c*v];
}
export const westStub='ovt_c74f8514d4f74e2abe06ae55d5a67400';
export const eastAnchor='osm_way_1120555597';
type Part='shops'|'gallery'|'passage';
type Wing={part:Part;side:number};
type Lot={
  chunk:string;slot:number;height:number;base:number;outline:Rings[0];plan:Frontage;wing:Wing;
};
export const pedroLots:Record<string,Lot>={};
function lot(id:string,part:Part,side:number,l:number,b:number,r:number,t:number,height:number){
  const outside=side<0?3:1;
  const blind=part==='gallery'?[0,outside]:[0,1,2,3];
  pedroLots[id]={
    chunk:side>0?'c_8_1':'c_7_1',slot:id===westStub?1:-1,height,
    base:part==='passage'?4.5:0,wing:{part,side},
    outline:[pedroPoint(l,b),pedroPoint(r,b),pedroPoint(r,t),pedroPoint(l,t)],
    plan:{front:part==='gallery'?outside:0,blind,floors:part==='passage'?4:5,
      paint:'#fff8e9',trim:'#805046',tile:'#bd593a',roof:part==='gallery'?'flat':'hip',
      sash:'paired',shutters:false,balconies:[]}
  };
}
// One tiny Overture shed is the only return inside the complex. Incorporate
// it into the west end rather than keeping a second building in the arcade.
lot(westStub,'shops',-1,-24.4,-30,-3.6,-12,15.65);
lot('pedro_east_shops','shops',1,2.1,-30,22.9,-12,16.05);
lot('pedro_passage','passage',0,-3.6,-29.4,2.1,-16,16);
lot('pedro_west','gallery',-1,-23.8,-12,-6.8,36.5,14.95);
lot('pedro_east','gallery',1,5.7,-12,22.3,36.5,15.8);

const glass='#496271',shade='#987967',red='#80453c',white='#fff9eb';
type Edge={m:Cards;w:number;h:number;ground:(x:number,y:number)=>number};

// The front balconies have bowed solid parapets, while the side galleries
// have long straight slabs with a narrow red lip and regular party walls.
function bow(m:Cards,x:number,z:number,r:number){
  const points:Point[]=[];
  for(let i=0;i<=8;i++){
    const a=Math.PI*i/8;
    const p:Point=[x-r*Math.cos(a),-.25-1.42*Math.sin(a),z];
    if(i){
      const q=points[i-1];
      const strip=(lo:number,hi:number,tint:string)=>m.face([
        [q[0],q[1],z+lo],[p[0],p[1],z+lo],[p[0],p[1],z+hi],[q[0],q[1],z+hi]
      ],tint);
      strip(-.18,.58,white);
      strip(.58,.65,red);
      strip(.65,.73,cream);
    }
    points.push(p);
  }
  m.face(points,ivory);
  m.face(points.map(([u,v]):Point=>[u,v,z-.18]).reverse(),shade);
}

function terrace({m,w,h}:Edge,sections:number){
  const span=w/sections;
  for(let j=0;j<sections;j++){
    const x=(j+.5)*span-w/2;
    const unit=m.at(x,0,0);
    unit.box(0,-.045,h-16.5,span-.35,.10,16.2,'#ebd6b7');
    unit.box(0,-.13,h-15.5,span*.42,.23,2.6,red);
    for(let i=0;i<4;i++){
      const z=h-12.5+i*3.1;
      for(let k=0;k<4;k++){
        const a=(k-1.5)*span/4;
        unit.box(a,-.135,z+.17,span*.16,.2,2.18,k===1?'#ab9e87':glass);
        unit.box(a,-.25,z+.15,.085,.1,2.24,white);
      }
      unit.box(0,-.78,z-.15,span,1.63,.19,cream);
      unit.box(0,-1.51,z,span-.08,.15,.68,white);
      unit.box(0,-1.53,z+.7,span-.06,.12,.08,red);
    }
    for(const sign of [-1,1])unit.box(sign*(span/2-.095),-.74,h-12.55,.19,1.56,12.58,white);
    unit.box(0,-.75,h-.3,span,1.73,.41,ivory);
  }
}

function shopfront({m,w,h,ground}:Edge,side:number){
  const base=h-12.5;
  const outside=side*(w/2-1.1);
  // A glazed vertical stairwell turns the outside corner.
  m.round(outside,0,base,1,1,12.45,glass,14);
  for(const dx of [-.78,0,.78])m.box(outside+dx,-Math.sqrt(1-dx*dx),base,.10,.10,12.45,white);
  for(let i=0;i<4;i++){
    const z=base+3.1*i;
    m.round(outside,0,z,1.06,1.06,.17,cream,14);
    for(const k of [-1,1]){
      const x=side*.45+k*2.85;
      m.box(x,-.06,z+.05,5.36,.15,2.94,'#c7ab92');
      m.box(x,-.16,z+.13,3.8,.14,2.25,glass);
      m.box(x,-.25,z+.13,.12,.1,2.26,cream);
      bow(m,x,z,2.74);
      m.box(-side*(7.2+k*1.17),-.07,z+1.12,1.24,.15,1.15,glass);
      m.box(-side*(7.2+k*1.17),-.19,z+1.07,1.42,.34,.1,cream);
    }
  }
  for(const x of [-5.7,0,5.7])m.box(side*.45+x,-.39,base-.17,.36,.83,12.7,white);
  m.box(0,-.45,h-.27,w,1.1,.38,white);
  // Recessed shops, raised plinth and steps follow the changing street level.
  for(let j=0;j<5;j++){
    const a=(j-2)*w/5;
    m.box(a,-.09,base-3,w/5-.22,.21,2.75,glass);
    m.box(a,-.23,base-3,.12,.11,2.8,ivory);
    m.box(a,-.23,base-.94,w/5-.12,.13,.1,cream);
    m.box(a,-1,base-5.8,w/5,2.08,2.82,'#d6b694');
    m.box(a,-2.05,base-3.85,1.4,.15,.48,red);
    if(j!==2)for(const dz of [2.28,2.52])m.box(a,-2.04,base-dz,w/5,.1,.08,red);
    m.box(a-w/10,-1.98,base-3,.09,.09,.74,red);
  }
  m.box(0,-.98,base-.36,w+.12,2.05,.34,ivory);
  m.box(-side*4.2,-1.32,base-.67,4.1,2.58,.36,side<0?'#39705a':'#ae5c39');
  m.box(0,-.29,base-3,1.63,.24,2.51,'#343d3a');
  for(const s of [-1,1])m.box(.37*s,-.43,base-2.86,.64,.12,2.21,'#6b828e');
  const rise=Math.max(.12,base-2.98-ground(0,-4));
  const n=Math.ceil(rise/.19);
  for(let i=0;i<n;i++){
    const z=base-3-rise*i/n,y=-2.18-i*.28;
    m.box(0,y,z-.62,3.3,.32,.62,cream);
    for(const s of [-1,1])m.box(1.63*s,y,z-.72,.17,.3,1.04,'#c7ab92');
  }
}

// Low tiled caps over the street-facing returns; the long wings have
// service hatches and chimney groups on flat roofs.
function hip({m,w,h}:Edge){
  const cap=m.part(capTravel).at(0,0,h);
  const a=w/2+.18;
  const p:Point=[-a,-.27,.04],q:Point=[a,-.27,.04],r:Point=[a,18.1,.04],t:Point=[-a,18.1,.04];
  const u:Point=[-4,9,2.55],v:Point=[4,9,2.55];
  for(const pts of [[p,q,v,u],[q,r,v],[r,t,u,v],[t,p,u]])cap.face(pts,'#bd593a');
  cap.box(0,9,2.51,8.25,.25,.17,'#d07b4f');
  for(const x of [-6.6,6.6]){
    cap.box(x,11,.86,.75,.9,1.94,cream);
    cap.box(x,11,2.8,.96,1.14,.18,red);
  }
}

const parkingRows=[{side:-1,u:-31.8},{side:1,u:27.5}];
const frontBays=[-17,-14.35,-11.7,-9.05,-6.4,4.7,7.35,10,12.65];
export const pedroCars:[number,number,number][]=[];
for(const {side,u} of parkingRows){
  for(const j of (side<0?[0,2,3,6,9,10,14]:[1,3,4,8,11,13,15])){
    pedroCars.push([...pedroPoint(u,-9+(j+.5)*2.65),angle+(j%3?0:Math.PI)]);
  }
}
for(const i of [1,3,5,8])pedroCars.push([...pedroPoint(frontBays[i],-40.8),angle+Math.PI/2]);

// Use the triangulated terrain of the public realm for the sloping aprons.
// Paving stays on the ground while individual buildings fold open.
export function pedroGround(world:Cards,ground:(x:number,y:number)=>number){
  const m=world.at(800,170,0,angle);
  const g=(u:number,v:number)=>ground(...pedroPoint(u,v));
  function pave(l:number,b:number,r:number,t:number,color:string,z=.094){
    const nx=Math.ceil((r-l)/1.3),ny=Math.ceil((t-b)/1.3);
    const point=(i:number,j:number):Point=>{
      const u=l+(r-l)*i/nx,v=b+(t-b)*j/ny;
      return [u,v,g(u,v)+z];
    };
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      m.face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],color);
    }
  }
  const paper='#e5cda9';
  for(const {side,u} of parkingRows){
    const walk=u-side*2.5;
    pave(Math.min(walk,side*22),-27,Math.max(walk,side*22),36,paper);
    for(let j=0;j<16;j++){
      const y=-9+j*2.65;
      pave(u-2.5,y,u+2.5,y+2.65,'#8e8477');
      pave(u-2.5,y,u+2.5,y+.105,white,.138);
    }
    for(const y of [-10.5,35]){
      const plant=m.at(u,y,g(u,y));
      plant.box(0,0,-.3,2,2,.56,'#bf8153');
      plant.round(0,0,.2,1.02,.68,.53,'#69823d');
      plant.round(0,0,.7,.76,.14,.56,'#93a844');
    }
  }
  // Follow the inside of the bend and stop short of the through footway.
  const sweep=[[-28,-38],[-20,-43.9],[-6,-47.4],[6,-44.7],[15,-43.5],[24,-38.5]];
  for(let i=1;i<sweep.length;i++){
    const [a,y]=sweep[i-1],[b,z]=sweep[i],n=Math.ceil(b-a);
    const point=(k:number,j:number):Point=>{
      const u=a+(b-a)*k/n,v=-27+(y+(z-y)*k/n+27)*j/18;
      return [u,v,g(u,v)+.094];
    };
    for(let k=0;k<n;k++)for(let j=0;j<18;j++){
      m.face([point(k,j),point(k,j+1),point(k+1,j+1),point(k+1,j)],j===17?'#bf986b':paper);
    }
  }
  for(const u of frontBays){
    pave(u-1.325,-43.1,u+1.325,-38.5,'#938879',.162);
    pave(u-1.325,-43.1,u-1.2,-38.5,cream,.19);
  }
  pave(-2.2,-21,.6,40,paper);
  for(const u of [-21,18]){
    const planter=m.at(u,-35.4,g(u,-35.4));
    planter.round(0,0,-.4,1.42,1.46,.86,'#bf8153',10);
    planter.round(0,0,.46,1.37,1.37,.11,'#719045',10);
    planter.round(0,0,.48,.21,.17,2.5,'#825234');
    planter.round(0,0,2.2,1.03,1.81,1.87,'#62783a',7);
    planter.round(0,0,4.07,1.81,.49,1.74,'#91a348',7);
  }
}

export function pedroDetails(wing:Wing,edge:(i:number)=>Edge){
  const {side,part}=wing,front=edge(0);
  if(part==='passage'){
    for(const i of [0,2]){
      const {m,w,h}=edge(i);
      for(let f=0;f<4;f++){
        m.box(0,-.11,h-11.65+f*3.1,w*.54,.24,1.45,glass);
        m.box(0,-.25,h-11.65+f*3.1,.14,.11,1.5,ivory);
      }
    }
    return;
  }
  const flank=edge(side<0?3:1);
  terrace(flank,part==='shops'?1:3);
  if(part==='shops'){
    hip(front);
    shopfront(front,side);
    return;
  }
  const roof=front.m.part(capTravel).at(0,0,front.h);
  for(const y of [8,24,40]){
    roof.box(0,y,0,4.6,3,.68,ivory);
    roof.box(0,y,.68,4.88,3.25,.17,'#997867');
    for(const x of [-4,4]){
      roof.box(x,y+3,0,.78,.85,1.3,cream);
      roof.box(x,y+3,1.3,.95,.99,.14,red);
    }
  }
}
