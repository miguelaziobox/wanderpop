import {parkDetails} from './Parks';
import {panoramaGround} from './Panorama';
import {cemetery} from './Cemetery';
import {casteloWall,hillsideStreets,vieiraParapet} from './AlcobacaStreets';
import {rinoGate} from './Palacete';
import {schoolGrounds} from './SchoolGrounds';
import {pedroGround} from './PedroQuarter';
import {gardenDetails} from './GardenDetails';
import {cafeGlass} from './GardenCafe';
import {StreetClearance} from './StreetClearance';
import {squareBenches} from './squareLamps';
import {arcadeProfile} from './Frontage';
import type {WalkSpace} from './WalkSpace';
import {westStair} from './AbbeyEntrance';
import * as THREE from 'three';
import {Cards,wood,dark,cream,ivory} from './CardModel';
import type {Point} from './PaperFootprint';
export type XY=[number,number];
export type Ground=(x:number,y:number)=>number;
export interface RealmData {
  groundDetails?:{cars:[number,number,number][];beds:[number,number,number][];bays:number;pedro?:boolean};
  courts:XY[][]; field:XY[]; bridges:[XY[],number,boolean][];
  art:[number,number,number][]; crossings:[number,number,number][];
  surfaces:Record<string,string>; routes:[XY[],number,boolean][];
}
const tau=2*Math.PI;
const sage='#617f49',teal='#407572',clay='#b36243',oak='#9d6943';
function flat(m:Cards,x:number,y:number,z:number,w:number,d:number,col:string){
  m.face([[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z]],col);
}
function ring(m:Cards,r:number,w:number,z:number,col:string,cy=0,from=0,to=tau){
  const pt=(i:number,l:number):Point=>[l*Math.cos(i),cy+l*Math.sin(i),z];
  for(let i=0;i<48;i++){
    const a=from+(to-from)*i/48,b=from+(to-from)*(i+1)/48;
    m.face([pt(a,r),pt(a,r+w),pt(b,r+w),pt(b,r)],col);
  }
}
function field(m:Cards){
  // The mapped field measures 71.2 by 106.2 m, inside a red running track.
  m.box(0,0,-1.7,91,105,1.77,clay);
  for(const s of [-1,1]){
    // Leave the southern service lane clear of the track apron.
    m.round(0,s*43,-1.72,42.6,42.6,1.8,clay,64);
    for(let i=0;i<5;i++){
      ring(m,37+i*1.32,.105,.122,cream,s*43,s===1?0:Math.PI,s===1?Math.PI:tau);
      flat(m,s*(37+i*1.32),0,.122,.11,86,cream);
    }
    for(let i=0;i<11;i++){
      const x=s*(46.5+i*.69),h=.25+i*.42;
      m.box(x,0,-2.8,.74,101,h+2.8,i%2?wood:cream);
      for(let j=0;j<5;j++)m.box(x,j*19.7-39.4,h,.56,17.8,.24,j%2?'#467e98':'#6894a7');
    }
    for(const j of [-1,1]){
      const x=s*48,y=j*54;
      m.round(x,y,0,.54,.25,20,wood);
      m.box(x,y,20,5,.64,2.4,dark);
      for(let i=-2;i<=2;i++)for(const k of [0,1])m.box(x+i*.93,y-j*.37,20.18+k*1.06,.83,.15,.87,ivory);
    }
  }
  for(let i=0;i<14;i++)flat(m,0,(i-6.5)*7.6,.16,71.25,7.61,i%2?'#7b9951':'#88a655');
  const line=(x:number,y:number,w:number,d:number)=>flat(m,x,y,.21,w,d,ivory);
  for(const s of [-1,1]){
    line(s*34.7,0,.26,104);line(0,s*52,69.5,.26);
    for(const [w,d] of [[40.3,16.5],[18.3,5.5]]){
      line(0,s*(52-d),w,.23);
      for(const sign of [-1,1])line(sign*w/2,s*(52-d/2),.23,d);
    }
    ring(m,9.15,.22,.21,ivory,s*41,s===1?3.8:.66,s===1?5.62:2.48);
    line(0,s*41,.41,.41);
    for(const sign of [-1,1]){
      m.box(3.66*sign,52*s,.2,.17,.19,2.5,ivory);
      m.box(3.66*sign,53.8*s,.2,.11,.11,2.5,ivory);
    }
    m.box(0,s*52,2.7,7.5,.18,.18,ivory);
    for(let i=-10;i<=10;i++)m.box(i*.36,s*53.8,.2,.035,.035,2.5,cream);
    for(let k=0;k<8;k++)m.box(0,s*53.8,.22+.35*k,7.4,.04,.04,cream);
  }
  line(0,0,69.5,.26);ring(m,9.15,.26,.21,ivory);line(0,0,.42,.42);
}
function tennis(m:Cards,w:number,d:number){
  m.box(0,0,-1.7,w,d,1.77,sage);
  flat(m,0,0,.09,11.1,23.91,teal);
  for(const s of [-1,1]){
    for(const x of [4.1,5.49])flat(m,s*x,0,.12,.12,23.9,ivory);
    flat(m,0,s*11.9,.12,11,.12,ivory);
    flat(m,0,s*6.4,.12,8.2,.12,ivory);
    m.box(s*5.91,0,.09,.13,.12,1.12,dark);
    for(let k=-3;k<=3;k++)m.box(k*w/6,s*d/2,0,.09,.09,3.8,teal);
    for(let k=0;k<9;k++)m.box(0,s*d/2,.45+k*.41,w,.04,.052,teal);
  }
  flat(m,0,0,.12,.1,12.8,ivory);
  for(let j=0;j<6;j++)m.box(0,0,.18+j*.17,11.8,.055,.05,dark);
  m.box(0,0,1.13,11.8,.12,.1,ivory);
}
function sports(root:Cards,g:Ground,data:RealmData){
  function plan(p:XY[]){
    const [a,b,c]=p;
    const edge=(u:XY,v:XY)=>Math.hypot(u[0]-v[0],u[1]-v[1]);
    const [u,v]=edge(a,b)>edge(b,c)?[a,b]:[b,c];
    return {x:(a[0]+c[0])/2,y:(a[1]+c[1])/2,angle:Math.atan2(v[1]-u[1],v[0]-u[0]),l:edge(u,v),w:Math.min(edge(a,b),edge(b,c))};
  }
  const pitch=plan(data.field);
  field(root.at(pitch.x,pitch.y,g(pitch.x,pitch.y)+.65,pitch.angle-Math.PI/2));
  for(const court of data.courts){
    const p=plan(court),n=p.l>60?4:1;
    const a=n===4?p.angle:p.angle-Math.PI/2;
    const w=n===4?p.l/n:p.w;
    for(let i=0;i<n;i++){
      const shift=(i-(n-1)/2)*w;
      const x=p.x+shift*Math.cos(a),y=p.y+shift*Math.sin(a);
      tennis(root.at(x,y,g(x,y)+.64,a),w-.12,n===4?p.w:p.l);
    }
  }
}

function statue(m:Cards,id:number){
  const patina='#4d7064';
  m.round(0,0,-.33,1.58,1.58,.65,wood);
  m.round(0,0,.32,1.37,1.32,.19,cream);
  if(id===11407715325){
    m.box(0,0,.5,1.74,1.74,.61,cream);
    m.round(0,0,1.11,.8,.42,5.3,wood);
    m.box(0,0,6.41,1.22,1.22,.42,cream);
    m.box(0,0,6.83,.24,.25,1.64,dark);
    m.box(0,0,7.82,1.21,.25,.23,dark);
  }else if(id===11760436116||id===11760436117){
    m.box(0,0,.51,1.64,1.15,.52,teal);
    m.box(0,.52,1,1.72,.23,1.96,patina);
    for(const s of [-1,1])m.box(.75*s,0,1,.21,1.2,.71,wood);
    for(let k=-2;k<=2;k++)m.round(k*.34,.52,2.96,.21,0,.51+(k%2)*.13,wood);
  }else if(id===2847122669){
    m.box(0,0,.51,1.68,1.68,1.91,cream);
    m.box(0,-.856,1.48,.93,.12,.65,wood);
    m.round(0,0,2.42,.84,.48,2.26,patina);
    for(let i=0;i<9;i++){
      const a=i*.34;
      m.round(.67*Math.cos(a),-.67*Math.sin(a),2.42,.14,.026,1.42,'#456656',6);
    }
    m.round(0,0,4.27,.64,.41,.42,'#607e69');
    m.box(-.38,-.54,3.8,.85,.39,.39,patina);
    m.box(-.27,-.7,4.05,.59,.22,.59,dark);
    m.round(0,-.24,4.86,.19,.16,.28,patina);
    m.round(0,0,4.68,.37,.31,.63,patina);
    m.round(.72,-.3,2.42,.059,.059,3.16,wood);
    m.box(.46,-.36,3.91,.73,.32,.27,patina);
  }else{
    for(let k=0;k<3;k++)m.at(0,0,.5,k*1.05).box(-.43,0,0,.3,1.3,1.5+k*.65,k===1?patina:wood);
  }
}

/** World space geometry is batched in small cells, with a single shared fibre material. */
export class PublicRealm {
  root=new THREE.Group();
  private material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.98});
  // Match the graded road's depth bias. On the hill a flush strip of paint
  // otherwise disappears under the asphalt at oblique camera angles.
  private markings=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
    roughness:1,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5});
  private depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  readonly reveal=new THREE.Vector4(10,0,0,-1);
  private readonly arcade:ReturnType<typeof arcadeProfile>;
  private readonly west:ReturnType<typeof westStair>;
  private decks: {x:number;y:number;dx:number;dy:number;length:number;width:number;z:number;end:number}[]=[];
  walkingGround(x:number,y:number){
    const ground=this.ground(x,y);
    for(const d of this.decks){
      const u=x-d.x,v=y-d.y;
      if(Math.abs(u)>d.length+d.width||Math.abs(v)>d.length+d.width)continue;
      const t=(u*d.dx+v*d.dy)/(d.length*d.length);
      if(t>=0&&t<=1&&Math.abs(u*d.dy-v*d.dx)<d.width*d.length)
        return Math.max(ground,d.z+d.end*t+.3*Math.sin(Math.PI*t)-.17);
    }
    // Main stair axis, with tread height measured from the front landing.
    const dx=x+113.51,dy=y-57.41;
    const along=-.0847*dx-.9964*dy,across=.9964*dx-.0847*dy;
    const {toe,first,count,run,rise}=this.arcade;
    if(along>=0&&along<=21.49&&across>=toe&&across<0){
      return Math.max(ground,first+rise*Math.min(count,Math.floor((across-toe)/run))-.17);
    }
    const base=this.paving?Math.max(ground,this.paving(x,y))-.17:ground;
    const terrace=squareRise(x,y);
    return Math.max(base,this.west.walk(x,y),terrace?ground+terrace-.17:ground);
  }
  constructor(data:RealmData,private ground:Ground,clearance=new StreetClearance(),evening={value:0},space?:WalkSpace,private paving?:(x:number,y:number,vehiclesOnly?:boolean)=>number){
    const g=ground;
    this.west=westStair(g);
    if(space)this.west.blockReturns(space);
    this.arcade=arcadeProfile(21.49,(u,v)=>g(-113.51-.0847*u+.9964*v,57.41-.9964*u-.0847*v));
    const buffers=new Map<string,{pos:number[];rgb:number[]}>();
    const color=new THREE.Color();
    const cards=(paint=false,obstacles=true)=>new Cards((points,hex)=>{
      if(!paint&&obstacles)space?.furniture(points,g);
      const [x,y]=points[0];
      const id=paint?'road paint':Math.floor(x/320)+','+Math.floor(y/320);
      let b=buffers.get(id);
      if(!b){b={pos:[],rgb:[]};buffers.set(id,b)}
      color.set(hex);
      for(let i=2;i<points.length;i++)for(const pt of [points[0],points[i-1],points[i]]){
        b.pos.push(...pt);b.rgb.push(color.r,color.g,color.b);
      }
    });
    const m=cards();
    // Wood uprights hinge out of the card base. Both passes use the building wave clock.
    const hinge=(shader:Parameters<THREE.Material['onBeforeCompile']>[0])=>{
      shader.uniforms.reveal={value:this.reveal};
      shader.vertexShader='uniform vec4 reveal; attribute float reliefHeight;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        if (reveal.w<0. && reveal.x<3.2 && reliefHeight>0.) {
          float age=reveal.x-min(1.7,length(position.xy-reveal.yz)*.013);
          float angle=1.48*(1.-smoothstep(.06,1.21,age));
          transformed.y+=reliefHeight*sin(angle);
          transformed.z+=reliefHeight*(cos(angle)-1.);
        }`);
    };
    this.depth.onBeforeCompile=hinge;
    this.material.onBeforeCompile=shader=>{
      hinge(shader);
      shader.vertexShader='varying vec3 paperP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaperP=position;');
      shader.uniforms.uTwilight=evening;
      shader.uniforms.uCafeGlass={value:new THREE.Color(cafeGlass)};
      shader.fragmentShader='varying vec3 paperP; uniform float uTwilight; uniform vec3 uCafeGlass;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          if(distance(vColor.rgb,uCafeGlass)<.001)totalEmissiveRadiance+=vec3(.87,.41,.13)*uTwilight;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
        float grain=fract(52.982*fract(dot(floor(paperP.xy*29.+paperP.z*24.),vec2(.06711,.00583))));
        float layers=sin(paperP.z*44.+2.*sin(paperP.x*.41)+paperP.y*.32);
        float amt=1.-smoothstep(.07,.6,fwidth(paperP.x)+fwidth(paperP.y));
        diffuseColor.rgb*=1.+amt*((grain-.5)*.11+.045*layers);`);
    };
    // Small layered shrub groups in mapped green areas. Leave the existing
    // town hall beds and monastery cloisters to their site-specific models.
    for(const [i,[x,y,r]] of (data.groundDetails?.beds??[]).entries()){
      if(!clearance.clear(x,y,r)||space&&!space.clear(x,y,r))continue;
      const z=g(x,y);
      if(Math.abs(g(x+r,y)-g(x-r,y))+Math.abs(g(x,y+r)-g(x,y-r))>.62)continue;
      const bush=m.at(x,y,z,i*2.4);
      bush.round(0,0,-.31,r,r*.94,.48,'#ac8150',9);
      bush.round(0,0,.17,r*.94,r*.69,.34,i%2?'#658445':'#789343',9);
      bush.round(-.12,.05,.51,r*.68,r*.34,.23,'#9dac53',7);
      if(i%3===0)for(let k=0;k<5;k++){
        const a=k*tau/5;
        bush.round(.51*r*Math.cos(a),.51*r*Math.sin(a),.61,.12,.08,.105,
          ['#f5cb59','#f6e5bb','#dd794b'][(i+k)%3],5);
      }
    }
    sports(m,g,data);
    schoolGrounds(m,g,clearance);
    if(data.groundDetails?.pedro)pedroGround(m,g);
    // The cemetery registers whole rows and walls, avoiding per-face colliders.
    if(data.groundDetails){
      cemetery(cards(false,false),g,space);
      panoramaGround(m,g);
    }
    casteloWall(m,g);
    hillsideStreets(m,g,this.paving,cards(true));
    for(const [id,x,y] of data.art){
      space?.add(x,y,x,y,1.12);
      const size=id===2847122669?1.34:1;
      const figure=new Cards((points,c)=>m.face(points.map(([a,b,z])=>[x+a*size,y+b*size,g(x,y)+z*size]),c));
      statue(figure,id);
    }
    for(const [x,y,a] of data.crossings){
      const stripe=(u:number,v:number):Point=>{
        const X=x+u*Math.cos(a)-v*Math.sin(a),Y=y+u*Math.sin(a)+v*Math.cos(a);
        const deck=this.paving?.(X,Y)??-Infinity;
        return [X,Y,Number.isFinite(deck)?deck+.024:g(X,Y)+.182];
      };
      for(let j=-3;j<=3;j++){
        const lo=j*.57-.155,hi=lo+.31;
        for(let i=-2;i<2;i++){
          const a=i*.73,b=a+.73;
          m.face([stripe(a,lo),stripe(b,lo),stripe(b,hi),stripe(a,hi)],cream);
        }
      }
    }
    const segment=(a:XY,b:XY,width:number,z:number,col:string)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      if(len<.01)return;
      const steps=Math.ceil(len/1.1);
      const pt=(i:number,s:number):Point=>{
        const x=a[0]+dx*i/steps-s*dy*width/len,y=a[1]+dy*i/steps+s*dx*width/len;
        return [x,y,g(x,y)+z];
      };
      for(let i=0;i<steps;i++)m.face([pt(i,-1),pt(i+1,-1),pt(i+1,1),pt(i,1)],col);
    };
    const path=(p:XY[],w:number,h:number,col:string)=>p.slice(1).forEach((v,i)=>segment(p[i],v,w,h,col));

    for(const [p,w,drive] of data.bridges)for(let i=1;i<p.length;i++){
      const [x,y]=p[i-1],dx=p[i][0]-x,dy=p[i][1]-y,l=Math.hypot(dx,dy);
      // Vehicle bridges share the graded asphalt; retain the card sides
      // and rails, without stacking an independently arched deck on top.
      const paved=drive&&this.paving&&Number.isFinite(this.paving(x+dx*.5,y+dy*.5,true));
      const deck=(t:number)=>{
        const X=x+t*dx,Y=y+t*dy;
        const road=paved?this.paving!(X,Y,true):-Infinity;
        return Number.isFinite(road)?road:g(X,Y)+(paved?.17:.29);
      };
      const n=Math.max(2,Math.ceil(l/2)),z=deck(0);
      const local=m.at(x,y,z,Math.atan2(dy,dx));
      const vieira=drive&&Math.abs((x+dx*.5)+48.845)<.1&&Math.abs((y+dy*.5)-367.55)<.1;
      const end=deck(1)-z;
      if(!paved)this.decks.push({x,y,dx,dy,length:l,width:w,z,end});
      const level=(t:number)=>paved?deck(t/n)-z:end*t/n+.3*Math.sin(Math.PI*t/n);
      for(let j=0;j<n;j++){
        const a=l*j/n,b=l*(j+1)/n,u=level(j),v=level(j+1);
        // Footbridge ends and cross streets sometimes share a mapped
        // node. Stop the railing where the carriageway continues across it.
        const roadAt=(along:number,side:number)=>Number.isFinite(
          this.paving?.(x+(along*dx-side*dy)/l,y+(along*dy+side*dx)/l,true));
        if(!drive&&[a,(a+b)*.5,b].some(t=>roadAt(t,0)))continue;
        if(!paved)local.face([[a,-w,u],[b,-w,v],[b,w,v],[a,w,u]],drive?'#79756e':j%2?'#c49968':'#deb885');
        for(const s of [-1,1]){
          if(vieira){
            vieiraParapet(local,s*(w+1.04),a,b,u,v);
            continue;
          }
          const r=s*w;
          if([a,(a+b)*.5,b].some(t=>roadAt(t,s*(w+.4))))continue;
          local.face([[a,r,u-.77],[b,r,v-.77],[b,r,v],[a,r,u]],oak);
          for(const h of [.46,1.05])local.face([[a,r,u+h],[b,r,v+h],[b,r,v+h+.12],[a,r,u+h+.12]],h===1.05?wood:dark);
          local.box(a,r,u-.14,.18,.21,1.37,dark);
          if(!j||j===n-1)local.box(j?b:a,r,(j?v:u)-1.4,.5,.5,2.72,wood);
        }
      }
    }
    // Limestone bollards along the south kerb and timber grates at the tree row.
    for(let i=0;i<20;i++){
      const x=-218+i*3.47,y=-51-i*2.52;
      if(!clearance.clear(x,y,.27))continue;
      const post=m.at(x,y,g(x,y));
      post.round(0,0,-.12,.24,.21,.97,cream);
      post.round(0,0,.85,.25,.23,.09,oak);
    }
    for(const [x,y] of [[-219,-44],[-204,-30],[-191,-15],[-178,2],[-166,17],[-152,31],[-145,48]]){
      if(!clearance.clear(x,y,1.39))continue;
      const grate=m.at(x,y,g(x,y)+.09,.86);
      grate.round(0,0,-.27,1.39,1.39,.27,oak,12);
      for(let j=-4;j<=4;j++)grate.box(j*.27,0,0,.185,2*Math.sqrt(1.7-j*j*.073),.04,wood);
    }
    garden(m,g,path,clearance);
    gardenDetails(m,g,clearance);
    rinoGate(m,g);
    castle(m,g,path);
    parkDetails(m,g,clearance,space);
    for(const [id,b] of buffers){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(b.rgb,3));
      const heights=new Float32Array(b.pos.length/3);
      for(let j=0;j<heights.length;j++){
        const k=3*j;
        heights[j]=Math.max(0,b.pos[k+2]-g(b.pos[k],b.pos[k+1])-.16);
      }
      geo.setAttribute('reliefHeight',new THREE.BufferAttribute(heights,1));
      geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,id==='road paint'?this.markings:this.material);
      mesh.customDepthMaterial=this.depth;
      mesh.name='Alcobaça '+id;
      mesh.castShadow=id!=='road paint';
      mesh.receiveShadow=true;
      this.root.add(mesh);
    }
  }
  dispose(){
    this.root.children.forEach(o=>(o as THREE.Mesh).geometry.dispose());
    this.material.dispose();
    this.markings.dispose();
    this.depth.dispose();
  }
}
type Path=(p:XY[],w:number,h:number,c:string)=>void;

// Trace the remaining wall runs and excavated foundations in the DGT aerial.
function castle(m:Cards,g:Ground,path:Path){
  const walls:XY[][]=[
    [[-354,224],[-347,233],[-333,228],[-324,222],[-315,211],[-307,206],[-301,197]],
    [[-350,214],[-343,209],[-336,215],[-341,221],[-350,214]],
    [[-336,215],[-331,220]], [[-346,206],[-339,211],[-328,203],[-320,197],[-311,192],[-305,187]],
    [[-315,192],[-303,183],[-299,188],[-307,195]], [[-337,233],[-329,238],[-313,226]],
  ];
  for(const [k,p] of walls.entries())for(let j=1;j<p.length;j++){
    const [x,y]=p[j-1],dx=p[j][0]-x,dy=p[j][1]-y;
    const a=Math.atan2(dy,dx),l=Math.hypot(dx,dy),n=Math.ceil(l/1.1);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,u=x+t*dx,v=y+t*dy,z=g(u,v);
      const h=(k===3||k===1?2.45:1.35)+.63*Math.sin(u*.39)+.55*Math.cos(v*.24);
      const piece=m.at(u,v,z,a);
      piece.box(0,0,-1.23,l/n+.05,1.92,h+1.23,i%2?'#a57d53':'#b68c60');
      piece.box(0,0,h,l/n+.07,1.94,.19,cream);
      for(let row=0;row<h/.43;row++)for(const sign of [-1,1])
        piece.box(.12*(row%2),sign*.96,row*.43,l/n*.91,.165,.37,(i+row)%3?wood:'#ddbb85');
    }
  }
  // Loose blocks on the exposed upper platform.
  for(let i=0;i<54;i++){
    const a=2.4*i,r=5+23*Math.abs(Math.sin(i*3.23));
    const x=-326+Math.cos(a)*r,y=211+Math.sin(a)*r;
    m.at(x,y,g(x,y),a).box(0,0,-.25,1.4,.95,.48+.28*Math.sin(i*.65),i%2?'#b69974':'#aa875a');
  }
  path([[-377,233],[-360,239],[-333,245],[-322,241],[-309,229],[-300,212],[-297,198],[-299,182]],1.37,.32,cream);
  path([[-367,235],[-344,230],[-326,219],[-320,202],[-308,196]],.87,.24,wood);
}
// Additional walks over the park polygons baked into landscape.webp.
function gardenWalks(path:Path){
  const paths:XY[][]=[
    [[26,470],[41,461],[57,449],[74,447],[97,463],[123,467],[149,458],[165,440],[190,447],[203,439],[201,424],[190,409]],
    [[31,432],[80,447],[95,469],[99,483],[80,509],[59,519]],
    [[167,401],[178,414],[195,417],[230,424],[242,428]],
    [[188,445],[176,457],[212,469],[225,430]],
    [[143,405],[155,409],[158,420],[149,431],[139,450],[114,441],[109,416]],
  ];
  for(const p of paths)path(p,1.38,.21,'#f3d9ac');
  path([[169.9,386.65],[174.5,382.1]],1.12,.21,'#f3d9ac');
  path([[-43,228],[-34,233],[-28,247],[-32,260],[-26,271]],1.15,.22,cream);
  path([[-34,233],[-42,258],[-33,264]],.94,.215,wood);
}
export function reserveGardenWalks(clearance:StreetClearance){
  gardenWalks((p,r)=>{
    for(let i=1;i<p.length;i++)clearance.add(...p[i-1],...p[i],r);
  });
}
// Praça D. Afonso Henriques. The two flights follow the line of plane trees.
const treads=[ [0,.23],[.42,.34],[.84,.45],[1.26,.56],[1.68,.67],
  [2.1,.56],[2.52,.45],[12,.34],[12.42,.23],[12.84,.16],[13.26,.1],[13.68,0] ];
function squareRise(x:number,y:number){
  if(x< -91||x> -40||y<62||y>84)return 0;
  const v=y-65+(x+65)*.085;
  for(let i=treads.length-1;i>=0;i--)if(v>=treads[i][0])return treads[i][1];
  return 0;
}
function abbeySquare(m:Cards,g:Ground){
  const pt=(x:number,v:number,h:number):Point=>{
    const y=65+v-(x+65)*.085;
    return [x,y,g(x,y)+h];
  };
  for(let i=0;i<treads.length-1;i++){
    const [v,z]=treads[i],end=treads[i+1][0],next=treads[i+1][1];
    for(let x=-91;x< -40;x+=3){
      m.face([pt(x,v,z),pt(x+3,v,z),pt(x+3,end,z),pt(x,end,z)],
        i===6?(x%2?'#d7c6ae':'#d9cab4'):'#e3dbc9');
      m.face([pt(x,end,z),pt(x+3,end,z),pt(x+3,end,next),pt(x,end,next)],'#a79b88');
    }
    for(const x of [-91,-40])m.face([pt(x,v,0),pt(x,end,0),pt(x,end,z),pt(x,v,z)],'#b6aa95');
  }
  for(const x of [-54,-47]){
    const cafe=m.at(...pt(x,6.6,.45),-.085);
    cafe.round(0,0,0,.065,.065,2.95,oak,6);
    cafe.round(0,0,2.46,2.66,.08,.54,ivory,8);
    cafe.round(0,0,2.36,2.66,2.66,.1,cream,8);
    for(const side of [-1,1]){
      const table=cafe.at(side*1.26,0,0);
      table.round(0,0,0,.18,.07,.74,stoneGrey,6);
      table.round(0,0,.74,.56,.56,.08,ivory);
      for(const s of [-1,1]){
        table.box(0,s*.84,.41,.46,.46,.08,ivory);
        table.box(0,s*1.04,.46,.46,.07,.46,ivory);
        for(const a of [-1,1])table.box(a*.18,s*.84,0,.045,.36,.41,stoneGrey);
      }
    }
  }
  for(const x of [-59,-55,-50,-45]){
    const pot=m.at(...pt(x,10.6,.45));
    pot.round(0,0,0,.29,.49,.59,stoneGrey,5);
    pot.round(0,0,.57,.55,.31,.41,sage,7);
  }
}
const stoneGrey='#a79e8d';
function garden(m:Cards,g:Ground,path:Path,clearance:StreetClearance){
  abbeySquare(m,g);
  gardenWalks(path);
  for(const [x,y,angle=.36] of [[65,448],[91,460],[119,466],[135,446],[208,416],[219,419],[-38,231],[-76,72],...squareBenches]){
    if(!clearance.clear(x,y,1.42))continue;
    const bench=m.at(x,y,g(x,y)+squareRise(x,y)+.03,angle);
    for(let j=0;j<3;j++)bench.box(0,j*.23,.47,2.46,.205,.09,wood);
    for(const s of [-1,1]){
      bench.box(s*.9,.27,-.29,.14,.56,.76,dark);
      bench.box(s*.9,.52,.45,.12,.11,.72,dark);
    }
    for(let j=0;j<2;j++)bench.box(0,.51,.73+j*.22,2.46,.12,.18,oak);
  }
  for(const [x,y,a,count] of [[209,430,.29,10],[218,400,.27,12],[187,446,.32,9],[45,445,.41,9],[-46,232,1.92,16],[-26,244,1.94,14]]){
    for(let i=0;i<count;i++){
      const X=x+Math.cos(a)*i*1.65,Y=y+Math.sin(a)*i*1.65;
      if(!clearance.clear(X,Y,1.06))continue;
      const e=m.at(X,Y,g(X,Y),a);
      e.box(0,0,-.17,1.78,1.23,.52,wood);
      e.round(0,0,.35,1.04,.68,.78,i%2?sage:'#718d4a');
      if(i%3===0)e.round(.04,0,1.11,.25,.15,.28,'#cd6944');
    }
  }
  // Keep the walk in front of the chalet clear.
  for(const [x,y] of [[210,435],[226,440],[192,460],[216,453],[164,404],[-167,-98],[-155,-109],[-148,-115]]){
    if(!clearance.clear(x,y,2.55))continue;
    const bed=m.at(x,y,g(x,y),.3);
    bed.round(0,0,-.36,2.5,2.55,.65,wood,14);
    bed.round(0,0,.29,2.44,2.21,.24,sage,14);
    for(let j=0;j<21;j++)bed.round(1.76*Math.sin(j*.3),1.76*Math.cos(j*.3),.52,.23,.17,.23,j%3?'#df8861':'#ffce60',5);
  }
  const nora=m.at(186.8,432,g(186.8,432),.3);
  nora.round(0,0,-.4,1.34,1.4,1.45,wood,16);
  nora.round(0,0,1.06,1.1,1.1,.05,teal,16);
  for(const s of [-1,1])nora.box(s*1.15,0,1,.17,.17,1.9,dark);
  nora.box(0,0,2.9,2.75,.22,.21,oak);
}
