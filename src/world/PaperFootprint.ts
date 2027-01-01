import {northElevation,northWing} from './AbbeyNorth';
import {bookLeaves} from './BookLeaves';
import {abbeyGallery,cloisterIds} from './AbbeyGallery';
import {streetWall,abbeyWing,type Frontage} from './Frontage';
import {abbeySteps,Cards as Assembly} from './CardModel';
import {westStair} from './AbbeyEntrance';
import { foldedRoof, parapet, type Design } from './Architecture';
import * as THREE from 'three';
import sash from './sash.json';
import abbey from './abbey.json';
import {baseTravel,lid,piece,ply,type Travel} from './Plywood';

export type Point = [number, number, number];
// Outward unit normal and a point on the scored bottom edge, in chunk space.
export type Crease=[number,number,number,number];
export type Face = (points: Point[], color: string, travel?:Travel, crease?:Crease) => void;
export type Rings = [number, number][][];
export type RoofPlanes = [Point[],number[][]];
type Cards = (number | number[])[][];

/** Open-sided shelter. Keep the actual roof polygon, including concave edges. */
export function canopy(rings:Rings,top:number,ground:(x:number,y:number)=>number,face:Face,fuel:boolean){
  const fascia=fuel?'#55473c':'#d6b381';
  const base=top-(fuel?.67:.31);
  paperFootprint(rings,base,top,fascia,'#ead2ad',(pts,color)=>{
    face(pts,color);
    if(pts.every(p=>p[2]===top)){
      face(pts.map(([x,y]):Point=>[x,y,base]).reverse(),'#fff4db');
    }
  });
  const posts=new Assembly(face);
  const corners=rings[0];
  const column=(x:number,y:number,angle:number)=>{
    const g=ground(x,y)-.12;
    const m=posts.at(x,y,g,angle);
    const r=fuel?.54:.17;
    m.box(0,0,0,r,r,base-g,'#d9b786');
    if(fuel){
      m.box(0,0,0,3.8,1.15,.22,'#fff4db');
      for(const side of [-1,1]){
        m.box(side,0,.22,.85,.66,1.68,'#fff4db');
        m.box(side,0,1.22,.91,.7,.52,'#48606a');
        m.box(side,0,1.83,.91,.7,.13,'#c46244');
      }
    }
  };
  if(fuel&&corners.length===4){
    const [[a,b],[c,d],[e,f],[g,h]]=corners;
    const length=Math.hypot(c-a,d-b);
    for(const t of length>12?[.25,.75]:[.5]){
      column(((a+g)*(1-t)+(c+e)*t)/2,((b+h)*(1-t)+(d+f)*t)/2,Math.atan2(d-b,c-a));
    }
  }else{
    corners.forEach(([x,y],i)=>{
      const [u,v]=corners[(i+1)%corners.length];
      const n=Math.ceil(Math.hypot(u-x,v-y)/7);
      for(let j=0;j<n;j++)column(x+(u-x)*j/n,y+(v-y)*j/n,Math.atan2(v-y,u-x));
    });
  }
}

/** Open CCW outline, clockwise cut-outs. All distances in local metres. */
export function paperFootprint(rings: Rings, bottom: number, top: number, wall: string, roof: string,
  emit: Face, detail = -1, monastery = false, planes?:RoofPlanes, ax=0, ay=0, heritage=false, sample?:(x:number,y:number)=>number, design?:Design,plan?:Frontage,id="",tight=false) {
  const paths = rings.map(r => r.map(([x,y]) => new THREE.Vector2(x,y)));
  const face=detail>0?lid(emit,roof):emit;
  if(design && ['gable','cross','shed'].includes(design.form)) {
    foldedRoof(paths,top,top-bottom,design,wall,roof,face);
  } else if(planes && design?.form!=='flat') {
    const [nodes,faces]=planes;
    const rise=Math.max(...nodes.map(n=>n[2]));
    const slope=rise>0 ? Math.min(design?.slope??.49,(top-bottom)*.24/rise,4.4/rise) : 0;
    for(const f of faces) {
      const corners=f.map(i=>new THREE.Vector2(nodes[i][0],nodes[i][1]));
      for(const tri of THREE.ShapeUtils.triangulateShape(corners,[])) {
        face(tri.map(i=>{
          const [x,y,z]=nodes[f[i]];
          return [x-ax,y-ay,top+z*slope];
        }),roof);
      }
    }
  } else {
    const triangles = THREE.ShapeUtils.triangulateShape(paths[0], paths.slice(1));
    const flat = paths.flat();
    for (const tri of triangles) face(tri.map(i => [flat[i].x,flat[i].y,top]),design?.form==='flat'?'#c3a681':roof);
    if(design?.form==='flat')parapet(rings,top,face);
  }
  const height = top-bottom;
  const floors = Math.min(7,Math.max(1,Math.round(height/(heritage ? 5.2 : 3.65))));
  const style=design?.style??0;
  const trim=design?.trim??'#607d70';
  // west_front.py uses limestone, moulding, recess, timber and shaded stone.
  const colors = monastery ? ['#d5c8b3','#faf3df','#283037','#543528','#a28f78']
    : ['#ead5ad','#fff1d3','#496271','#ba8d5c',trim];
  if(detail>0&&!heritage){
    if(plan?.lights && design?.form==='gable'){
      const a=paths[0][plan.front],b=paths[0][(plan.front+1)%paths[0].length];
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      const n=new THREE.Vector2(-Math.sin(angle),Math.cos(angle));
      const offset=paths[0].map(p=>p.clone().sub(a).dot(n));
      const depth=(Math.max(...offset)-Math.min(...offset))/2;
      const ridge=top+Math.min(depth*design.slope,4.2,height*.33);
      const skylights=new Assembly(piece(emit,[0,0,7.3,.35])).at(a.x,a.y,ridge,angle);
      for(let j=0;j<plan.lights;j++){
        const x=(j+.5)*a.distanceTo(b)/plan.lights;
        skylights.box(x,depth,-1.45,6.1,4.45,1.66,'#c69b6b');
        skylights.box(x,depth,.21,5.75,4.12,.1,'#496271');
        for(let k=-2;k<=2;k++)skylights.box(x+k*.93,depth,.31,.095,4.18,.08,'#f1deb2');
      }
    }
    // Inside floor trays share the same courtyard cutouts as the roof.
    const flat=paths.flat();
    const triangles=THREE.ShapeUtils.triangulateShape(paths[0],paths.slice(1));
    const count=Math.min(8,plan?.floors??floors);
    for(let k=1;k<count;k++){
      const z=bottom+height*k/count;
      const tray=piece(emit,[0,0,1.3+3*k/count,.04+.1*k/count]);
      for(const tri of triangles)ply(tray,tri.map(i=>[flat[i].x,flat[i].y,z]),'#e4b780',[0,0,-.14]);
    }
  }
  for (const ring of paths) ring.forEach((a,i) => {
    const b = ring[(i+1)%ring.length];
    const len = a.distanceTo(b);
    if (len < .01) return;
    const c = (b.x-a.x)/len, s = (b.y-a.y)/len;
    const line:Crease=[s,-c,a.x,a.y];
    const front=monastery&&detail>0&&ring===paths[0]&&i<2?bookLeaves(emit,ax,ay):emit;
    const wallSheet:Face=(p,color,t)=>front(p,color,t,line);
    const face=detail>0?piece(wallSheet,[s*1.65,-c*1.65,1.1,.07+(i%4)*.018]):emit;
    const point = (x:number,y:number,z:number):Point =>{
      // Shallow projecting balconies in the narrowest streets. Keep the
      // window reveals full size and compress only the outer projection.
      if(tight && y<-.22)y=-.22-.30*Math.tanh((-y-.22)/.55);
      return [a.x+c*x-s*y,a.y+s*x+c*y,z];
    };
    const floorAt=(x:number)=>Math.max(bottom, (sample?.(ax+a.x+c*x,ay+a.y+s*x)??bottom)-.12);
    const strip = (lo:number,hi:number,y:number,color:string) =>
      face([point(0,y,lo),point(len,y,lo),point(len,y,hi),point(0,y,hi)],color);
    if(detail>0)ply(face,[point(0,0,bottom),point(len,0,bottom),point(len,0,top),point(0,0,top)],wall,[-s*.16,c*.16,0]);
    else strip(bottom,top,0,wall);
    if (detail < 0 || height < 1) return;
    strip(top-.31,top,-.022,'#bc8b5a');
    strip(bottom,bottom+.43,-.014,'#c7aa83');
    const cards = (model: Cards,x:number,z:number,scale:number,draw=face) => {
      for (const [k,...pts] of model) {
        draw((pts as number[][]).map(([u,v,w])=>point(x+u*scale,v*scale,z+w*scale)),colors[k as number]);
      }
    };
    // Two consecutive surveyed segments form the west front.
    if (monastery && ring === paths[0] && i<2) {
      if(!i){
        const mid=a.distanceTo(paths[0][2])/2,ground=floorAt(len);
        const stairs=westStair(sample??(()=>ground));
        cards(abbey,mid,stairs.landing,1,piece(front,[s*3,-c*3,3.8,.22]));
        abbeySteps(new Assembly(piece(emit,baseTravel)).at(...point(mid,0,0),Math.atan2(s,c)),stairs);
      }
      return;
    }
    if(ring===paths[0]&&(monastery||cloisterIds.has(id))){
      abbeyGallery(id,i,len,top,floorAt,point,face);
      return;
    }
    if(ring===paths[0]&&((id==='osm_relation_15257346'&&i===1)||(id==='osm_way_1120306743'&&i===0))){
      abbeyWing(id==='osm_relation_15257346',len,top,floorAt,point,face,(u,v)=>{
        const [x,y]=point(u,v,0);
        return sample?.(ax+x,ay+y)??floorAt(u);
      });
      return;
    }
    const north=northWing(id);
    if(north&&ring===paths[0]){
      // The dormitory face is split into three nearly collinear surveyed edges.
      const split=id==='osm_way_1120306744';
      if(i===north.edge){
        const end=split?ring[0]:b,width=a.distanceTo(end);
        const dx=(end.x-a.x)/width,dy=(end.y-a.y)/width;
        const project=(u:number,v:number,z:number):Point=>[a.x+dx*u-dy*v,a.y+dy*u+dx*v,z];
        northElevation(id,width,top,u=>Math.max(bottom,(sample?.(ax+a.x+dx*u,ay+a.y+dy*u)??bottom)-.12),project,face);
        return;
      }
      if(split&&i>north.edge)return;
      if((id==='osm_way_1120540578'||id==='osm_way_1120540579')&&i!==1)return;
    }
    if(detail>0 && plan && !heritage && style!==6){
      if(ring===paths[0])streetWall(id,plan,i,len,top,floorAt,point,face,trim,style);
      return;
    }
    if(heritage) {
      strip(top-.63,top-.31,-.07,'#fff0cf');
      for(let f=1;f<floors;f++) {
        const y=bottom+height*f/floors;
        strip(y-.12,y+.12,-.06,'#c29b6b');
      }
    }
    const bays = Math.floor(len/(heritage ? 4.8 : style===5?5.8:style===6?2.45:style===4?4.1:style>=7?2.75+(style-7)*.4:style===1?2.95:3.52));
    const panel=(x:number,y:number,z:number,w:number,h:number,color:string)=>
      face([point(x-w/2,y,z-h/2),point(x+w/2,y,z-h/2),point(x+w/2,y,z+h/2),point(x-w/2,y,z+h/2)],color);
    if(detail && len>2){
      strip(top-.55,top-.36,-.03,'#ffedcd');
      for(const x of [.17,len-.17])panel(x,-.05,bottom+height/2,.32,height,'#edcfa1');
      if(style>=7){
        strip(top-.78,top-.61,-.09,trim);
        strip(bottom+.27,bottom+.57,-.055,trim);
      }
      if(style===6||style===4||style===8) for(let k=1;k<floors;k++) {
        const level=bottom+k*height/floors;
        strip(level-.18,level+.13,-.04,style===6?'#a5825d':'#fff0cf');
      }
    }
    if (!bays || height < 2.6) return;
    for (let j=0;j<bays;j++) for(let f=0;f<floors;f++) {
      const x = (j+.5)*len/bays;
      const sill=floorAt(x);
      const bayHeight=(top-sill)/floors;
      if(bayHeight<1.6) continue;
      const z=sill+(f+.53)*bayHeight;
      const span=len/bays;
      if(detail && !heritage && f===0 && (style===3 || style===5 || style===6 || style>=7) && len>4){
        const w=span*.87, h=Math.min(bayHeight*.83,3.8);
        panel(x,-.105,sill+h*.5,w,h,style===5?'#877560':'#48606a');
        for(const t of [-.47,0,.47])panel(x+w*t,-.13,sill+h*.5,.1,h,'#edcc9f');
        panel(x,-.16,sill+h*.75,w,.12,'#e2c39b');
      } else if (heritage && f===0 && len>8) {
        const width=Math.min(1.65,len/bays*.35);
        const spring=sill+bayHeight*.59;
        const opening:Point[]=[point(x-width,-.1,bottom),point(x+width,-.1,bottom)];
        for(let k=0;k<=10;k++) {
          const a=k*Math.PI/10;
          opening.push(point(x+width*Math.cos(a),-.1,spring+width*Math.sin(a)));
        }
        face(opening,'#655045');
        for(const side of [-1,1]) {
          const u=x+side*(width+.17);
          face([point(u-.15,-.14,bottom),point(u+.15,-.14,bottom),point(u+.15,-.14,spring),point(u-.15,-.14,spring)],'#ffeacc');
        }
      } else if (f===0 && j===Math.floor(bays/2) && len>5) {
        const h=sill+Math.min(3.2,bayHeight*.84);
        face([point(x-.9,-.08,bottom),point(x+.9,-.08,bottom),point(x+.9,-.08,h),point(x-.9,-.08,h)],'#805536');
        face([point(x-1,-.09,h),point(x+1,-.09,h),point(x+1,-.09,h+.22),point(x-1,-.09,h+.22)],'#fff0d4');
      } else if(detail && style>=7){
        const balcony=style===8||f===1;
        const w=style===7?1.13:1.26,h=Math.min(balcony?2.42:1.91,bayHeight*.71);
        const y=z-h*.5;
        panel(x,-.085,z,w+.32,h+.31,'#ffedcc');
        panel(x,-.13,z,w,h,'#54717a');
        panel(x,-.15,z,.073,h,'#f3d9ac');
        for(const v of [-.16,.19])panel(x,-.16,z+v*h,w,.056,'#f3d9ac');
        panel(x,-.2,y-.12,w+.54,.135,'#f2d2a0');
        panel(x,-.19,z+h*.5+.17,w+.54,.16,'#fff0c7');
        if(style!==8)for(const d of [-1,1]){
          const u=x+d*(w*.5+.35);
          panel(u,-.125,z,.43,h,trim);
          for(let k=1;k<7;k++)panel(u,-.14,y+k*h/7,.36,.038,'#a69364');
        }
        if(balcony){
          const d=style===8?span*.5:w*.5+.26;
          face([point(x-d,-.69,y),point(x+d,-.69,y),point(x+d,0,y),point(x-d,0,y)],'#e4c194');
          panel(x,-.69,y-.09,2*d,.18,'#c39663');
          panel(x,-.69,y+.81,2*d,.105,trim);
          for(let k=0;k<=8;k++)panel(x-d+k*d/4,-.69,y+.4,.066,.8,trim);
          for(const sign of [-1,1]){
            const a=x+d*sign;
            face([point(a,0,y+.77),point(a,-.69,y+.77),point(a,-.69,y+.87),point(a,0,y+.87)],trim);
          }
        }
      } else if(detail && (style===4 || style===6 || style===2 && f>0)){
        const w=style===6?1.44:style===4?span*.69:1.55,h=Math.min(2.22,bayHeight*.73);
        panel(x,-.07,z,w+.28,h+.28,'#ffe9c5');
        panel(x,-.1,z,w,h,'#48606a');
        panel(x,-.13,z,.09,h,'#edcca2');
        panel(x,-.14,z+h*.26,w,.085,'#edcca2');
        if(f>0 && style!==6){
          const l=x-(style===4?span:2.04)*.5,r=x+(x-l),base=z-h/2-.06;
          face([point(l,-.84,base),point(r,-.84,base),point(r,0,base),point(l,0,base)],'#ebc798');
          panel(x,-.84,base-.09,r-l,.18,'#c89a64');
          panel(x,-.84,base+.82,r-l,.105,trim);
          for(let k=0;k<9;k++)panel(l+(r-l)*k/9,-.84,base+.4,.063,.8,trim);
        }
      } else if (detail || heritage) cards(sash,x,z,Math.min(heritage ? 1.36 : 1,bayHeight/3));
      else face([point(x-.6,-.05,z-.85),point(x+.6,-.05,z-.85),point(x+.6,-.05,z+.85),point(x-.6,-.05,z+.85)],'#718a8d');
    }
  });
}

export function ghostPaper(){
  return new THREE.MeshLambertMaterial({
    vertexColors:true,transparent:true,opacity:.56,depthWrite:false,side:THREE.FrontSide,
    emissive:0x443620,emissiveIntensity:.42,
  });
}

/** A single indexed mesh. Preserve transparent face order as coverage changes. */
export class CityOverview {
  private ranges = new Map<string,{start:number;end:number;box:THREE.Box3;covered:boolean;visible:boolean}>();
  private index: THREE.BufferAttribute;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
  constructor(data:Record<string,[number,number,Rings][]>, sample:(x:number,y:number)=>number) {
    const positions:number[]=[], colors:number[]=[];
    const color=new THREE.Color();
    const face:Face=(p,hex)=>{
      color.set(hex);
      for(let j=2;j<p.length;j++) for(const v of [p[0],p[j-1],p[j]]) {
        positions.push(...v);
        colors.push(color.r,color.g,color.b);
      }
    };
    for(const [key,items] of Object.entries(data)) {
      const start=positions.length/3;
      for(const [height,min,rings] of items) {
        const z=rings[0].map(([x,y])=>sample(x,y));
        paperFootprint(rings,Math.min(...z)+min-.2,Math.max(...z)+height,'#f8ead2','#e1c59e',face);
      }
      const box=new THREE.Box3(),point=new THREE.Vector3();
      for(let j=start*3;j<positions.length;j+=3)box.expandByPoint(point.fromArray(positions,j));
      this.ranges.set(key,{start,end:positions.length/3,box,covered:false,visible:true});
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    this.index=new THREE.BufferAttribute(new Uint32Array(positions.length/3),1);
    geo.setIndex(this.index);
    this.mesh=new THREE.Mesh(geo,ghostPaper());
    this.mesh.raycast=()=>undefined;
  }
  update(loaded:ReadonlyMap<string,unknown>) {
    for(const [key,r] of this.ranges)r.covered=loaded.has(key);
    this.rebuild();
  }
  cull(view:THREE.Frustum){
    let dirty=false;
    for(const r of this.ranges.values()){
      if(r.covered)continue;
      const visible=view.intersectsBox(r.box);
      if(visible!==r.visible){r.visible=visible;dirty=true}
    }
    if(dirty)this.rebuild();
  }
  private rebuild(){
    let count=0;
    for(const r of this.ranges.values())if(!r.covered&&r.visible){
      for(let i=r.start;i<r.end;i++)this.index.array[count++]=i;
    }
    this.index.clearUpdateRanges();
    if(count)this.index.addUpdateRange(0,count);
    this.index.needsUpdate=true;
    this.mesh.geometry.setDrawRange(0,count);
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
