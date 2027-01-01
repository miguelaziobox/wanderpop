import type {Driver} from './Driver';
import {Traffic} from './Traffic';
import {StreetClearance} from './StreetClearance';
import {WalkSpace} from './WalkSpace';
import * as THREE from 'three';
import {Cards,wood,dark} from './CardModel';
import type {RealmData,Ground,XY} from './PublicRealm';
import {hash01} from './houseFit';

// Reuse one mesh for each kind of moving cutout. The signed joint attribute
// couples opposing legs and arms in a walk cycle without a skeleton per person.
function template(car:boolean,capacity:number,player=false){
  const pos:number[]=[],col:number[]=[],joint:number[]=[],paint:number[]=[];
  let limb=0;
  const m=new Cards((points,hex)=>{
    const c=new THREE.Color(hex);
    for(let i=2;i<points.length;i++)for(const p of [points[0],points[i-1],points[i]]){
      pos.push(...p);col.push(c.r,c.g,c.b);joint.push(limb);paint.push(hex==='#ffffff'?1:hex==='#ff3824'?-1:0);
    }
  });
  if(car){
    // Folded bonnet, glazed trapezoid and a thin lid over a kraft edge.
    const paper='#ffffff',ply='#e8bd80',edge='#a97546',window='#384f56';
    const profile=[[-2.06,.27],[2.06,.27],[2.06,.67],[1.84,.85],[1.16,.94],
      [.55,1.58],[-.96,1.58],[-1.53,.92],[-1.96,.82],[-2.06,.67]];
    for(let i=0;i<profile.length;i++){
      const [x,z]=profile[i],[u,h]=profile[(i+1)%profile.length];
      m.face([[x,-.85,z],[x,.85,z],[u,.85,h],[u,-.85,h]],i===4||i===6?window:paper);
    }
    m.box(-.205,0,1.57,1.74,1.87,.068,ply);
    m.box(-.205,0,1.638,1.78,1.91,.039,player?'#fff1c9':paper);
    if(player){
      // Two cut strips wrap around the cream lid and folded rear panel.
      for(const y of [-.36,-.16]){
        m.box(-.205,y,1.677,1.78,.115,.014,'#246257');
        m.box(-2.065,y,.43,.018,.115,.24,ply);
      }
      m.box(-2.14,0,.395,.02,.51,.1,'#fff0c4');
      m.box(-2.087,0,.72,.035,.86,.04,ply);
      for(const side of [-1,1])m.box(.89,side*.94,.98,.18,.23,.14,edge);
    }
    for(const s of [-1,1]){
      const y=s*.856;
      m.face([[-2.06,y,.27],[2.06,y,.27],[2.06,y,.67],[1.84,y,.85],[1.16,y,.94],[-1.53,y,.92],[-1.96,y,.82],[-2.06,y,.67]],paper);
      m.face([[-1.54,y,.91],[1.18,y,.91],[.56,y,1.59],[-.97,y,1.59]],ply);
      m.face([[-1.36,y*1.01,.99],[-.36,y*1.01,.99],[-.36,y*1.01,1.51],[-.93,y*1.01,1.51]],window);
      m.face([[-.24,y*1.01,.99],[.99,y*1.01,.99],[.48,y*1.01,1.51],[-.24,y*1.01,1.51]],window);
      m.box(-.3,y,.38,.037,.053,.54,edge);
      m.box(.01,y,.77,.23,.069,.059,ply);
      m.box(0,y,.31,4.1,.084,.085,ply);
      m.box(2.07,s*.59,.49,.07,.35,.19,'#fff5b4');
      m.box(-2.07,s*.59,.49,.07,.35,.2,player?'#ff3824':'#aa412a');
      m.box(s*2.08,0,.245,.15,1.79,.139,edge);
      m.box(s*2.08,0,.37,.11,.5,.13,ply);
      for(const x of [-1.3,1.3]){
        if(player)limb=x>0?4:3;
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5,b=a+Math.PI/5;
          for(const [r,d,c] of [[.36,.91,'#433c35'],[.238,.923,ply],[.136,.94,edge]] as const)
            m.face([[x,s*d,.36],[x+r*Math.cos(a),s*d,.36+r*Math.sin(a)],[x+r*Math.cos(b),s*d,.36+r*Math.sin(b)]],c);
        }
        if(player){
          m.box(x,s*.95,.34,.39,.009,.04,'#fff0c4');
          limb=0;
        }
      }
    }
  }else{
    m.round(0,0,.69,.27,.21,.7,'#ffffff');
    m.round(0,0,1.39,.18,.17,.34,'#e1aa78');
    m.round(0,0,1.68,.22,.16,.13,dark);
    m.box(-.21,0,.85,.18,.33,.43,wood);
    for(const s of [-1,1]){
      limb=s;
      m.box(0,s*.119,.074,.135,.133,.69,'#3b4750');
      m.box(.057,s*.119,.018,.23,.145,.12,dark);
      limb=-2*s;
      m.box(0,s*.249,.89,.123,.123,.43,'#ffffff');
      m.box(0,s*.249,.76,.105,.106,.14,wood);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geo.setAttribute('joint',new THREE.Float32BufferAttribute(joint,1));
  geo.setAttribute('paint',new THREE.Float32BufferAttribute(paint,1));
  geo.computeVertexNormals();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const wheels={value:new THREE.Vector2()};
  mat.userData.wheels=wheels;
  // Keep the per-instance palette even on small GPUs. Drop the per-pixel
  // grain there and keep brake emissive colour on the two lamp faces only.
  const simple=typeof navigator!=='undefined'&&navigator.hardwareConcurrency<=4;
  mat.customProgramCacheKey=()=>simple?'street-solid':'street-grain';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wheels=wheels;
    if(!simple)shader.fragmentShader='varying vec3 cardPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 cell=floor(cardPos*vec3(36.,34.,63.));
      float tooth=fract(52.982*fract(dot(cell,vec3(.06711,.00583,.316))));
      float fade=1.-smoothstep(.055,.175,length(fwidth(cardPos)));
      diffuseColor.rgb*=1.+fade*(.22*(tooth-.5)+.055*sin(cardPos.z*115.));`);
    shader.vertexShader='uniform vec2 wheels; varying vec3 cardPos; attribute float joint,paint; attribute vec4 outfit;\n'+shader.vertexShader
      .replace('#include <color_vertex>','#include <color_vertex>\n vColor.rgb*=mix(vec3(1.),outfit.rgb,max(0.,paint));')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        cardPos=position;
        if(outfit.w>4. && paint<0.)
          vColor.rgb=vec3(3.2,.18,.04);
        // A taller, longer rear roof fold turns the same cut sheet into an estate.
        if(outfit.w>1.5){
          float variant=outfit.w>4.?outfit.w-5.:outfit.w-2.;
          transformed.x-=variant*.46*smoothstep(.88,1.51,position.z)*(1.-smoothstep(-.86,-.27,position.x));
          transformed.z+=variant*.22*smoothstep(.9,1.51,position.z);
        }
        if(joint>2.5){
          vec3 center=vec3(joint>3.5?1.3:-1.3,sign(position.y)*.91,.36);
          vec3 arm=position-center;
          float spin=wheels.x;
          arm.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*arm.xz;
          if(joint>3.5){
            float turn=wheels.y;
            arm.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*arm.xy;
          }
          transformed=center+arm;
        }else if(joint!=0.){
          float z=position.z-(abs(joint)>1.5?1.31:.72);
          float angle=sign(joint)*outfit.w*.5;
          transformed.x-=z*sin(angle);
          transformed.z+=z*(cos(angle)-1.);
        }`);
  };
  const mesh=new THREE.InstancedMesh(geo,mat,capacity);
  geo.setAttribute('outfit',new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4));
  mesh.frustumCulled=false;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.count=0;
  return mesh;
}
// Bake a closed right-hand lane once, easing around each junction, including
// the last-to-first turn. The modulo in update then crosses a continuous seam.
export function lane(points:XY[],offset:number){
  const p=points.slice(0,-1),path:XY[]=[];
  if(p.length<3||points[0][0]!==points.at(-1)![0]||points[0][1]!==points.at(-1)![1])
    throw new Error('Traffic must be baked as closed circuits');
  for(let i=0;i<p.length;i++){
    const [x,y]=p[i];
    function leg([u,v]:XY,s:number){
      const length=Math.hypot(u-x,v-y)||1,reach=Math.min(3.2,length*.43);
      return [(u-x)*s/length,(v-y)*s/length,reach];
    }
    const [a,b,l]=leg(p[(i+p.length-1)%p.length],-1),[c,d,r]=leg(p[(i+1)%p.length],1);
    const bend=1-a*c-b*d;
    const k=offset/Math.max(.7,2-bend);
    const n=bend<.002?1:Math.ceil(3+4*bend);
    for(let j=0;j<=n;j++){
      const t=j/n,u=1-t;
      path.push([x+u*u*(b*offset-a*l)+2*u*t*(b+d)*k+t*t*(d*offset+c*r),
                 y-u*u*(a*offset+b*l)-2*u*t*(a+c)*k+t*t*(d*r-c*offset)]);
    }
  }
  path.push(path[0]);
  return path;
}
function route([pts,width,one]:RealmData['routes'][number],i:number){
  if(width)pts=lane(pts,width*.49);
  const seed=hash01('route'+i);
  const lengths=[0];
  for(let k=1;k<pts.length;k++)lengths.push(lengths[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]));
  const length=lengths[lengths.length-1];
  const speed=width?4.7+3.1*seed:1.04+.48*seed;
  const count=Math.max(1,Math.min(11,Math.floor(length/(width?200:53))));
  return {pts,width,one,seed,lengths,length,speed,count};
}
const palette=['#d56139','#33566b','#e6ac43','#477966','#f5e1b9','#923d34','#83aeae'].map(c=>new THREE.Color(c));
export class StreetLife {
  readonly root=new THREE.Group();
  private cars:ReturnType<typeof template>;
  private walkers:ReturnType<typeof template>;
  private o=new THREE.Object3D();
  readonly traffic:Traffic;
  private bodyColor=new THREE.Color();
  private player?:ReturnType<typeof template>;
  setDriver(d?:Driver){
    this.traffic.driver=d;
    if(!d||d.cockpit){if(this.player)this.player.visible=false;return}
    if(!this.player){
      this.player=template(true,1,true);
      this.player.count=1;

      this.root.add(this.player);
    }
    this.player.material.userData.wheels.value.set(d.wheelAngle,d.steer);
    const c=this.bodyColor.set(d.choice.color);
    this.player.geometry.attributes.outfit.setXYZW(0,c.r,c.g,c.b,(d.braking?5:2)+d.choice.shape);
    this.player.geometry.attributes.outfit.needsUpdate=true;
    const o=this.o;
    o.rotation.set(d.roll,-d.pitch,d.heading,'ZYX');
    o.position.set(d.x,d.y,d.z+.014);
    o.scale.set(.88+.1*d.choice.shape,.94,1);
    o.updateMatrix();
    this.player.visible=true;
    this.player.setMatrixAt(0,o.matrix);
    this.player.instanceMatrix.needsUpdate=true;
  }
  private parking:{x:number;y:number;matrix:THREE.Matrix4;color:THREE.Color}[]=[];
  readonly carSources:({id:number;x:number;y:number}|undefined)[]=[];
  constructor(data:RealmData,private ground:Ground,space=new WalkSpace(),private road:Ground=(x,y)=>ground(x,y)+.17,terrain:Ground=ground,onDeck?:(x:number,y:number)=>boolean){
    const paths:XY[][]=[
      [[-219,-39],[-184,4],[-144,49]], [[-206,-40],[-167,3],[-146,32]],
      [[-129,-95],[-125,-51],[-120,25]], [[-209,-50],[-166,-47],[-133,-43]],
      [[166,399],[183,410],[202,417],[220,423]],[[-60,220],[-43,229],[-32,240],[-23,266]],
      [[27,273],[17,274],[18,296]], [[-159,169],[-140,181],[-124,195]],
    ];
    for(let i=0;i<24;i++){
      if(i%7===1||i%11===5)continue;
      const x=-217+i*2.83,y=-55-i*2.07;
      space.add(x-.72,y-.99,x+.72,y+.99,1.08);
    }
    // Fit each parked chassis to its four corners once, before routing walkers.
    for(const [i,[x,y,a]] of (data.groundDetails?.cars??[]).entries()){
      const c=Math.cos(a),s=Math.sin(a);
      const sample=(u:number,v:number)=>terrain(x+c*u-s*v,y+s*u+c*v);
      if([-1.1,0,1.1].some(t=>!space.clear(x+t*c,y+t*s,.98)))continue;
      const pitch=Math.atan((sample(1.25,0)-sample(-1.25,0))/2.5);
      const roll=Math.atan((sample(0,.71)-sample(0,-.71))/1.42);
      if(Math.abs(pitch)>.18||Math.abs(roll)>.115)continue;
      const o=this.o;
      o.position.set(x,y,terrain(x,y)+.037);
      o.rotation.set(roll,-pitch,a,'ZYX');
      o.scale.set(.86+.06*(i%3),.92,.94);
      o.updateMatrix();
      this.parking.push({x,y,matrix:o.matrix.clone(),color:palette[(i*5)%palette.length]});
      space.add(x-c*1.1,y-s*1.1,x+c*1.1,y+s*1.1,.94);
    }
    const routes:RealmData['routes']=data.routes.filter(r=>r[1]);
    const roads=new StreetClearance();
    for(const [p,w] of routes)for(let k=1;k<p.length;k++){
      roads.add(...p[k-1],...p[k],w);
      space.carriageways.add(...p[k-1],...p[k],w);
    }
    for(const [p,w] of data.routes)if(!w)paths.push(p);
    for(const p of paths)for(const circuit of space.circuits(p,roads)){
      routes.push([circuit,0,true]);
      // Merge parallel candidate walks where the OSM and square routes
      // describe the same pavement.
      for(let j=1;j<circuit.length;j++)roads.add(...circuit[j-1],...circuit[j],.24);
    }
    this.traffic=new Traffic(routes.map(route),onDeck?({x,y,dx,dy})=>{
      for(const u of [-2.15,0,2.15])for(const v of [-.9,.9]){
        if(!onDeck(x+dx*u-dy*v,y+dy*u+dx*v))return false;
      }
      return true;
    }:undefined);
    const {cars,walkers}=this.traffic.stats();
    this.cars=template(true,cars+24+this.parking.length);
    this.walkers=template(false,walkers);
    this.root.add(this.cars,this.walkers);
  }
  update(x:number,y:number,dt:number,range=450,visibility=1){
    this.traffic.advance(dt);
    return this.syncInstances(x,y,range,visibility);
  }
  // Local metres. Include the roof, rotating chassis and animated limbs.
  private bounds=new THREE.Sphere();
  // The road mesh is fixed for the lifetime of this simulation. Reuse exact
  // heights while traffic is stopped, including reduced-motion camera pans.
  private heights=new WeakMap<object,{x:number;y:number;z:number}>();
  syncInstances(x:number,y:number,range:number,visibility:number,view?:THREE.Frustum){
    const outside=(x:number,y:number,z:number,car:boolean)=>{
      this.bounds.center.set(x,y,z+.9);
      this.bounds.radius=car?3:1.6;
      return !view!.intersectsSphere(this.bounds);
    };
    this.cars.count=this.walkers.count=0;
    this.carSources.length=0;
    const o=this.o;
    const chosen=(this.traffic.driver as Driver|undefined)?.choice;
    const taken=(x:number,y:number)=>chosen?.agent===undefined&&chosen?.x!==undefined&&Math.abs(chosen.x-x)<.01&&Math.abs(chosen.y!-y)<.01;
    // A row of parked vehicles follows the southern kerb in the orthophoto.
    if(Math.abs(x+185)<range+44&&Math.abs(y+75)<range+44){
      for(let i=0;i<24;i++){
        if(i%7===1||i%11===5)continue;
        const X=-217+i*2.83,Y=-55-i*2.07;
        if(taken(X,Y))continue;
        const z=this.ground(X,Y)+.12;
        if(view&&outside(X,Y,z,true))continue;
        o.rotation.set(0,0,.94+(i%3?0:Math.PI),'ZYX');
        o.position.set(X,Y,z);
        o.scale.set(.84+.11*Math.cos(i),.89,.9).multiplyScalar(visibility);
        o.updateMatrix();
        const c=palette[i%3?(i%2?1:4):i%palette.length];
        this.cars.geometry.attributes.outfit.setXYZW(this.cars.count,c.r,c.g,c.b,2+i%3*.5);
        this.cars.setMatrixAt(this.cars.count++,o.matrix);
      }
    }
    for(const {x:u,y:v,matrix,color} of this.parking){
      if(taken(u,v)||(view&&outside(u,v,matrix.elements[14],true)))continue;
      const distance=Math.hypot(u-x,v-y);
      const scale=visibility*(1-THREE.MathUtils.smoothstep(distance,360,485));
      if(scale<=0||Math.abs(u-x)>range+12||Math.abs(v-y)>range+12)continue;
      o.matrix.copy(matrix).scale(o.scale.setScalar(scale));
      this.cars.geometry.attributes.outfit.setXYZW(this.cars.count,color.r,color.g,color.b,2);
      this.cars.setMatrixAt(this.cars.count++,o.matrix);
    }
    for(const agent of this.traffic.agents){
        const {x:X,y:Y,dx,dy,v,d,r,j}=agent;
        if(Math.abs(X-x)>range||Math.abs(Y-y)>range)continue;
        const step=Math.sin(d*4.82)*Math.min(1,v),s=visibility;
        let sample=this.heights.get(agent);
        if(!sample||sample.x!==X||sample.y!==Y){
          const z=r.width?this.road(X,Y)+.006:this.ground(X,Y)+.174;
          if(sample){sample.x=X;sample.y=Y;sample.z=z}
          else{sample={x:X,y:Y,z};this.heights.set(agent,sample)}
        }
        const z=r.width?sample.z:sample.z-.067*step*step;
        if(view&&outside(X,Y,z,!!r.width))continue;
        const mesh=r.width?this.cars:this.walkers;
        if(r.width)this.carSources[mesh.count]=agent;
        const a=Math.atan2(dy,dx);
        const slope=r.width?(this.road(X+dx,Y+dy)-this.road(X-dx,Y-dy))*.5:0;
        o.rotation.set(0,r.width?-Math.atan(slope):0,a,'ZYX');
        o.position.set(X,Y,z);
        const chassis=agent.chassis;
        if(r.width)o.scale.set(s*(.84+.18*chassis),s*.92,s*.91);
        else o.scale.setScalar(s*(.96+r.seed*.14));
        o.updateMatrix();
        const c=palette[(r.width?agent.paint:Math.floor(76*r.seed)+j)%palette.length];
        mesh.geometry.attributes.outfit.setXYZW(mesh.count,c.r,c.g,c.b,r.width?2+chassis:step);
        mesh.setMatrixAt(mesh.count++,o.matrix);
    }
    for(const mesh of [this.cars,this.walkers]){
      if(!mesh.count)continue;
      for(const attr of [mesh.instanceMatrix,mesh.geometry.attributes.outfit as THREE.InstancedBufferAttribute]){
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,mesh.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
    return this.cars.count+this.walkers.count;
  }
  dispose(){
    if(this.player){this.player.dispose();this.player.geometry.dispose();this.player.material.dispose()}
    for(const mesh of [this.cars,this.walkers]){
      mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
    }
  }
}
