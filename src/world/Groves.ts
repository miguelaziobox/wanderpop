import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function template(){
  const parts:THREE.BufferGeometry[]=[];
  function part(g:THREE.BufferGeometry,hex:string){
    const c=new THREE.Color(hex);
    const color=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<color.length;i+=3)c.toArray(color,i);
    g.setAttribute('color',new THREE.BufferAttribute(color,3));
    parts.push(g);
  }
  for(const angle of [0,Math.PI/2]){
    const crown=new THREE.Shape();
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      const r=1+.09*Math.sin(7*a+angle)+.065*Math.cos(4*a);
      const x=Math.cos(a)*r*.39,y=.665+Math.sin(a)*r*.34;
      if(i)crown.lineTo(x,y);else crown.moveTo(x,y);
    }
    const card=new THREE.ShapeGeometry(crown);
    card.rotateX(Math.PI/2).rotateZ(angle);
    part(card,angle?'#91a45e':'#acb965');
    for(const side of [-1,1]){
      const trunk=new THREE.PlaneGeometry(.046,.76);
      trunk.rotateX(Math.PI/2).translate(0,.01*side,.36).rotateZ(angle);
      part(trunk,'#875939');
      for(const sign of [-1,1]){
        const limb=new THREE.PlaneGeometry(.025,.31);
        limb.rotateX(Math.PI/2).rotateY(sign*.79).translate(sign*.105,side*.012,.63+sign*.068).rotateZ(angle);
        part(limb,'#875939');
      }
    }
  }
  const geo=mergeGeometries(parts,false)!;
  parts.forEach(g=>g.dispose());
  return geo;
}

/** One shared crossed-card template, culled in spatial groups. */
export class Groves {
  private branch?:{mesh:THREE.InstancedMesh;index:number;base:THREE.Matrix4};
  private tilt=new THREE.Matrix4();
  shake(x=-178,y=2){
    this.sway(0);
    const base=new THREE.Matrix4();
    for(const obj of this.root.children){
      const mesh=obj as THREE.InstancedMesh;
      for(let index=0;index<mesh.count;index++){
        mesh.getMatrixAt(index,base);
        if(Math.hypot(base.elements[12]-x,base.elements[13]-y)<.4){
          this.branch={mesh,index,base};return;
        }
      }
    }
  }
  sway(angle:number){
    if(!this.branch)return;
    const {mesh,index,base}=this.branch;
    this.tilt.makeRotationY(angle).multiply(base).copyPosition(base);
    mesh.setMatrixAt(index,this.tilt);
    mesh.instanceMatrix.needsUpdate=true;
    if(!angle)this.branch=undefined;
  }
  root=new THREE.Group();
  private geo=template();
  private paper=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  constructor(points:number[][],sample:(x:number,y:number)=>number,size=300){
    const groups=new Map<string,number[][]>();
    for(const pt of points){
      const k=Math.floor(pt[0]/size)+','+Math.floor(pt[1]/size);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k)!.push(pt);
    }
    const o=new THREE.Object3D();
    for(const group of groups.values()){
      const mesh=new THREE.InstancedMesh(this.geo,this.paper,group.length);
      group.forEach(([x,y,h],i)=>{
        const n=Math.abs(Math.sin(x*12.3+y*3.79));
        const w=Math.min(10,h*(.45+n*.48));
        o.scale.set(w,w,Math.min(h,18));
        o.rotation.z=x+y;
        o.position.set(x,y,sample(x,y)-.12);
        o.updateMatrix();
        mesh.setMatrixAt(i,o.matrix);
        mesh.setColorAt(i,new THREE.Color().setRGB(.63+.52*n,.71+.25*n,.53+.26*n));
      });
      mesh.castShadow=mesh.receiveShadow=true;
      this.root.add(mesh);
    }
  }
  cull(view:THREE.Frustum){
    for(const obj of this.root.children){
      const mesh=obj as THREE.InstancedMesh;
      if(!mesh.boundingBox)mesh.computeBoundingBox();
      mesh.visible=mesh===this.branch?.mesh||view.intersectsBox(mesh.boundingBox!);
    }
  }
  dispose(){
    this.root.children.forEach(o=>(o as THREE.InstancedMesh).dispose());
    this.geo.dispose();
    this.paper.dispose();
  }
}
