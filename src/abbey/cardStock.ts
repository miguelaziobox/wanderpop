import * as T from 'three';
import {rooms,roomDepth,churchSpan,type Obstacle} from './layout';

// A small footprint map is baked per room. It stays valid when the camera orbits,
// including on tablets without a second shadow pass in the shared map renderer.
export function bakeContacts(id:number,blocks:Obstacle[],joined=false){
  const w=rooms[id][3],d=joined?53:rooms[id][4],size=256;
  const pixels=new Uint8Array(size*size);
  const xStep=2*w/size,zStep=2*d/size;
  const {front}=roomDepth(id);
  for(const ob of blocks){
    const x0=Math.max(0,Math.floor((ob.x+w-ob.w/2-2)/xStep));
    const x1=Math.min(size,Math.ceil((ob.x+w+ob.w/2+2)/xStep));
    const z0=Math.max(0,Math.floor((ob.z-front-ob.d/2-2)/zStep));
    const z1=Math.min(size,Math.ceil((ob.z-front+ob.d/2+2)/zStep));
    for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
      const u=(i+.5)*xStep-w-ob.x,v=(j+.5)*zStep+front-ob.z;
      const a=Math.max(0,Math.abs(u)-ob.w*.43),b=Math.max(0,Math.abs(v)-ob.d*.43);
      const c=Math.max(0,Math.abs(u+.33)-ob.w*.43),e=Math.max(0,Math.abs(v-.18)-ob.d*.43);
      const soft=126*Math.exp(-3.2*(a*a+b*b))+87*Math.exp(-1.6*(c*c+e*e));
      pixels[j*size+i]=Math.max(pixels[j*size+i],soft);
    }
  }
  const map=new T.DataTexture(pixels,size,size,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

const varyings=`
  varying vec3 cardPos;
  varying vec3 cardLocal;
  varying vec3 cardExtent;
  varying vec3 cardNormal;
  varying vec2 cardUV;
`;

// UV-free grain keeps the fibres at the same scale on a 20 m pier and on a pew.
// Local coordinates travel with the moving paper figures. Room-space coordinates
// are used only for the light from the lancets and the baked contact shadows.
export class CardStock {
  private contacts={value:null as T.Texture|null};
  private bounds={value:new T.Vector4()};
  private centre={value:0};
  private sun={value:new T.Vector3()};
  constructor(private masks?:T.Texture){}
  room(id:number,map:T.Texture){
    const [,,,w,d,h]=rooms[id];
    this.contacts.value=map;
    this.centre.value=id<2?39-(id===0?churchSpan:0):roomDepth(id).centre;
    this.bounds.value.set(id<2?26:w,id<2?53:d,h,id===6?3:0);
    const windows=id<2?6:5;
    this.sun.value.x=id<2?6:id===3||id===9?0:2*d/Math.round(2*d/windows);
    this.sun.value.y=id<2?1:.54;
  }
  daylight(amount:number){this.sun.value.z=amount}
  finish(mat:T.MeshLambertMaterial,cut:boolean,surface=''){
    if(!this.masks)return mat;
    mat.customProgramCacheKey=()=>(cut?'abbey-sheet':'abbey-pulp')+surface;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        cardMasks:{value:this.masks},cardContact:this.contacts,cardBounds:this.bounds,cardSun:this.sun,cardCentre:this.centre
      });
      shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        mat4 cardModel=modelMatrix;
        #ifdef USE_INSTANCING
          cardModel=cardModel*instanceMatrix;
        #endif
        cardPos=(cardModel*vec4(position,1.)).xyz;
        cardExtent=vec3(length(cardModel[0].xyz),length(cardModel[1].xyz),length(cardModel[2].xyz));
        cardLocal=position*cardExtent;
        cardNormal=normal;
        cardUV=uv;
      `);
      shader.fragmentShader=varyings+`
        uniform sampler2D cardMasks,cardContact;
        uniform vec4 cardBounds;
        uniform vec3 cardSun;
        uniform float cardCentre;
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 sheet=vec2(cardLocal.x+.63*cardLocal.z,cardLocal.y-.79*cardLocal.z);
        vec4 pulp=texture2D(cardMasks,sheet*.87);
        vec4 detail=texture2D(cardMasks,mat2(.71,.71,-.71,.71)*sheet*2.4);
        float wash=(pulp.g-.5)*.18+(pulp.r-.5)*.29+(detail.r-.5)*.54;
        diffuseColor.rgb*=max(.5,1.+wash);
        ${surface==='profile'?`
          // Cut kraft core between two pale liners. Fade the wave before
          // it becomes subpixel, keeping the darker layer at a distance.
          float edge=abs(cardUV.y);
          float aa=clamp(fwidth(cardUV.y),.015,.48);
          float wave=.35*sin(6.283185*cardUV.x);
          float flute=1.-smoothstep(.06,.12+aa,abs(cardUV.y-wave));
          float ink=mix(flute,.22,smoothstep(.15,.55,fwidth(cardUV.x)));
          vec3 core=mix(vec3(.24,.105,.04),vec3(.95,.68,.39),ink);
          diffuseColor.rgb*=mix(core,vec3(1.),smoothstep(.43-aa,.48+aa,edge));
          diffuseColor.rgb*=1.-vec3(.15,.30,.45)*(1.-smoothstep(.01,.06+aa,abs(edge-.63)));
        ` : surface==='roll'?`
          float turn=cardLocal.y*.78+cardUV.x;
          float line=abs(fract(turn)-.5);
          float aa=clamp(fwidth(cardLocal.y)*.7,.002,.1);
          diffuseColor.rgb*=1.-vec3(.16,.28,.4)*(1.-smoothstep(.002,.006+aa,line))*(1.-smoothstep(.012,.08,aa));
        `:''}
        ${cut?`
          vec3 n=abs(cardNormal);
          vec3 inset=cardExtent*.5-abs(cardLocal)+n*100.;
          float edge=min(min(inset.x,inset.y),inset.z);
          float aa=clamp(fwidth(edge),.001,.12);
          float rim=1.-smoothstep(.006,.019+aa,edge);
          float inner=1.-smoothstep(.019,.032+aa,edge);
          float thickness=dot(n,cardExtent);
          float narrow=1.-smoothstep(.12,.28,min(min(inset.x,inset.y),inset.z)*2.);
          float phase=dot(cardLocal,vec3(176.));
          float stripe=sin(phase)*(1.-smoothstep(.2,3.14,fwidth(phase)));
          float rib=(pulp.a-.5)*.48+.14*stripe;
          diffuseColor.rgb*=1.+.14*inner;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.57,.34)+rib*.46,rim*.9);
          diffuseColor.rgb*=1.+narrow*step(.18,thickness)*rib*.4;
        `:''}
      `).replace('#include <opaque_fragment>',`
        float level=max(0.,cardPos.y-cardBounds.w);
        vec2 plan=cardPos.xz-vec2(0.,cardCentre);
        vec2 margin=cardBounds.xy-abs(plan);
        float wall=max(0.,min(margin.x,margin.y));
        float shade=texture2D(cardContact,.5+.5*plan/cardBounds.xy).r;
        float contact=shade*.87*exp(-level*1.93);
        float corner=.32*exp(-wall*1.1-level*.74);
        float ceiling=.16*smoothstep(cardBounds.z*.55,cardBounds.z,cardPos.y);
        outgoingLight*=vec3(1.)-vec3(.82,.93,1.)*min(.79,contact+corner+ceiling);
        if(cardSun.x>0.){
          float along=(cardSun.y>.9?11.:cardBounds.x)-cardPos.x;
          float pane=abs(fract((plan.y+cardBounds.y-along*.42)/cardSun.x)-.5)*cardSun.x;
          float ray=1.-smoothstep(.64,1.46,pane);
          ray*=.64+.36*smoothstep(.035,.18,pane);
          float projected=along*.9+level;
          ray*=smoothstep(2.,6.,projected)*(1.-smoothstep(14.,19.,projected));
          outgoingLight*=1.+cardSun.y*cardSun.z*ray*vec3(.94,.81,.55);
        }
        #include <opaque_fragment>
      `);
    };
    return mat;
  }
}
