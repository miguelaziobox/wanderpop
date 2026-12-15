import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Layered cut-paper tunnel just behind the west front. One unlit batch so
// the gold remains luminous while the square fades into the evening.
export function makeStoryNave(founding=false){
  const parts:T.BufferGeometry[]=[];
  function layer(outline:T.Shape,depth:number,ink:string){
    const g=new T.ShapeGeometry(outline);
    const color=new T.Color(ink),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.rotateX(Math.PI/2).translate(0,depth,0);
    parts.push(g);
  }
  function arch(r:number){
    const path=new T.Shape();
    path.moveTo(-r,0);path.lineTo(-r,9);
    path.quadraticCurveTo(-r,9+r*.63,0,9+r);
    path.quadraticCurveTo(r,9+r*.63,r,9);
    path.lineTo(r,0);path.closePath();
    return path;
  }
  for(const [i,tone] of ['#21453e','#41675d','#26454c','#11343a'].entries()){
    const width=10.6-i*1.6;
    const frame=new T.Shape();
    frame.moveTo(-13.65,-.4);frame.lineTo(13.65,-.4);frame.lineTo(13.65,22);frame.lineTo(-13.65,22);frame.closePath();
    frame.holes.push(arch(width));layer(frame,i*1.3,tone);
    const trim=arch(width+.19);trim.holes.push(arch(width-.04));layer(trim,i*1.3-.04,'#ffd181');
  }
  layer(arch(9),5.5,'#162a38');
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,flower=new T.Shape();
    flower.absellipse(3*Math.cos(a),8.5+3*Math.sin(a),1.1,.37,0,Math.PI*2,false,a);
    layer(flower,5,'#ffcb71');
  }
  if(founding){
    const crown=new T.Shape();
    crown.moveTo(-1.45,7.3);
    crown.lineTo(-1.9,9.3);crown.lineTo(-.8,8.5);crown.lineTo(0,10.2);
    crown.lineTo(.8,8.5);crown.lineTo(1.9,9.3);crown.lineTo(1.45,7.3);
    crown.closePath();layer(crown,4.8,'#ffb839');
  }else{
    const heart=new T.Shape();
    heart.moveTo(0,6.6);
    heart.bezierCurveTo(-4.2,10,-.9,11.3,0,9.5);
    heart.bezierCurveTo(.9,11.3,4.2,10,0,6.6);
    layer(heart,4.8,'#f16949');
  }
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  parts.forEach(g=>g.dispose());
  mesh.position.set(-118.1,-42,1.3);mesh.rotation.z=Math.atan2(-.996311,-.085818);
  return mesh;
}
