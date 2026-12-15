import * as THREE from 'three';
import {Cards,ivory,wood,cream,dark} from './CardModel';
import {capTravel,ply} from './Plywood';
import {foldedRoof} from './Architecture';
import type {Crease,Face,Point,Rings} from './PaperFootprint';
import type {Ground} from './PublicRealm';

const glass='#48606a',light='#6b828e',brick='#ad553f',sand='#e9bf86';
export const poolId='ovt_7d1335e6de304973968caeee972f1bbe';
export const pavilionId='osm_way_497484188';
const halls:Record<string,[number,number,number,number,number,number,number,string]>={
  // centre east, north, rotation, span along ridge, depth, eaves, crown rise
  [pavilionId]:[242.5,665.2,.325,59.3,36.8,8.35,3.8,ivory],
  osm_way_495217726:[731.8,401.3,.169,47.5,36.6,7.8,2.4,'#c87957'],
  osm_way_863806844:[621,-852,.075,47.4,28.1,7.2,2.9,ivory],
  osm_way_863806860:[497.2,-40.7,1.995,33,16.3,6.65,2.1,ivory],
};
type Style='frei'|'pedro'|'centro'|'ines'|'agro'|'infancia'|'special'|'wing';
const schools:Record<string,Style>={
  ovt_61caf5d9301f41e095d68276d9d3b11e:'centro',lid_165:'wing',
  lid_205:'ines',ovt_7e5bce2ab0364803bf7badc6129df59c:'ines',
  ovt_3f78bf47ec49407dafa1756bf4330224:'ines',ovt_30a14cec98dc40edb26a7d1340e87582:'ines',
  osm_way_863806843:'ines',osm_way_863755884:'wing',osm_way_863622277:'wing',
  ovt_1c184801fe8d4e4aa5c3c0d3fde75eb0:'special',
  lid_27:'wing',lid_30:'wing',lid_33:'wing',ovt_e234a28484994c6c85f4dd62b4746d49:'wing',
  lid_38:'wing',ovt_e237be0d044c45858b9e56601fe08084:'agro',
  ovt_db8b0830f9654904b26fd4bb731acc38:'agro',ovt_3db2def2272e4857833b350c1dd37c28:'agro',
  ovt_6f47666c2f174f9aa2367baaf4ef4fd0:'agro',ovt_d4aed8649e764b88b1aa3d4236b0d59e:'agro',
  ovt_d5f2bfd67547470197df6c7b2b66c8cd:'agro',ovt_ae3a7a468c284c469bfbb4467599481a:'agro',
};
for(let i=0;i<6;i++)schools['osm_way_'+(497484181+i)]='frei';
for(let i=0;i<5;i++)schools['osm_way_'+(495217721+i)]='pedro';
for(const id of [1119643110,1119643111,1119643112,1120311665])schools['osm_way_'+id]='infancia';
for(const id of [863806845,863806846,863806847,863806848])schools['osm_way_'+id]='agro';
const historic='osm_way_278570746';
export const isCampus=(id:string)=>!!schools[id]||!!halls[id]||id===poolId||id===historic;

// Each sheet carries its own tangent through to the shared folding shader.
function panel(emit:Face,x:number,y:number,z:number,a:number){
  const crease:Crease=[Math.sin(a),-Math.cos(a),x,y];
  return new Cards((p,c,t)=>emit(p,c,t,crease)).at(x,y,z,a);
}
function glazing(m:Cards,w:number,z:number,h:number,n:number){
  m.box(0,-.074,z,w,.135,h,glass);
  m.box(0,-.16,z-.09,w+.22,.31,.1,wood);
  m.box(0,-.16,z+h,w+.22,.33,.13,cream);
  for(let i=0;i<=n;i++)m.box((i/n-.5)*w,-.16,z,.092,.13,h,ivory);
  if(h>1.5)m.box(0,-.16,z+h*.72,w,.1,.074,ivory);
}
function entrance(m:Cards,w:number,h:number){
  glazing(m,w,0,h,4);
  m.box(0,-1.28,h+.18,w+1.6,2.72,.24,wood);
  m.box(0,-1.28,h+.42,w+1.72,2.85,.1,cream);
  for(const s of [-1,1]){
    m.box(s*(w*.5+.35),-2.27,-1.8,.22,.23,h+2,ivory);
    m.box(s*.18,-.25,.78,.055,.08,.54,wood);
  }
}

// Barrel-vaulted hall. Profile follows the low eaves and higher centre of the DGT surface.
function vault(emit:Face,x:number,y:number,z:number,a:number,w:number,d:number,h:number,rise:number,
               roof:string,wall:string,swim=false){
  const c=Math.cos(a),s=Math.sin(a);
  const gym=wall===sand&&!swim;
  const local=(u:number,v:number,t:number)=>panel(emit,x+c*u-s*v,y+s*u+c*v,z,a+t);
  const cap=local(0,0,0).part(capTravel);
  const level=(t:number)=>h+rise*(1-t*t);
  for(const sign of [-1,1]){
    const f=local(0,-sign*d/2,sign===1?0:Math.PI);
    f.box(0,.1,-5,w,.2,h+5,wall);
    f.box(0,-.065,-4,w,.13,4.52,wood);
    if(swim){
      if(sign===1)glazing(f,w-1.6,.68,h-1.25,Math.round(w/2.1));
      else for(let j=-1;j<=1;j++)f.box(j*w*.24,-.1,h-1.28,2.6,.15,.57,dark);
    }else{
      f.box(0,-.042,-4,w,.08,h+2.08,gym||sign<0?ivory:brick);
      glazing(f,w-1.3,h-1.78,gym?.81:1.17,Math.round(w/2.54));
      for(let j=-2;j<=2;j++)f.box(j*(w-1)/5,-.17,-2,.23,.31,h+.17,cream);
      if(sign===1){
        entrance(f,4.2,3.3);
        if(!gym){
          f.box(0,-.29,h-.18,14.4,.32,1.66,ivory);
          // A cut-paper runner over a pair of sweeping green stripes.
          for(let j=0;j<2;j++)for(let i=0;i<16;i++){
            const p=(k:number,r:number):Point=>[k*.72-5.8,-.47,h+.18+j*.36+r+.23*Math.sin(k*.45+j)];
            f.face([p(i,0),p(i+1,0),p(i+1,.18),p(i,.18)],j?'#528680':'#92ab58');
          }
        }
      }
    }
    const end=local(sign*w/2,0,sign*Math.PI/2);
    end.box(0,.1,-5,d,.2,h+5,wall);
    if(swim)glazing(end,d*.67,.85,h-1.61,8);
    else end.box(0,-.04,-3,d,.08,4.2,brick);
    for(let i=0;i<14;i++){
      const left=i/7-1,right=(i+1)/7-1;
      const u=left*d/2,v=right*d/2;
      end.face([[u,0,h-.02],[v,0,h-.02],[v,0,level(right)],[u,0,level(left)]],wall);
      end.face([[u,-.12,level(left)-.26],[v,-.12,level(right)-.26],[v,-.12,level(right)],[u,-.12,level(left)]],wood);
    }
  }
  for(let i=0;i<14;i++){
    const u=i/7-1,v=(i+1)/7-1;
    const corner=(side:number,t:number):Point=>[side*(w/2+.39),t*(d/2+.31),level(t)+.21];
    ply(cap.face,[corner(-1,u),corner(1,u),corner(1,v),corner(-1,v)],roof,[0,0,-.21]);
    if(i>0)cap.box(0,u*(d/2+.31),level(u)+.205,w+.83,.095,.07,cream);
  }
}
function wing(emit:Face,x:number,y:number,z:number,a:number,w:number,d:number,h:number,color:string){
  for(let i=0;i<4;i++){
    const t=i*Math.PI/2+a,l=i%2?d:w,r=(i%2?w:d)/2;
    const m=panel(emit,x+Math.sin(t)*r,y-Math.cos(t)*r,z,t);
    m.box(0,.09,-5,l,.19,h+5,color);
    if(l>8)glazing(m,l*.74,h-1.56,1.02,Math.round(l/2));
  }
  const cap=panel(emit,x,y,z,a).part(capTravel);
  cap.box(0,0,h,w+.6,d+.6,.24,wood);
  cap.box(0,0,h+.24,w+.72,d+.72,.1,ivory);
}

export function campusBuilding(id:string,rings:Rings,ax:number,ay:number,g:Ground,emit:Face){
  if(id===historic){
    const z=g(448,302)+.27,a=.367;
    for(let i=0;i<4;i++){
      const t=a+i*Math.PI/2,d=i%2?17.15:4.74,w=i%2?9.48:34.3;
      const m=panel(emit,448.1-ax+Math.sin(t)*d,302.1-ay-Math.cos(t)*d,z,t);
      m.box(0,.1,-3,w,.2,8.35,ivory);
      m.box(0,-.08,-3,w,.16,3.54,wood);
      for(const s of [-1,1]){
        if(i%2===0){
          const entry=m.at(s*3.4,0,0);
          entry.box(0,-.1,0,1.53,.22,3.81,'#683832');
          entry.box(0,-.21,3.05,1.23,.1,.51,glass);
          entry.box(0,-.43,-1,2.4,.94,1.14,cream);
        }
        for(let j=0;j<(i%2?1:2);j++){
          const f=m.at(s*(i%2?1.88:7.53+j*5.36),0,0);
          const span=i%2?2.54:4.03;
          glazing(f,span,1.12,2.86,i%2?2:4);
          f.box(0,-.17,4.02,span+.27,.31,.23,brick);
          for(const k of [-1,1])f.box(k*span/2,-.13,1.02,.16,.29,2.98,cream);
        }
      }
    }
    const m=panel(emit,448.1-ax,302.1-ay,z,a).part(capTravel);
    for(const s of [-1,1]){
      ply(m.face,[[s*17.63,s*5.21,5.25],[-s*17.63,s*5.21,5.25],[-s*12,0,7.53],[s*12,0,7.53]],'#c46244',[0,0,-.2]);
      ply(m.face,[[17.63*s,-5.21*s,5.25],[17.63*s,5.21*s,5.25],[12*s,0,7.53]],'#c46244',[0,0,-.2]);
    }
    m.box(0,0,7.52,24.3,.28,.16,brick);
    return;
  }
  if(id===poolId){
    const a=.325,z=g(266,615)+.27;
    vault(emit,255-ax,609-ay,z,a,30,27,5.1,2.32,ivory,sand,true);
    vault(emit,287-ax,624-ay,z,a,20.2,21.5,4.65,1.82,'#e1ded1',sand,true);
    wing(emit,273-ax,615-ay,z,a,13,28,3.8,cream);
    const door=panel(emit,255-15*Math.cos(a)-ax,609-15*Math.sin(a)-ay,z,a-Math.PI/2);
    entrance(door,5.5,3.03);
    const sign=panel(emit,255+13.5*Math.sin(a)-ax,609-13.5*Math.cos(a)-ay,z,a);
    sign.box(0,-.34,4.14,10.4,.37,1.59,ivory);
    for(let i=0;i<24;i++)for(let j=0;j<3;j++){
      const p=(k:number,r:number):Point=>[k*.38-4.56,-.54,4.44+.36*j+.105*Math.sin(k*.87)+r];
      sign.face([p(i,0),p(i+1,0),p(i+1,.18),p(i,.18)],['#317887','#459ca7','#7db4ae'][j]);
    }
    // Flat solar collectors on the east service wing.
    const collectors=panel(emit,287-ax,624-ay,z,a).part(capTravel);
    for(let k=-2;k<=2;k++)collectors.box(k*3.4,0,6.71,3.14,4.2,.14,glass);
    return;
  }
  if(halls[id]){
    const [x,y,a,w,d,h,rise,roof]=halls[id];
    const z=g(x,y)+.26;
    vault(emit,x-ax,y-ay,z,a,w,d,h,rise,roof,id==='osm_way_863806860'?sand:ivory);
    if(id===pavilionId){
      wing(emit,210.7-ax,657-ay,z,a,9.7,31.9,4.2,brick);
      const door=panel(emit,210.7-4.9*Math.cos(a)-ax,657-4.9*Math.sin(a)-ay,z,a-Math.PI/2);
      entrance(door,6.4,3);
      for(let i=0;i<16;i++)door.box(-12+i*.38,-1.13,-2,.39,2.24,2.25+i*.24,cream);
      door.box(-5.09,-1.13,-2,1.85,2.24,6.17,cream);
    }else if(id==='osm_way_495217726'){
      for(const side of [-1,1])wing(emit,732+side*28-ax,401.5+side*4.77-ay,z,a,9,32,5.3,brick);
    }else if(id==='osm_way_863806844')wing(emit,617-ax,-833-ay,z,a,51,11.3,3.7,ivory);
    else wing(emit,508.1-ax,-36-ay,z,a,33,8,4.6,cream);
    return;
  }
  const school=schools[id],ring=rings[0];
  const [x,y]=ring.reduce(([sx,sy],[u,v])=>[sx+u/ring.length,sy+v/ring.length],[0,0]);
  const z=g(x+ax,y+ay)+.24;
  const floors=school==='wing'||school==='infancia'||school==='agro'||id==='osm_way_497484183'||id==='osm_way_497484186'?1:
    id==='lid_205'?3:2;
  const h=floors*3.6+.5;
  const paint=school==='centro'?'#edb445':school==='pedro'?'#4b958b':school==='ines'||school==='agro'?brick:
    school==='infancia'?'#df9851':'#a97a56';
  let front=0,longest=0;
  for(let i=0;i<ring.length;i++){
    const [u,v]=ring[i],[p,q]=ring[(i+1)%ring.length],l=Math.hypot(p-u,q-v);
    // The agricultural school faces the courtyard, away from the service lane.
    if(id==='ovt_d4aed8649e764b88b1aa3d4236b0d59e'&&q>v&&p>u)continue;
    if(l>longest){front=i;longest=l}
  }
  for(let i=0;i<ring.length;i++){
    const [u,v]=ring[i],[p,q]=ring[(i+1)%ring.length],l=Math.hypot(p-u,q-v);
    if(l<.04)continue;
    const m=panel(emit,(u+p)/2,(v+q)/2,z,Math.atan2(q-v,p-u));
    m.box(0,.1,-5,l,.2,h+5,ivory);
    m.box(0,-.06,-5,l,.13,5.74,school==='centro'?dark:wood);
    m.box(0,-.052,h-.47,l,.12,.43,paint);
    if(l<4.2)continue;
    for(let k=0;k<floors;k++){
      const width=l-1.75,split=k===0&&i===front&&l>13;
      const bays=school==='centro'?1:Math.max(1,Math.floor(width/6));
      const n=split?2:bays,size=split?(width-5.8)/2:width/n;
      for(let j=0;j<n;j++){
        const w=size-(school==='centro'?.08:.73);
        const b=m.at(split?(j-.5)*(size+5.8):(j-(n-1)/2)*size,0,k*3.6);
        glazing(b,w,1.06,school==='centro'?1.26:1.75,Math.ceil(w/1.53));
        if(school==='pedro'||school==='frei')b.box(0,-.43,2.91,w+.32,.94,.13,paint);
      }
      if(split)entrance(m,4.4,2.84);
    }
    m.box(-l/2+.28,-.05,-1,.49,.24,h+1,paint);
  }
  const cap=new Cards(emit).part(capTravel);
  const paths=rings.map(r=>r.map(([a,b])=>new THREE.Vector2(a,b)));
  const flat=paths.flat();
  const tile=school==='agro'||school==='infancia'||(school==='ines'&&id.startsWith('ovt_'));
  if(tile){
    foldedRoof(paths,z+h,h,{form:'gable',style:1,trim:wood,slope:.29},ivory,'#c46244',cap.face);
    return;
  }
  for(const tri of THREE.ShapeUtils.triangulateShape(paths[0],paths.slice(1)))
    ply(cap.face,tri.map(i=>[flat[i].x,flat[i].y,z+h]),school==='centro'?'#d9d1be':'#9a9488',[0,0,-.19]);
  for(let i=0;i<ring.length;i++){
    const [u,v]=ring[i],[p,q]=ring[(i+1)%ring.length];
    cap.at((u+p)/2,(v+q)/2,z+h-.04,Math.atan2(q-v,p-u)).box(0,0,0,Math.hypot(p-u,q-v)+.12,.24,.31,cream);
  }
  if((school==='frei'||school==='pedro')&&id!=='osm_way_497484186'){
    const a=school==='frei'?-.025:.175;
    const lantern=cap.at(x,y,z+h,a);
    lantern.box(0,0,0,8.5,7.7,.64,wood);
    lantern.box(0,0,.64,8.8,8,.13,light);
    for(let i=-2;i<=2;i++)lantern.box(i*1.72,0,.77,.13,8.05,.12,cream);
  }
  if(school==='centro'){
    for(let j=0;j<2;j++)for(let i=0;i<6;i++)cap.box(490+i*2.15-ax,32+j*3-ay,z+h+.11,2,2.72,.19,glass);
  }
}

export const campusKey=(id:string)=>schools[id];
