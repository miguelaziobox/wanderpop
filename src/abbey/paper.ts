import * as T from 'three';
import {PALETTE_HEX as palette} from '@/materials/MaterialPalette';
import {CardStock} from './cardStock';
import {azulejo} from './azulejo';
import type {RoomReveal} from './reveal';
import {archStrip,turned,cutout,foldedLeaf} from './mouldings';

export const ivory=palette.cream_paper,stone=palette.sandstone_warm,umber=palette.wood_groove,wood='#77472e',gold='#e6ac47',blue='#266288',green='#32725c';
const clay='#b8623d';
export function group(parent:T.Object3D,x=0,y=0,z=0){
  const node=new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

// A small repeating paper grain with occasional longer fibres.
function paper(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  let seed=73;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  ctx.fillStyle='#fffcf5';ctx.fillRect(0,0,256,256);
  for(let i=0;i<22000;i++){
    ctx.fillStyle='rgba(103,59,32,'+random()*.1+')';
    ctx.fillRect(random()*256,random()*256,i%14?1:4,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

function ceramics(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  for(let x=0;x<16;x++)for(let y=0;y<16;y++){
    ctx.fillStyle='#babcb6';ctx.fillRect(x*16,y*16,16,16);
    ctx.fillStyle=['#ffffff','#f2f5ee','#eff2ec','#fafdfa'][(x*31+y*73+x*y)%4];
    ctx.fillRect(x*16,y*16,15.4,15.4);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

// A groin vault is the envelope of two intersecting barrel vaults.
// The underside faces into the bay. Repeat the same unit mesh at different scales.
function vault(){
  const geometry=new T.PlaneGeometry(1,1,16,16);
  const pos=geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i),r=2*Math.min(Math.abs(x),Math.abs(z));
    pos.setXYZ(i,x,Math.sqrt(Math.max(0,1-r*r))*(1-.18*r),z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class Paper {
  readonly stock:CardStock;
  constructor(masks?:T.Texture,private compact=false){this.stock=new CardStock(masks)}
  private grain=paper();
  private tiles=ceramics();
  private murals:T.Texture[]=[];
  private materials=new Map<string,T.Material>();
  private shapes=new Map<string,T.BufferGeometry>();
  arch(parent:T.Object3D,x:number,y:number,z:number,r:number,rise:number,width:number,angle=0,round=false,rib=false){
    const key=['arch',r,rise,width,round,rib].join('/');
    if(!this.shapes.has(key))this.shapes.set(key,archStrip(r,rise,width,round,rib,this.compact));
    const mesh=this.mesh(parent,key,'profile',x,y,z,1,1,1);
    mesh.rotation.y=angle;
    return mesh;
  }
  mesh(parent:T.Object3D,kind:string,color:string,x:number,y:number,z:number,w:number,h:number,d:number){
    // Keep the grout spacing consistent across the taper and the different wall spans.
    const key=color==='tiles'?[kind,w,h,d].join('/'):kind;
    let shape=this.shapes.get(key);
    if(!shape){
      switch(kind){
        case 'mural':shape=new T.PlaneGeometry();break;
        case 'barrel':{
          shape=new T.PlaneGeometry(1,1,32,1);
          const pos=shape.attributes.position;
          for(let i=0;i<pos.count;i++){
            const angle=pos.getX(i)*Math.PI;
            pos.setXYZ(i,.5*Math.sin(angle),Math.cos(angle),pos.getY(i));
          }
          shape.computeVertexNormals();
          break;
        }
        case 'vault':shape=vault();break;
        case 'hood':shape=new T.CylinderGeometry(.28,.707,1,4,1,true,Math.PI/4);break;
        case 'capital':case 'plinth':case 'vase':shape=turned(kind,this.compact);break;
        case 'pew':case 'pane':case 'finial':shape=cutout(kind);break;
        case 'fold':shape=foldedLeaf();break;
        case 'roll':case 'round':shape=new T.CylinderGeometry(.5,.5,1,this.compact?16:24);break;
        case 'flare':shape=new T.CylinderGeometry(.29,.5,1,12);break;
        case 'cone':shape=new T.ConeGeometry(.5,1,8);break;
        case 'orb':shape=new T.SphereGeometry(.5,12,8);break;
        case 'ring':shape=new T.TorusGeometry(.45,.05,6,36);break;
        case 'leaf':shape=new T.OctahedronGeometry(.5);break;
        default:shape=new T.BoxGeometry();
      }
      if(color==='tiles'){
        const {uv,normal}=shape.attributes;
        for(let i=0;i<uv.count;i++){
          const a=kind==='hood'?2*(w+d):Math.abs(normal.getX(i))>.5?d:w;
          const b=Math.abs(normal.getY(i))>.5?d:h;
          uv.setXY(i,uv.getX(i)*a/4.5,uv.getY(i)*b/4.5);
        }
      }
      shape.name=kind;
      this.shapes.set(key,shape);
    }
    const cut=kind==='box';
    const painted=!!shape.attributes.color;
    const matKey=(cut?'sheet':painted?kind==='fold'?'fold':'painted':kind==='leaf'?'facet':kind==='roll'?'roll':'plain')+color;
    let mat=this.materials.get(matKey);
    if(!mat){
      if(kind==='mural'){
        const map=azulejo(Number(color.slice(-1)));
        this.murals.push(map);
        mat=this.stock.finish(new T.MeshLambertMaterial({map}),false);
      }else mat=color.startsWith('!')?new T.MeshBasicMaterial({color:color.slice(1)}):
        color==='tiles'?this.stock.finish(new T.MeshLambertMaterial({map:this.tiles}),false):
        color==='profile'?this.stock.finish(new T.MeshLambertMaterial({vertexColors:true}),false,'profile'):
        color==='soot'?new T.MeshLambertMaterial({map:this.grain,color:'#413a34',side:T.BackSide}):
        color==='shade'?new T.MeshBasicMaterial({color:0x43281c,opacity:.16,transparent:true,depthWrite:false}):
        this.stock.finish(new T.MeshLambertMaterial({color,vertexColors:painted,flatShading:kind==='leaf'||kind==='fold',side:kind==='fold'?T.DoubleSide:T.FrontSide}),cut,kind==='roll'?'roll':'');
      this.materials.set(matKey,mat);
    }
    const mesh=new T.Mesh(shape,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  }
  box(parent:T.Object3D,color:string,x:number,y:number,z:number,w:number,h:number,d:number){
    return this.mesh(parent,'box',color,x,y,z,w,h,d);
  }
  beam(parent:T.Object3D,color:string,a:number[],b:number[],width:number){
    const v=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
    const beam=this.box(parent,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,v.length()+.025,width);
    beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    return beam;
  }
  // Bake static paper pieces into shared instance batches, keeping moving joints separate.
  batch(root:T.Group,reveal?:RoomReveal){
    root.updateMatrixWorld(true);
    const batches=new Map<string,T.Mesh[]>();
    root.traverseVisible(o=>{
      if(!(o instanceof T.Mesh))return;
      const key=o.geometry.uuid+o.material.uuid;
      const list=batches.get(key)??[];
      list.push(o);batches.set(key,list);
    });
    const inv=root.matrixWorld.clone().invert();
    root.clear();
    for(const list of batches.values()){
      const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
      list.forEach((m,i)=>{
        batch.setMatrixAt(i,m.matrixWorld.premultiply(inv));
        reveal?.bind(m,batch,i);
      });
      root.add(batch);
    }
  }
  dispose(){
    this.shapes.forEach(g=>g.dispose());
    this.materials.forEach(m=>m.dispose());
    this.grain.dispose();this.tiles.dispose();
    this.murals.forEach(map=>map.dispose());
  }
}

export function figure(p:Paper,parent:T.Group,role:string){
  const root=group(parent),body=group(root,0,.8),head=group(body,0,.82);
  const royal=['king','queen'].includes(role);
  const robe=royal?(role==='king'?clay:blue):role==='mason'?umber:role==='scribe'?green:ivory;
  const skin='#f4bb87',hair=role==='abbot'?'#ddd1b4':'#693c29';
  const arms:T.Group[]=[],feet:T.Group[]=[];
  p.mesh(root,'round','shade',0,.012,0,1.08,.01,.77);
  p.mesh(body,'flare',robe,0,.05,0,.89,1.34,.66);
  p.mesh(body,'round',royal?gold:wood,0,.04,0,.75,.083,.56);
  p.box(body,royal?gold:role==='cook'?ivory:'#564536',0,.04,.32,.29,1.19,.06);
  p.mesh(head,'orb',skin,0,0,0,.74,.72,.69);
  p.mesh(head,'orb',hair,0,.16,-.08,.79,.55,.72);
  if(role!=='novice'&&role!=='queen')p.mesh(head,'orb',hair,0,-.18,.15,.69,.45,.48);
  p.mesh(head,'orb',skin,0,-.025,.34,.16,.15,.14);
  for(const s of [-1,1]){
    p.mesh(head,'orb','#382722',s*.14,.045,.32,.055,.08,.04);
    p.box(head,hair,s*.15,.123,.325,.125,.032,.03).rotation.z=s*.1;
    const arm=group(body,s*.35,.49);
    p.mesh(arm,'flare',robe,0,-.255,0,.31,.57,.34);
    p.mesh(arm,'orb',skin,0,-.57,.02,.22,.21,.23);
    arms.push(arm);
    const foot=group(root,s*.19,.35);
    p.box(foot,wood,0,-.25,.04,.23,.17,.39);
    feet.push(foot);
  }
  if(royal||role==='abbot'){
    p.mesh(head,'round',gold,0,.34,0,.73,.19,.72);
    for(let i=0;i<7;i++)p.mesh(head,'cone',gold,.29*Math.cos(i*.9),.51,.29*Math.sin(i*.9),.26,.35,.24);
  }else if(role==='cook'||role==='mason'){
    p.mesh(head,'flare',robe,0,.41,0,.82,.39,.78);
    p.mesh(head,'round',robe,0,.25,0,.9,.09,.91);
  }
  if(role==='mason'||role==='sculptor'||role==='scribe'||role==='cook'){
    p.box(arms[0],wood,0,-.56,.16,.045,.045,.7);
    if(role==='cook')p.mesh(arms[0],'orb',umber,0,-.56,.51,.19,.08,.22);
    else if(role==='scribe')p.mesh(arms[0],'leaf',ivory,0,-.56,.44,.15,.06,.42);
    else p.box(arms[0],'#555963',0,-.56,.45,.33,.15,.15);
  }
  if(role==='reader'||role==='abbot'){
    for(const s of [-1,1])p.box(body,ivory,s*.13,.43,.57,.27,.04,.38).rotation.z=s*.32;
  }
  if(role==='carrier')p.mesh(body,'flare',clay,0,.27,.62,.56,.37,.56);
  return {root,pose(time:number,walking:boolean,sitting=false){
    const swing=walking?Math.sin(time*5):0;
    body.position.y=(sitting?.57:.8)+Math.abs(swing)*.06;
    head.rotation.y=.23*Math.sin(time*.85);
    head.rotation.x=(role==='scribe'||role==='reader'?.32:.07)+.1*Math.sin(time*2);
    feet.forEach((foot,i)=>{
      const sign=i?1:-1;
      foot.rotation.x=sign*swing*.68;
      const arm=arms[i];
      arm.rotation.x=walking?-sign*swing*.55-.28:-1.1+.15*Math.sin(time*2+sign);
      if(role==='mason'||role==='sculptor')arm.rotation.x-=i?0:.68*(1+Math.sin(time*4));
      if(role==='cook'||role==='scribe')arm.rotation.y=.42*Math.sin(time*3);
      if(royal&&i)arm.rotation.x=-2.3+.28*Math.sin(time*3);
      arm.rotation.z=-sign*.19;
    });
  }};
}
