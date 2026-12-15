import * as THREE from 'three';
import { HOUSE_CLASSES } from '@/world/houseLibrary';

/**
 * ONE material for every house in the city. Per-vertex class id (`cls`) selects the row of small
 * uniform tables (mask strengths, bump channel/depth, gloss variation, ...), so a chunk's houses
 * merge into a single draw call. Three shared 512px maps give all the surface detail:
 *   packed_RGBA_shared_masks.png (fibres / wash), wp_wear_mask_512.png (dirt, chips, grain, tiles),
 *   wp_relief_512.png (stucco / ashlar / boards height + gloss variation).
 * Lighting follows the papercraft technique of xikhar/papercraft (MIT): wrapped terminator,
 * back-lit translucency, dead-matte specular.
 */

interface ClassCfg {
  roughness: number;
  shared: Record<string, number>;
  wear: Record<string, number>;
  chipRevealHex?: string;
  look: { rv: number; streak: number; damp: number; blotch: number; bump: { map: string; depth: number } };
}
export interface HouseMaterialsJson {
  classes: Record<string, ClassCfg>;
  papercraft?: { wrap: number; trans: number; transTint: string; specular: number };
}

const BUMP_CH: Record<string, number> = { none: 0, R: 1, G: 2, B: 3, wearA: 4 };
const N = HOUSE_CLASSES.length;

function paperLightsChunk(): string {
  let c = THREE.ShaderChunk.lights_physical_pars_fragment;
  const A = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const B = 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );';
  const D = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  if (!c.includes(A) || !c.includes(B) || !c.includes(D)) {
    console.warn('[houses] three lighting chunk changed; paper lighting disabled');
    return c;
  }
  c = c.replace(A, 'float nlRaw = dot( geometryNormal, directLight.direction ); float dotNL = saturate( ( nlRaw + uPaperWrap ) / ( 1.0 + uPaperWrap ) );');
  c = c.replace(B, B.replace(';', ' * uPaperSpec;'));
  c = c.replace(D, D + '\n\treflectedLight.directDiffuse += saturate( ( -nlRaw + 0.1 ) / 1.1 ) * uPaperTrans * uPaperTransTint * directLight.color * BRDF_Lambert( material.diffuseColor );');
  return 'uniform float uPaperWrap; uniform float uPaperTrans; uniform vec3 uPaperTransTint; uniform float uPaperSpec;\n' + c;
}

export interface HouseMaskTextures {
  shared: THREE.Texture;
  wear: THREE.Texture;
  relief: THREE.Texture;
}

export function loadHouseMasks(): HouseMaskTextures {
  const tl = new THREE.TextureLoader();
  const mk = (url: string) => {
    const t = tl.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace; // linear data
    t.anisotropy = 4;
    return t;
  };
  return {
    shared: mk('/textures/packed_RGBA_shared_masks.png'),
    wear: mk('/textures/wp_wear_mask_512.png'),
    relief: mk('/textures/wp_relief_512.png'),
  };
}

export function createHouseMaterial(cfg: HouseMaterialsJson, masks: HouseMaskTextures): THREE.MeshStandardMaterial {
  const sh: THREE.Vector3[] = [];
  const we: THREE.Vector4[] = [];
  const lk: THREE.Vector4[] = [];
  const bp: THREE.Vector2[] = [];
  const chip: THREE.Vector3[] = [];
  const rough: number[] = [];
  for (const name of HOUSE_CLASSES) {
    const c = cfg.classes[name];
    sh.push(new THREE.Vector3(c?.shared.R ?? 0, c?.shared.G ?? 0, c?.shared.B ?? 0));
    we.push(new THREE.Vector4(c?.wear.R ?? 0, c?.wear.G ?? 0, c?.wear.B ?? 0, c?.wear.A ?? 0));
    lk.push(new THREE.Vector4(c?.look.rv ?? 0, c?.look.streak ?? 0, c?.look.damp ?? 0, c?.look.blotch ?? 0));
    bp.push(new THREE.Vector2(c?.look.bump.depth ?? 0, BUMP_CH[c?.look.bump.map ?? 'none'] ?? 0));
    const cc = new THREE.Color(c?.chipRevealHex ?? '#F3EBD9');
    chip.push(new THREE.Vector3(cc.r, cc.g, cc.b));
    rough.push(name === 'metal' ? 0.55 : 0.9); // dead-matte cardstock (papercraft)
  }
  const pc = cfg.papercraft ?? { wrap: 0.3, trans: 0.3, transTint: '#FFB070', specular: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const motion = new THREE.Vector4(10,0,0,-1);
  const assemblyClock={value:0};
  mat.userData.assemblyClock=assemblyClock;
  const evening={value:0};
  mat.userData.evening=evening;
  // The axis points away from the viewer in the city's east/north frame.
  const away={value:new THREE.Vector2(0,1)};
  mat.userData.away=away;
  const storyFold={value:0};
  mat.userData.storyFold=storyFold;
  const motionGLSL=`
    attribute float hy,assembledAt;
    attribute vec3 pop;
    attribute vec4 travel;
    uniform vec4 wpMotion;
    uniform float assemblyClock, wpStory;
    mat2 wpPage(){
      float angle=-(travel.w+125.)*wpStory*1.35;
      return mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    }
    uniform vec2 wpAway;
    // xy is the fold normal. z is signed reach, w is the eave above the base.
    attribute vec4 crease;
    float wpSpread=0.;
    float wpLift=1.;
    vec4 wpPose(){
      float elapsed=assemblyClock-assembledAt;
      if(elapsed>3.1 && wpMotion.x>4.35)return vec4(1.,0.,0.,0.);
      vec3 rnd=fract(vec3(pop.z)*vec3(73.461,101.373,37.737));
      float age=elapsed;
      if(wpMotion.w<0.)age=min(age,wpMotion.x-min(1.34,distance(pop.xy,wpMotion.yz)*.009));
      float t=clamp((age-.05-.84*rnd.x)/(1.46+.47*rnd.y),0.,1.);
      if(t>=1. && wpMotion.w>=0. && abs(pop.z-wpMotion.w)<.000003){
        float u=clamp(wpMotion.x/1.03,0.,1.);
        t=1.-.85*smoothstep(0.,.32,u)*(1.-smoothstep(.32,1.,u));
      }
      if(t>=1.)return vec4(1.,0.,0.,0.);
      vec2 axis=crease.xy/16384.;
      float limit=length(axis);
      axis=limit<.001?wpAway:axis/limit;
      bool roof=crease.w>0.;
      float phase=.5+.5*dot(axis,vec2(cos(6.28*rnd.y),sin(6.28*rnd.y)));
      float lag=roof?.42:.06+.21*phase;
      float f=smoothstep(lag,lag+(roof?.54:.49),t);
      float bend=(roof?1.32*limit:1.55)*(1.-f)-.061*sin(PI*f)*f;
      if(crease.w<0.)bend=0.;
      // Floor plates stack from the ground while the lid swings over the walls.
      if(crease.w!=0.)wpLift=smoothstep(.12,.69,t);
      wpSpread=sin(PI*smoothstep(.28,.92,t))*.14;
      float scale=smoothstep(.0,.14,t);
      return vec4(scale,bend,axis);
    }
    vec3 wpTurn(vec3 p,vec4 pose){
      float c=cos(pose.y),s=sin(pose.y),f=dot(p.xy,pose.zw);
      return vec3(p.xy+pose.zw*((c-1.)*f+s*p.z),c*p.z-s*f);
    }
  `;
  const foldVertex=`#include <begin_vertex>
    vec4 pose=wpPose();
    if(pose.x!=1. || pose.y!=0. || wpSpread>0. || wpLift<1.){
      vec2 pivot=pop.xy-vec2(modelMatrix[3].x,-modelMatrix[3].z);
      vec3 rest=vec3(position.xy-pivot,hy);
      float hinge=crease.w<0.?hy:max(crease.w/64.,0.);
      vec3 arm=vec3(pose.zw*(crease.z/64.),hy-hinge);
      vec3 folded=rest+wpTurn(arm,pose)-arm;
      folded.z-=hinge*(1.-wpLift);
      // A small opening between the card layers shows their birch cut edges.
      vec3 separation=travel.xyz/16.;
      separation.xy+=wpAway*separation.z*.21;
      transformed+=pose.x*(folded+separation*wpSpread)-rest;
    }
    if(wpStory>0. && (travel.w==-126. || travel.w==-124.)){
      vec2 hinge=vec2(-118.73735,-41.9655)+vec2(.085818,.996311)*13.4*(travel.w+125.);
      hinge-=vec2(modelMatrix[3].x,-modelMatrix[3].z);
      transformed.xy=hinge+wpPage()*(transformed.xy-hinge);
    }`;
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  depth.onBeforeCompile=shader=>{
    shader.uniforms.wpMotion={value:motion};
    shader.uniforms.wpStory=storyFold;
    shader.uniforms.assemblyClock=assemblyClock;
    shader.uniforms.wpAway=away;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+motionGLSL)
      .replace('#include <begin_vertex>',foldVertex);
  };
  mat.userData.depth=depth;
  mat.userData.motion=motion;
  mat.userData.masks=masks;
  const PAPER = paperLightsChunk();

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      wpStory:storyFold, assemblyClock, wpAway:away, wpMotion: {value:motion}, wpEvening: evening,
      wpShared: { value: masks.shared },
      wpWear: { value: masks.wear },
      wpRelief: { value: masks.relief },
      wpSh: { value: sh },
      wpWe: { value: we },
      wpLook: { value: lk },
      wpBump: { value: bp },
      wpChip: { value: chip },
      wpRough: { value: rough },
      uPaperWrap: { value: pc.wrap },
      uPaperTrans: { value: pc.trans },
      uPaperTransTint: { value: new THREE.Color(pc.transTint) },
      uPaperSpec: { value: pc.specular },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float cls;'+motionGLSL+'\nvarying vec2 vWpUv; varying float vWpCls; varying float vWpY, vWpHouse;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=wpTurn(objectNormal,wpPose()); if(wpStory>0. && (travel.w==-126. || travel.w==-124.))objectNormal.xy=wpPage()*objectNormal.xy;')
      .replace('#include <begin_vertex>', foldVertex+'\nvWpUv = uv; vWpCls = cls; vWpY = hy; vWpHouse=pop.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', PAPER)
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWpUv; varying float vWpCls; varying float vWpY, vWpHouse;
uniform vec4 wpMotion;
uniform float wpEvening; uniform sampler2D wpShared; uniform sampler2D wpWear; uniform sampler2D wpRelief;
uniform vec3 wpSh[${N}]; uniform vec4 wpWe[${N}]; uniform vec4 wpLook[${N}]; uniform vec2 wpBump[${N}];
uniform vec3 wpChip[${N}]; uniform float wpRough[${N}];
float wpHeight(vec2 uv, int ch) {
  float value=0.5;
  if (ch == 1) value= 0.6 * texture2D(wpRelief, uv).r + 0.4 * texture2D(wpRelief, uv * 0.31 + vec2(0.17, 0.43)).r;
  if (ch == 2) value=texture2D(wpRelief, uv).g;
  if (ch == 3) value=texture2D(wpRelief, uv).b;
  if (ch == 4) value=texture2D(wpWear, uv).a;
  return value;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int ci = int(vWpCls + 0.5);
        {
          vec3 sh = wpSh[ci]; vec4 we = wpWe[ci]; vec4 lk = wpLook[ci];
          vec2 uvA = vWpUv;
          vec4 s = texture2D(wpShared, uvA);
          vec4 w = texture2D(wpWear, uvA);
          vec4 rl = texture2D(wpRelief, uvA);
          vec2 uvB = vec2(uvA.y * 0.37 + 0.31, -uvA.x * 0.37 + 0.11);
          vec4 wB = texture2D(wpWear, uvB);
          vec4 sB = texture2D(wpShared, uvB * 1.43);
          vec3 c = diffuseColor.rgb;
          c *= 1.0 + (s.r - 0.5) * sh.x * 2.0 + (s.g - 0.5) * sh.y * 2.0;
          c *= 1.0 + (texture2D(wpShared, uvA * 3.1).r - 0.5) * 0.30;          // cardstock tooth
          c *= 1.0 - (w.r - 0.5) * we.x * 2.0;                                 // dirt / damp
          c *= 1.0 + (w.b - 0.5) * we.z * 2.0;                                 // plaster grain
          c *= 1.0 + (w.a - 0.5) * we.w * 2.0;                                 // roof tile cadence
          float blot = (wB.r - 0.5) + (sB.g - 0.5) * 0.8;                      // big patches, never one scale
          c *= 1.0 + blot * 0.26 * lk.w;
          c = mix(c, c * vec3(1.05, 1.0, 0.90), clamp(blot * 1.6 * lk.w + 0.5, 0.0, 1.0) * 0.32);
          c *= 1.0 + (rl.r - 0.5) * 0.22 * step(0.5, lk.w) * step(abs(wpBump[ci].y - 1.0), 0.5);
          float streak = texture2D(wpWear, vec2(uvA.x * 2.3 + wB.g * 0.3, uvA.y * 0.11)).r;
          c *= 1.0 - smoothstep(0.52, 0.85, streak) * 0.26 * lk.y;              // rain streaks
          float damp = (1.0 - smoothstep(0.1, 1.5 + (w.r - 0.5) * 1.2, vWpY)) * lk.z;
          c = mix(c, c * vec3(0.78, 0.82, 0.76), damp * 0.7);                  // rising damp
          c = mix(c, wpChip[ci], clamp(w.g * we.y * 3.0, 0.0, 0.85));          // scratches / chips
          float fibre=texture2D(wpShared,uvA*4.2).r-.5;
          float nearCard=1.-smoothstep(.009,.051,max(fwidth(uvA.x),fwidth(uvA.y)));
          float pulp=fract(52.982*fract(dot(floor(uvA*185.),vec2(.06711,.00583))))-.5;
          if(ci==2){
            vec2 tile=uvA*vec2(17.,11.5);
            float fade=1.-smoothstep(.12,.65,max(fwidth(tile.x),fwidth(tile.y)));
            float flute=.5+.5*cos(tile.x*6.283+w.b*.58);
            tile.y+=.135*flute;
            float seam=smoothstep(.79,.98,fract(tile.y));
            float tint=fract(52.982*fract(dot(floor(tile),vec2(.06711,.00583))))-.5;
            c*=.98+fade*(.21*flute-.34*seam-.096*sin(tile.x*6.283)+.21*tint);
          } else if(ci==7 || ci==1 || ci==9){
            float rings=uvA.y*85.+sin(uvA.x*4.+w.b*1.9)*2.8+1.6*rl.r;
            float veneer=sin(rings)+.45*sin(rings*2.8+uvA.x*7.);
            float ply=smoothstep(.82,.99,cos(uvA.y*268.));
            c=mix(c,vec3(.89,.68,.414),.24)*(.984+nearCard*(.073*veneer-.09*ply));
          } else if(ci==0){
            c=mix(c,vec3(.94,.82,.59),.075);
            c*=1.+.054*(w.b-.5)+.07*nearCard*sin(uvA.y*141.+sB.g*3.)*fibre;
          } else if(ci==5){
            c*=.88+.24*smoothstep(.15,.83,sB.g);
          }
          diffuseColor.rgb=c*(1.+fibre*.39+nearCard*.12*pulp);
        }`
      )
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(abs(vWpCls-5.)<.1) {
          float glow=smoothstep(.03,.52,wpEvening-.4*vWpHouse);
          if(wpMotion.w>=0. && abs(vWpHouse-wpMotion.w)<.000003){
            float beat=wpMotion.x-.04*min(10.,max(0.,vWpY));
            glow+=smoothstep(.2,.48,beat)*(1.-smoothstep(.95,1.58,beat));
          }
          totalEmissiveRadiance+=glow*vec3(1.2,.53,.13)*(.69+.27*cos(26.*vWpHouse+vWpY*.875));
        } `)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = max(roughnessFactor, wpRough[ci]);
        roughnessFactor = clamp(roughnessFactor + (texture2D(wpRelief, vWpUv * 0.5).a - 0.5) * 0.3 * wpLook[ci].x, 0.04, 1.0);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec2 bpv = wpBump[ci];
          float hgt = (bpv.y > 0.5 ? bpv.x * wpHeight(vWpUv, int(bpv.y + 0.5)) : 0.0) + 0.004 * texture2D(wpShared, vWpUv * 3.1).r;
          vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec2 dh = vec2(dFdx(hgt), dFdy(hgt));
          vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
          if(abs(det)>1e-10) normal = normalize(normal - grad / abs(det));
        }`
      );
  };
  mat.customProgramCacheKey = () => 'wp-app-plywood-v3';
  return mat;
}
