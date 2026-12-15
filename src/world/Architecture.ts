import * as THREE from 'three';
import type {Face,Point,Rings} from './PaperFootprint';
import {minAreaRect,hash01} from './houseFit';
import {buildAlcobaçaTownHallHero} from './TownHallModel';
import type {SharedMaterialLibrary} from '@/materials/MaterialPalette';

export type Form='flat'|'gable'|'cross'|'hip'|'shed';
export interface Profile {tile?:string;form?:Form;slope?:number;trim?:string;use?:string;axis?:number}
export interface Design {form:Form;slope:number;trim:string;style:number;axis?:number}
export function designFor(id:string,area:number,height:number,p:Profile={},heritage=false):Design{
  const seed=hash01(id+'shape');
  const works=['warehouse','industrial','garage','garages'].includes(p.use??'');
  // OSM apartments describes use. These attached houses face the cafés on the square.
  const square=/^osm_way_6033062(3[6-9]|4[0-9])$/.test(id);
  const modern=!square&&((p.use==='apartments'&&area>185&&height>10)||(height>15&&area>220&&seed<.69));
  const shop=['retail','commercial','hotel'].includes(p.use??'');
  const style=heritage?0:square?7+Math.floor(hash01(id+'front')*3):works?5:id==='osm_way_280914512'?6:modern?4:shop?3:1+Math.floor(hash01(id+'front')*2);
  const form=heritage?'hip':style===6?'flat':p.form??(square?seed<.52?'hip':'gable':works?'shed':modern&&seed<.55?'flat':
    area>500?seed<.26?'flat':'hip':seed<.12?'shed':seed<.25?'cross':seed<.57?'hip':'gable');
  return {form,style,axis:form==='shed'?p.axis:undefined,slope:heritage?.4:p.slope??(.27+.27*hash01(id+'pitch')),
    trim:p.trim??['#416252','#608396','#844732','#547268','#8b7745'][Math.floor(hash01(id+'paint')*5)]};
}

/** Clip both sides of the ridge before lifting. This retains concave plans and holes. */
export function foldedRoof(paths:THREE.Vector2[][],z:number,h:number,design:Design,wall:string,roof:string,face:Face){
  const rect=minAreaRect(paths[0]);
  if(!rect || Math.min(rect.w,rect.d)<1e-5)return;
  const across=(rect.w>=rect.d)!==(design.form==='cross');
  const angle=design.axis??(rect.angle+(across?Math.PI/2:0));
  const dist=(a:THREE.Vector2)=>(a.x-rect.cx)*Math.cos(angle)+(a.y-rect.cy)*Math.sin(angle);
  const half=Math.max(...paths[0].map(a=>Math.abs(dist(a))));
  const plane=design.form==='shed';
  const rise=Math.min(half*(plane?2:1)*design.slope,4.2,h*.33);
  const lift=(a:THREE.Vector2):Point=>[a.x,a.y,z+rise*(plane?.5+.5*dist(a)/half:1-Math.abs(dist(a))/half)];
  const flat=paths.flat();
  function clip(poly:THREE.Vector2[],side:number){
    const out:THREE.Vector2[]=[];
    poly.forEach((v,i)=>{
      const w=poly[(i+1)%poly.length],d=dist(v)*side,e=dist(w)*side;
      if(d>=0)out.push(v);
      if(d*e<0)out.push(v.clone().lerp(w,d/(d-e)));
    });
    return out;
  }
  for(const tri of THREE.ShapeUtils.triangulateShape(paths[0],paths.slice(1))){
    const poly=tri.map(i=>flat[i]);
    if(plane)face(poly.map(lift),roof);
    else for(const side of [-1,1]){
      const cut=clip(poly,side);
      if(cut.length>=3)face(cut.map(lift),roof);
    }
  }
  // A capped, hollow-looking paper chimney near one ridge end. Check clearance
  // against the triangular roof before placing it on an irregular footprint.
  if(!plane && design.style>=7 && half>2){
    const u=new THREE.Vector2(Math.cos(angle),Math.sin(angle));
    const p=new THREE.Vector2(rect.cx,rect.cy).addScaledVector(u,.8);
    p.x-=u.y*1.25;p.y+=u.x*1.25;
    const contains=(ring:THREE.Vector2[],q:THREE.Vector2)=>{
      let inside=false;
      ring.forEach((v,i)=>{
        const w=ring[(i+1)%ring.length];
        if((v.y>q.y)!==(w.y>q.y)&&q.x<(w.x-v.x)*(q.y-v.y)/(w.y-v.y)+v.x)inside=!inside;
      });
      return inside;
    };
    const corners=(r:number)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([x,y])=>new THREE.Vector2(p.x+x*u.x-y*u.y,p.y+x*u.y+y*u.x));
    if(corners(.6).every(q=>contains(paths[0],q)&&!paths.slice(1).some(r=>contains(r,q)))){
      const cap=lift(p)[2]+1.5;
      for(const [w,lo,hi,color] of [[.33,z,cap,wall],[.43,cap,cap+.16,'#ffe9c3'],[.3,cap+.16,cap+.23,'#8a5132']] as const){
        const ring=corners(w);
        const lid:Point[]=ring.map(q=>[q.x,q.y,hi]);
        ring.forEach((q,i)=>{
          const j=(i+1)%4;
          face([[q.x,q.y,lo],[ring[j].x,ring[j].y,lo],lid[j],lid[i]],color);
        });
        face(lid,color);
      }
    }
  }
  function verge(a:THREE.Vector2,b:THREE.Vector2){
    const u=lift(a),v=lift(b);
    if(Math.max(u[2],v[2])>z+.001) {
      const p:Point[]=[[a.x,a.y,z],[b.x,b.y,z]];
      if(v[2]>z+.001)p.push(v);
      if(u[2]>z+.001)p.push(u);
      face(p,wall);
    }
    const n=b.clone().sub(a).normalize();
    const off=(p:Point,d:number):Point=>[p[0]+n.y*.18,p[1]-n.x*.18,p[2]+d];
    face([u,off(u,0),off(v,0),v],roof);
    face([off(u,-.19),off(v,-.19),off(v,0),off(u,0)],'#dfb787');
  }
  for(const ring of paths)ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length];
    if(!plane&&dist(a)*dist(b)<0){
      const m=a.clone().lerp(b,dist(a)/(dist(a)-dist(b)));
      verge(a,m);verge(m,b);
    }else verge(a,b);
  });
}

// Convert the photo-based Chalet assembly to the same chunk batch as its neighbours.
export function chalet(materials:SharedMaterialLibrary,x:number,y:number,z:number,face:Face){
  const parts:THREE.BufferGeometry[]=[];
  const hero=buildAlcobaçaTownHallHero(materials,g=>{parts.push(g);return g});
  hero.applyProgress(1,true);
  hero.group.position.set(x-1.1,y+.3,z);
  hero.group.scale.set(1.34,1.22,1.04);
  hero.group.rotation.z=.252;
  hero.group.updateMatrixWorld(true);
  hero.group.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const g=o.geometry as THREE.BufferGeometry;
    const p=g.getAttribute('position');
    const arr=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).toArray() as Point);
    const color='#'+o.material.color.getHexString();
    for(let i=0;i<(g.index?.count??p.count);i+=3)face([0,1,2].map(j=>arr[g.index?.getX(i+j)??i+j]),color);
  });
  parts.forEach(g=>g.dispose());
}

export function parapet(rings:Rings,z:number,face:Face){
  for(const ring of rings)ring.forEach(([x,y],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    const d=Math.hypot(u-x,v-y)||1;
    const dx=.28*(y-v)/d,dy=.28*(u-x)/d;
    face([[x,y,z],[u,v,z],[u,v,z+.58],[x,y,z+.58]],'#efd2a0');
    face([[u+dx,v+dy,z],[x+dx,y+dy,z],[x+dx,y+dy,z+.58],[u+dx,v+dy,z+.58]],'#ae885f');
    face([[x,y,z+.58],[u,v,z+.58],[u+dx,v+dy,z+.58],[x+dx,y+dy,z+.58]],'#fff0cc');
  });
}
