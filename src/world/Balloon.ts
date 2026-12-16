import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {explorerGeometry} from '@/character/Explorer';
import {square,type BalloonFlight} from './BalloonFlight';

// Local Z is up, the front crest faces -Y. Texture coordinates refer to
// the two supplied illustrations, in pixels on their 546 x 768 copies.
type Row=[z:number,radius:number,textureY:number,textureHalfWidth:number];
const envelope:Row[]=[
  [5.05,1.08,430,77],[5.35,1.42,415,91],[5.9,1.96,389,114],
  [6.6,2.68,355,148],[7.35,3.38,317,178],[8.05,3.9,278,203],
  [8.8,4.23,238,215],[9.55,4.31,202,214],[10.27,4.21,165,204],
  [10.98,3.96,133,190],[11.62,3.58,103,166],[12.15,3.07,79,141],
  [12.6,2.42,60,117],[12.94,1.68,46,87],[13.12,1.06,38,61]
];
const wicker:Row[]=[[.06,1.06,735,73],[.34,1.13,716,79],[1.68,1.3,626,85]];

function shell(rows:Row[],panels:number,basket=false){
  const pos:number[]=[],uv:number[]=[],indices:number[]=[];
  const slices=basket?12:48;
  for(let panel=0;panel<panels;panel++){
    const start=pos.length/3;
    rows.forEach(([z,r,y,width],j)=>{
      for(let i=0;i<=slices;i++){
        const s=i/slices,t=s*2-1;
        const a=(panel+s-.5)*Math.PI*2/panels;
        // A rounded square basket and twelve gently inflated fabric gores.
        const radius=basket?r/Math.pow(Math.cos(a)**6+Math.sin(a)**6,1/6):
          r*(1+.022*Math.sin(4*Math.PI*s)**2);
        pos.push(radius*Math.sin(a),-radius*Math.cos(a),z);
        uv.push(((basket?266:272)+width*Math.sin(t*Math.PI/3)/Math.sin(Math.PI/3))/546,1-y/768);
        if(i&&j){
          const k=start+j*(slices+1)+i;
          indices.push(k-slices-2,k-slices-1,k,k-slices-2,k,k-1);
        }
      }
    });
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

// Batch the wooden trim, suspension lines, ballast and cap in one draw.
function rigging(){
  const parts:T.BufferGeometry[]=[];
  function add(g:T.BufferGeometry,hex:string){
    const c=new T.Color(hex),colors=new Float32Array(g.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(g);
  }
  function rope(points:T.Vector3[],r:number,col:string,closed=false){
    const curve=new T.CatmullRomCurve3(points,closed);
    add(new T.TubeGeometry(curve,points.length*2,r,6,closed),col);
  }
  function band(z:number,r:number,thickness:number,col:string){
    add(new T.TorusGeometry(r,thickness,8,48).translate(0,0,z),col);
  }
  const gold='#edaa50',wood='#92421a',twine='#ffcd7b';
  const point=(angle:number,r:number,z:number)=>new T.Vector3(Math.sin(angle)*r,-Math.cos(angle)*r,z);
  for(const [z,r] of [[.1,1.07],[1.65,1.31]]){
    const rim=Array.from({length:48},(_,i)=>{
      const a=i*Math.PI/24;
      return point(a,r/Math.pow(Math.cos(a)**6+Math.sin(a)**6,1/6),z);
    });
    rope(rim,.105,wood,true);
    rope(rim.map(p=>p.clone().add(new T.Vector3(0,0,.085))),.065,gold,true);
  }
  add(new T.BoxGeometry(2.04,2.04,.12).translate(0,0,.1),wood);
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI/2;
    const corner=point(a,1.59,1.68);
    for(const side of [-1,1]){
      const angle=a+side*.41;
      rope([corner,point(a+side*.17,1.65,3.8),point(angle,2.22,6.17)],.052,twine);
    }
    const p=point(a,1.71,1.02);
    add(new T.SphereGeometry(.31,10,8).scale(1,1,1.35).translate(p.x,p.y,p.z),'#f5bc70');
    add(new T.TorusGeometry(.15,.048,6,12).translate(p.x,p.y,1.36),wood);
    add(new T.SphereGeometry(.13,10,8).translate(corner.x,corner.y,1.81),gold);
  }
  band(5.08,1.1,.105,wood);band(5.18,1.2,.06,gold);
  add(new T.CylinderGeometry(1.09,1,.12,32).rotateX(Math.PI/2).translate(0,0,5.1),'#70321b');
  band(13.13,1.08,.085,wood);band(13.21,1,.06,twine);
  add(new T.SphereGeometry(1.06,32,10).scale(1,1,.26).translate(0,0,13.13),gold);
  const merged=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  return merged;
}

export class Balloon{
  readonly mesh=new T.Group();
  private passenger:T.Mesh;
  private fabrics:T.MeshLambertMaterial[]=[];
  private trim=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
  constructor(traveler:T.Material,repaint:()=>void){
    const loader=new T.TextureLoader();
    const fabric=(suffix:string)=>{
      const map=loader.load('/city-data/alcobaca/balloon'+suffix+'.webp',repaint);
      map.colorSpace=T.SRGBColorSpace;
      const mat=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,
        emissiveIntensity:.24,side:T.DoubleSide});
      this.fabrics.push(mat);
      return mat;
    };
    this.passenger=new T.Mesh(explorerGeometry(true),traveler);
    this.passenger.scale.setScalar(1.78);
    this.passenger.rotation.z=Math.PI+.2;
    this.passenger.position.set(0,-.55,.16);
    this.mesh.add(new T.Mesh(shell(envelope,3),fabric('')),
      new T.Mesh(shell(wicker,4,true),fabric('_char')),
      new T.Mesh(rigging(),this.trim),this.passenger);
    for(const piece of this.mesh.children)piece.castShadow=true;
    this.mesh.visible=false;
  }
  update(ground:number,flight?:BalloonFlight){
    const {x,y}=flight??square;
    this.mesh.position.set(x,y,flight?.z??ground);
    this.mesh.rotation.z=-(flight?.bearing??85)*Math.PI/180;
    this.passenger.visible=!!flight;
    this.mesh.visible=true;
  }
  hit(ray:T.Raycaster,limit:number){
    if(!this.mesh.visible)return false;
    const hit=ray.intersectObjects(this.mesh.children.filter(piece=>piece.visible),false)[0];
    return !!hit&&hit.distance<=limit;
  }
  dispose(){
    for(const piece of this.mesh.children)if(piece instanceof T.Mesh)piece.geometry.dispose();
    for(const mat of this.fabrics){mat.map?.dispose();mat.dispose()}
    this.trim.dispose();
  }
}
