import * as T from 'three';
import {PALETTE_HEX as palette} from '@/materials/MaterialPalette';

const light=palette.ivory_light,body=palette.sandstone_warm,core=palette.cardboard_core;
type Layer=[number,number,string];

// Two planes meeting at a crease, with a tapered outline. Reuse for foliage
// and the small botanical ornaments carved into the capitals.
export function foldedLeaf(){
  const pos:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let i=0;i<7;i++){
    const t=i/6,r=Math.sin(t*Math.PI);
    for(let j=0;j<3;j++){
      pos.push((j-1)*r*.5,t-.5,t*t*.39+(j===1?.26:0)*r);
      const tone=j===0?.81:j===1?1:.92;
      colors.push(tone,tone,tone);
      if(i<6&&j<2){
        const n=i*3+j;
        indices.push(n,n+1,n+3,n+3,n+1,n+4);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

// Bevel a single silhouette, then reuse it as an instanced die-cut.
export function cutout(kind:string){
  const shape=new T.Shape();
  if(kind==='pew'){
    shape.moveTo(-.5,0);
    shape.lineTo(.5,0);shape.lineTo(.5,.12);
    shape.bezierCurveTo(.29,.17,.35,.32,.49,.39);
    shape.lineTo(.49,.95);shape.quadraticCurveTo(.36,1.08,.22,.95);
    shape.bezierCurveTo(.34,.62,.03,.56,-.39,.58);
    shape.quadraticCurveTo(-.59,.52,-.4,.43);
    shape.bezierCurveTo(-.16,.33,-.28,.19,-.5,.1);
  }else if(kind==='pane'){
    shape.moveTo(-.5,0);shape.lineTo(.5,0);shape.lineTo(.5,.66);
    shape.quadraticCurveTo(.49,.87,0,1);
    shape.quadraticCurveTo(-.49,.87,-.5,.66);
  }else{
    shape.moveTo(-.5,0);shape.lineTo(.5,0);
    shape.quadraticCurveTo(.5,.57,.27,.68);
    shape.quadraticCurveTo(0,.82,0,1);
    shape.quadraticCurveTo(0,.82,-.27,.68);
    shape.quadraticCurveTo(-.5,.57,-.5,0);
  }
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.8,bevelSegments:2,steps:1,bevelSize:.018,bevelThickness:.1,curveSegments:6});
  geo.translate(0,0,-.4);
  geo.clearGroups();
  const colors:number[]=[];
  for(let i=0;i<geo.attributes.position.count;i++){
    const z=Math.abs(geo.attributes.position.getZ(i));
    if(z<.42)colors.push(.86,.61,.41);
    else if(z<.49)colors.push(1.15,1.08,.94);
    else colors.push(1,1,1);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geo;
}

// Sweep the stepped cross-section of a cut strip over a complete ogive.
// Half arches share the apex and the side fillets run all the way to the spring.
export function archStrip(radius:number,rise:number,width:number,round:boolean,rib:boolean,compact=false){
  const lip:Layer[]=rib?[
    [-.59,0,light],[-.54,.18,light],[-.38,.26,body],[-.31,.24,core],
    [-.3,.38,light],[-.17,.43,light],[-.11,.38,core],[-.06,.5,body],[.45,.5,body]
  ]:[
    [-.54,0,light],[-.54,.21,light],[-.47,.31,body],[-.32,.32,body],
    [-.29,.34,core],[-.26,.46,light],[-.17,.51,light],[.03,.51,light],
    [.07,.43,core],[.18,.43,core],[.22,.55,light],[.51,.55,body]
  ];
  const profile:Layer[]=[...lip,...lip.slice(1).reverse().map(([r,z,c]):Layer=>[r,-z,c])];
  const count=(radius>2?2:1)*(compact?10:16);
  const pos:number[]=[],colors:number[]=[],indices:number[]=[];
  const uv:number[]=[];
  let length=0,lastX=-radius,lastY=0;
  const bands=profile.map(([u,z,c])=>({u:u*width,z:z*width,tint:new T.Color(c)}));
  for(let i=0;i<=count;i++){
    const a=i*Math.PI/count,s=Math.sin(a),c=Math.cos(a),point=round?0:.18;
    const dx=radius*s,dy=rise*(c*(1-point*Math.abs(c))+point*s*s*Math.sign(c));
    const len=Math.hypot(dx,dy);
    const x=-radius*c,y=rise*s*(1-point*Math.abs(c));
    length+=Math.hypot(x-lastX,y-lastY);
    lastX=x;lastY=y;
    for(let j=0;j<bands.length;j++){
      const {u,z,tint}=bands[j];
      // Distance along the cut keeps the corrugation even on steep ogives.
      uv.push(length/(width*.32),(u/width+(rib?.32:.12))/.255);
      pos.push(-radius*c-u*dy/len,rise*s*(1-point*Math.abs(c))+u*dx/len,z);
      colors.push(tint.r,tint.g,tint.b);
      if(i===count)continue;
      const v=i*bands.length+j,next=i*bands.length+(j+1)%bands.length;
      indices.push(v,next,v+bands.length,next,next+bands.length,v+bands.length);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

// Stacked discs, narrow exposed kraft cores and rolled lips. The profile is
// turned as one piece so each repeated base or capital costs one instance.
export function turned(kind:string,compact=false){
  const rows:Layer[]=kind==='plinth'?[
    [.65,0,core],[.65,.12,body],[.63,.18,light],[.59,.22,light],[.58,.26,core],
    [.58,.32,core],[.62,.35,body],[.64,.42,light],[.62,.49,light],[.54,.55,body],
    [.49,.62,core],[.51,.69,light],[.54,.72,light],[.54,.79,body],[.46,.86,body],[.44,1,light]
  ]:kind==='vase'?[
    [.31,0,body],[.36,.1,core],[.39,.17,light],[.35,.22,body],[.4,.33,light],
    [.48,.47,light],[.52,.66,body],[.52,.73,core],[.57,.79,light],[.57,.89,body],[.5,1,light]
  ]:[
    [.44,0,body],[.49,.07,light],[.5,.13,body],[.46,.17,core],[.47,.22,body],
    [.52,.43,light],[.6,.57,body],[.65,.63,light],[.65,.72,light],[.59,.75,core],
    [.59,.81,core],[.68,.83,body],[.71,.89,light],[.71,.95,body],[.68,1,light]
  ];
  const points=rows.map(([r,y])=>new T.Vector2(r,y-.5));
  const geo=new T.LatheGeometry(points,compact?14:24);
  const colors:number[]=[];
  for(let i=0;i<geo.attributes.position.count;i++){
    const tone=new T.Color(rows[i%rows.length][2]);colors.push(tone.r,tone.g,tone.b);
    geo.attributes.uv.setXY(i,geo.attributes.uv.getX(i)*32,
      (rows[i%rows.length][1]-(kind==='plinth'?.115:.79))/.19);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geo;
}
