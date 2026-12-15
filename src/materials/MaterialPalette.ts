import { squareLamps } from '@/world/squareLamps';
import * as THREE from 'three';

export type WanderMaterialClass =
  | 'painted_paper'
  | 'cardboard_edge'
  | 'light_wood'
  | 'terracotta_paper'
  | 'terrain_paper';

export interface WanderMaterialParameters {
  materialClass: WanderMaterialClass;
  baseHex: string;
  baseRoughness: number;
  paperFibersStrength: number;
  washStrength: number;
  roughnessVariation: number;
  edgeCorrugationStrength: number;
  maskUvScale: number;
}

/**
 * V3 Alcobaça handmade paper, cardboard & light-wood palette.
 * Multiple distinct wall pigments (cream, pale yellow/ochre, dusty pink, pale slate-blue)
 * share the EXACT SAME 512px packed RGBA imperfection mask.
 */
export const PALETTE_HEX: Record<string, string> = {
  // Paper & facade pigments (Alcobaça V3 palette)
  paper_base: '#E9D9BD',
  lime_white: '#F4EFE4',
  ivory_light: '#F6EFE1',
  ivory_warm: '#F1E9D9',
  sandstone_pale: '#EAE0CC',
  sandstone_warm: '#DFD0B5',
  ochre_soft: '#E7C88B',
  cream_paper: '#F4ECDC',
  terracotta_pink: '#DDA596',
  pale_blue: '#AEBEC6',

  // Terracotta & clay roofs
  terracotta_classic: '#C66D4B',
  terracotta_warm: '#BF7355',
  terracotta_deep: '#A55B40',
  clay_muted: '#B67258',

  // Cut-wood laminae & corrugated cardboard cut edges
  wood_ply_edge: '#CFA97A',
  wood_ply_inner: '#E5CFA8',
  wood_groove: '#A88961',
  cardboard_core: '#C49D6E',

  // Architectural trim & shutters
  window_glass: '#6B828E',
  window_frame: '#F2E9D8',
  shutter_blue: '#6D8899',
  shutter_sage: '#738A72',
  door_sage: '#5E745F',
  door_wood: '#7E5E43',
  balcony_iron: '#455A55',

  // Hero Landmarks — Mosteiro & Town Hall (Chalet de Oriol Pena)
  monastery_stone: '#EFE4CE',
  monastery_shadow: '#D5C2A1',
  monastery_step: '#E3D3B7',
  townhall_pink: '#D98E80',
  townhall_pink_shade: '#C97B6D',
  townhall_cream: '#F5EDE0',
  townhall_stone: '#DDD2BF',
  townhall_roof: '#C46244',
  townhall_spire: '#B9B3A8',

  // Foliage
  foliage_olive: '#7D8B68',
  foliage_sage: '#8C9B74',
  foliage_cypress: '#586A4D',
  foliage_bright: '#94A378',
  trunk_wood: '#86694D',

  // Traveler
  traveler_hat: '#cf793a',
  traveler_coat: '#f5d6aa',
  traveler_pack: '#ad5b2b',
  traveler_boots: '#724129',
  traveler_skin: '#ffb578',

  // UI / Ink
  ink: '#344851',
};

function createRoofTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 12;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = 230 + ((r * 7 + c * 13) % 22);
      ctx.fillStyle = `rgb(${shade},${shade - 6},${shade - 10})`;
      ctx.fillRect(c * cw + 1, r * rh + 1, cw - 1.5, rh - 1.5);
    }
    ctx.fillStyle = 'rgba(90, 50, 30, 0.16)';
    ctx.fillRect(0, r * rh, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialSystemStats {
  sharedMaskResolution: string;
  sharedMaskColorSpace: string;
  normalMapCount: number;
  cachedMaterialCount: number;
  shaderProgramClasses: number;
  sharedMasksEnabled: boolean;
}

/**
 * V3 Shared Procedural Material System:
 * - ONE globally shared 512x512 linear RGBA packed mask texture (`/textures/packed_RGBA_shared_masks.png`)
 *   R = paper fibers, G = hand-paint pigment wash, B = roughness breakup, A = cardboard edge corrugation.
 * - ZERO unique per-building textures and ZERO per-building normal maps.
 * - World-space deterministic UVs ensure no two houses share identical stain stamps, even after chunk baking.
 * - Live ON/OFF uniform (`uMaskEnabled`) for instant A/B verification in ?debug=true without recompiling shaders.
 */
export class SharedMaterialLibrary {
  readonly packedMasksTexture: THREE.Texture;
  readonly roofTexture: THREE.CanvasTexture;
  private cache = new Map<string, THREE.MeshStandardMaterial>();
  private sharedMaskEnabledUniform = { value: 1.0 };
  private shaderClassesUsed = new Set<WanderMaterialClass>();

  constructor() {
    // Load the single 512x512 packed RGBA mask as LINEAR data (NoColorSpace — never sRGB!)
    const loader = new THREE.TextureLoader();
    this.packedMasksTexture = loader.load('/textures/packed_RGBA_shared_masks.png');
    this.packedMasksTexture.colorSpace = THREE.NoColorSpace;
    this.packedMasksTexture.wrapS = THREE.RepeatWrapping;
    this.packedMasksTexture.wrapT = THREE.RepeatWrapping;
    this.packedMasksTexture.minFilter = THREE.LinearMipmapLinearFilter;
    this.packedMasksTexture.magFilter = THREE.LinearFilter;
    this.packedMasksTexture.anisotropy = 4;

    this.roofTexture = createRoofTileTexture();
  }

  setSharedMasksEnabled(enabled: boolean): void {
    this.sharedMaskEnabledUniform.value = enabled ? 1.0 : 0.0;
  }

  isSharedMasksEnabled(): boolean {
    return this.sharedMaskEnabledUniform.value > 0.5;
  }

  getStats(): MaterialSystemStats {
    return {
      sharedMaskResolution: '512x512 RGBA8 (~1.33 MiB w/ mips)',
      sharedMaskColorSpace: 'Linear (NoColorSpace)',
      normalMapCount: 0,
      cachedMaterialCount: this.cache.size,
      shaderProgramClasses: this.shaderClassesUsed.size,
      sharedMasksEnabled: this.isSharedMasksEnabled(),
    };
  }

  /**
   * Injects lightweight single-sample RGBA packed-mask blending into MeshStandardMaterial.
   * Uses a stable customProgramCacheKey per materialClass so Three.js compiles at most 4 programs!
   */
  private applySharedPackedMaskShader(
    mat: THREE.MeshStandardMaterial,
    params: WanderMaterialParameters,
    bindSpace = false
  ): void {
    this.shaderClassesUsed.add(params.materialClass);
    const isCardboardEdge = params.materialClass === 'cardboard_edge';
    const isTerrainPaper = params.materialClass === 'terrain_paper';

    mat.customProgramCacheKey = () => `wp_v3_${params.materialClass}${bindSpace?'_bind':''}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPackedMasks = { value: this.packedMasksTexture };
      shader.uniforms.uMaskEnabled = this.sharedMaskEnabledUniform;
      shader.uniforms.uFiberStrength = { value: params.paperFibersStrength };
      shader.uniforms.uWashStrength = { value: params.washStrength };
      shader.uniforms.uRoughnessVar = { value: params.roughnessVariation };
      shader.uniforms.uCorrugationStrength = {
        value: params.edgeCorrugationStrength,
      };
      shader.uniforms.uMaskUvScale = { value: params.maskUvScale };

      // Pass world-space position & terrain UV from vertex shader for deterministic UVs + border feather
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWpLocalPos;
          ${isTerrainPaper ? 'varying vec2 vWpTerrainUv;' : ''}`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vWpLocalPos = ${bindSpace
            ? 'vec3(position.x,position.z + .42*position.y,.66*position.y)'
            : '(modelMatrix * vec4(transformed, 1.0)).xyz'};
          ${isTerrainPaper ? 'vWpLocalPos.y=position.z;' : ''}
          ${isTerrainPaper ? 'vWpTerrainUv = uv;' : ''}`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uPackedMasks;
          uniform float uMaskEnabled;
          uniform float uFiberStrength;
          uniform float uWashStrength;
          uniform float uRoughnessVar;
          uniform float uCorrugationStrength;
          uniform float uMaskUvScale;
          varying vec3 vWpLocalPos;
          ${isTerrainPaper ? 'varying vec2 vWpTerrainUv;' : ''}`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          ${
            isTerrainPaper
              ? `// True horizontal planar UV sampling (vWpLocalPos.xz) eliminates diagonal stretching!
                 vec2 wpTerrainUv1 = vWpLocalPos.xz * 0.024;
                 vec2 wpTerrainUv2 = mat2(0.8, -0.6, 0.6, 0.8) * vWpLocalPos.xz * 0.061;
                 vec4 wpMask = texture2D(uPackedMasks, wpTerrainUv1);
                 vec4 wpMaskDetail = texture2D(uPackedMasks, wpTerrainUv2);
                 // Valley parchment (#EDE0C6) -> gentle sage-olive hillside (#9DA781)
                 float wpSlopeT = smoothstep(4.0, 48.0, vWpLocalPos.y);
                 vec3 wpValleyColor = vec3(.87,.725,.51);
                 vec3 wpHillColor = vec3(.46,.51,.245);
                 diffuseColor.rgb = mix(wpValleyColor, wpHillColor, wpSlopeT);
                 if (uMaskEnabled > 0.5) {
                   float wpFibers = ((wpMask.r + wpMaskDetail.r) * 0.5 - 0.5) * uFiberStrength;
                   float wpWash = ((wpMask.g * 0.7 + wpMaskDetail.g * 0.3) - 0.5) * uWashStrength;
                   diffuseColor.rgb *= (1.0 + wpFibers + wpWash);
                 }
                 // Crisp stepped 4.5m layered-paper contour bands with cardboard cut-edge shadow
                 float wpStepHeight = 4.5;
                 float wpBand = floor(vWpLocalPos.y / wpStepHeight);
                 float wpFrac = fract(vWpLocalPos.y / wpStepHeight);
                 float wpRiser = smoothstep(0.90, 0.99, wpFrac)*smoothstep(.15,1.2,abs(vWpLocalPos.y));
                 vec3 wpCardboardEdge = vec3(.32,.16,.065);
                 diffuseColor.rgb *= (0.96 + 0.04 * mod(wpBand, 2.0));
                 diffuseColor.rgb = mix(diffuseColor.rgb, wpCardboardEdge, wpRiser * .56);
                 float wpFade = smoothstep(0.0, 0.09, vWpTerrainUv.x) * smoothstep(0.0, 0.09, 1.0 - vWpTerrainUv.x) * smoothstep(0.0, 0.09, vWpTerrainUv.y) * smoothstep(0.0, 0.09, 1.0 - vWpTerrainUv.y);
                 diffuseColor.a *= wpFade;`
              : `vec2 wpMaskUv = vec2(vWpLocalPos.x + vWpLocalPos.z, vWpLocalPos.y) * uMaskUvScale;
                 vec4 wpMask = texture2D(uPackedMasks, wpMaskUv);
                 if (uMaskEnabled > 0.5) {
                   float wpFibers = (wpMask.r - 0.5) * uFiberStrength;
                   float wpWash = (wpMask.g - 0.5) * uWashStrength;
                   diffuseColor.rgb *= (1.0 + wpFibers + wpWash);
                   ${
                     isCardboardEdge
                       ? `float wpRib = (wpMask.a - 0.5) * uCorrugationStrength;
                          diffuseColor.rgb *= (1.0 + wpRib);`
                       : ''
                   }
                 }`
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          if (uMaskEnabled > 0.5) {
            roughnessFactor = clamp(roughnessFactor + (wpMask.b - 0.5) * uRoughnessVar, 0.78, 1.0);
          }`
        );
    };
  }

  getTerrainPaperMaterial(): THREE.MeshStandardMaterial {
    const key = 'terrain:paper_base';
    const existing = this.cache.get(key);
    if (existing) return existing;

    const hex = PALETTE_HEX.paper_base;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.94,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    this.applySharedPackedMaskShader(mat, {
      materialClass: 'terrain_paper',
      baseHex: hex,
      baseRoughness: 0.94,
      paperFibersStrength: 0.14,
      washStrength: 0.18,
      roughnessVariation: 0.12,
      edgeCorrugationStrength: 0.0,
      maskUvScale: 0.04,
    });
    this.cache.set(key, mat);
    return mat;
  }

  getFacadeMaterial(colorKey: string): THREE.MeshStandardMaterial {
    const key = `facade:${colorKey}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const hex = PALETTE_HEX[colorKey] ?? PALETTE_HEX.ivory_warm;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.91,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.applySharedPackedMaskShader(mat, {
      materialClass: 'painted_paper',
      baseHex: hex,
      baseRoughness: 0.91,
      paperFibersStrength: 0.16,
      washStrength: 0.22,
      roughnessVariation: 0.14,
      edgeCorrugationStrength: 0.0,
      maskUvScale: 0.095,
    });
    this.cache.set(key, mat);
    return mat;
  }

  getCardboardEdgeMaterial(colorKey = 'cardboard_core'): THREE.MeshStandardMaterial {
    const key = `cardboard:${colorKey}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const hex = PALETTE_HEX[colorKey] ?? PALETTE_HEX.cardboard_core;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.94,
      metalness: 0.0,
    });
    this.applySharedPackedMaskShader(mat, {
      materialClass: 'cardboard_edge',
      baseHex: hex,
      baseRoughness: 0.94,
      paperFibersStrength: 0.14,
      washStrength: 0.16,
      roughnessVariation: 0.12,
      edgeCorrugationStrength: 0.42, // Channel A corrugation selectively on exposed edges!
      maskUvScale: 0.35,
    });
    this.cache.set(key, mat);
    return mat;
  }

  getLightWoodMaterial(colorKey = 'wood_ply_inner'): THREE.MeshStandardMaterial {
    const key = `wood:${colorKey}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const hex = PALETTE_HEX[colorKey] ?? PALETTE_HEX.wood_ply_inner;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.88,
      metalness: 0.0,
    });
    this.applySharedPackedMaskShader(mat, {
      materialClass: 'light_wood',
      baseHex: hex,
      baseRoughness: 0.88,
      paperFibersStrength: 0.18,
      washStrength: 0.14,
      roughnessVariation: 0.12,
      edgeCorrugationStrength: 0.0,
      maskUvScale: 0.16,
    });
    this.cache.set(key, mat);
    return mat;
  }

  getRoofMaterial(colorKey: string): THREE.MeshStandardMaterial {
    const key = `roof:${colorKey}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const hex = PALETTE_HEX[colorKey] ?? PALETTE_HEX.terracotta_classic;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      map: this.roofTexture,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.applySharedPackedMaskShader(mat, {
      materialClass: 'terracotta_paper',
      baseHex: hex,
      baseRoughness: 0.88,
      paperFibersStrength: 0.14,
      washStrength: 0.24,
      roughnessVariation: 0.14,
      edgeCorrugationStrength: 0.0,
      maskUvScale: 0.085,
    });
    this.cache.set(key, mat);
    return mat;
  }

  // Project paper grain in bind space so it stays on the cutouts as they move.
  getTravelerMaterial(){
    const key='traveler:paper';
    const cached=this.cache.get(key);
    if(cached)return cached;
    const mat=new THREE.MeshStandardMaterial({
      vertexColors:true,side:THREE.DoubleSide,roughness:.94,flatShading:true
    });
    this.applySharedPackedMaskShader(mat,{
      materialClass:'painted_paper',baseHex:'#ffffff',baseRoughness:.94,
      paperFibersStrength:.38,washStrength:.28,roughnessVariation:.08,
      edgeCorrugationStrength:0,maskUvScale:1.75
    },true);
    this.cache.set(key,mat);
    return mat;
  }

  getFlatMaterial(
    colorKey: string,
    roughness = 0.9,
    doubleSide = false
  ): THREE.MeshStandardMaterial {
    const key = `flat:${colorKey}:${roughness}:${doubleSide}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const hex = PALETTE_HEX[colorKey] ?? colorKey;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness,
      metalness: 0.0,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    this.cache.set(key, mat);
    return mat;
  }

  readonly evening={value:0};

  // One uniform and a small set of inexpensive falloffs replace eight point lights.
  private lampWash(shader:THREE.WebGLProgramParametersWithUniforms,pos:string){
    shader.uniforms.uTwilight=this.evening;
    shader.uniforms.uLanterns={value:squareLamps.map(([x,y])=>new THREE.Vector2(x,y))};
    shader.fragmentShader='uniform float uTwilight; uniform vec2 uLanterns['+squareLamps.length+'];\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec2 localXY=${pos};
        if(uTwilight>.01 && distance(localXY,vec2(-170.,0.))<106.){
          float pool=0.;
          for(int i=0;i<${squareLamps.length};i++){
            vec2 d=localXY-uLanterns[i];
            float r=max(0.,1.-dot(d,d)*.012);
            pool+=r*r*r;
          }
          totalEmissiveRadiance+=vec3(.39,.166,.024)*pool*uTwilight;
        }`);
  }
  private green?:THREE.Texture;
  private shade?:THREE.Texture;
  addGroundShade() {
    this.green=new THREE.TextureLoader().load('/city-data/alcobaca/landscape.webp');
    this.shade=new THREE.TextureLoader().load('/city-data/alcobaca/shade.png');
    const mat=this.getTerrainPaperMaterial();
    const patch=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=> 'paper-urban';
    mat.onBeforeCompile=(shader,renderer)=>{
      patch.call(mat,shader,renderer);
      shader.uniforms.uShade={value:this.shade};
      this.lampWash(shader,'vec2(vWpLocalPos.x,-vWpLocalPos.z)');
      shader.uniforms.uGreen={value:this.green};
      shader.fragmentShader='uniform sampler2D uGreen,uShade;\n'+shader.fragmentShader.replace(
        'diffuseColor.a *= wpFade;',
        `vec3 cover=texture2D(uShade,vWpTerrainUv).rgb;
         vec3 landscape=texture2D(uGreen,vWpTerrainUv).rgb;
         float vegetation=landscape.r;
         float edge=smoothstep(.35,.63,vegetation+.14*(wpMaskDetail.r-.5));
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.44,.155),max(cover.g*.78,edge*.76));
         diffuseColor.rgb*=1.-.17*smoothstep(.19,.42,vegetation)*(1.-edge);
         float bank=smoothstep(.33,.56,landscape.b);
         float garden=smoothstep(.34,.55,landscape.g);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.43,.134),garden*.76);
         diffuseColor.rgb*=1.-.19*smoothstep(.1,.34,landscape.g)*(1.-garden);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.365,.391),max(cover.b*.65,bank));
         diffuseColor.rgb+=bank*.05*sin(vWpLocalPos.z*2.+3.*sin(vWpLocalPos.x*1.1));
         vec2 p=vWpLocalPos.xz;
         // Cut limestone cards on the valley floor around Praça 25 de Abril.
         vec2 sq=p-vec2(-161.,35.);
         float plaza=(1.-smoothstep(68.,124.,length(sq)))*(1.-max(max(cover.b,bank),edge));
         vec2 slabs=mat2(.996,.09,-.09,.996)*sq*vec2(.73,1.3);
         slabs.x+=.5*mod(floor(slabs.y),2.);
         vec2 joints=abs(fract(slabs)-.5);
         float seam=smoothstep(.435,.49,max(joints.x,joints.y));
         float tint=fract(52.982*fract(dot(floor(slabs),vec2(.06711,.00583))));
         float near=1.-smoothstep(.13,.5,fwidth(p.y)+fwidth(p.x));
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.764,.615,.436)*(.96+near*(.14*tint-.24*seam)+.12*smoothstep(.472,.5,max(abs(fract(slabs.x*.082)-.5),abs(fract(slabs.y*.046)-.5)))),plaza);
         // Pale inlaid bands follow the diagonal axes through the forecourt.
         vec2 axis=mat2(.782,-.623,.623,.782)*(p-vec2(-161.,61.));
         float band=1.-smoothstep(.34,.66,min(abs(mod(axis.x+9.,18.)-9.),abs(axis.y)));
         float apron=1.-smoothstep(12.,13.,abs(p.x+.075*p.y+125.));
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.812,.608)*(.96+near*(.12*tint-.17*seam)),plaza*max(.78*band,apron));
         float rings=sin(p.x*.62+sin(p.y*.35)*2.+wpMask.r*2.5);
         float tooth=texture2D(uPackedMasks,p*.73).r-.5;
         float ply=cos(113.*wpFrac);
         float birch=sin(5.*p.y+3.*sin(p.x*.31)+wpMask.g*5.);
         float corrugation=cos(p.x*7.+p.y*6.);
         diffuseColor.rgb*=1.+tooth*.52+.061*rings+.23*wpRiser*ply+near*(.032*birch+.115*wpRiser*corrugation);
         diffuseColor.rgb*=mix(1.,cover.r,.54); diffuseColor.a *= wpFade;`);
    };
    mat.needsUpdate=true;
  }
  groundInlayMaterial(){
    const mat=new THREE.MeshLambertMaterial({polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uShade={value:this.shade};
      shader.uniforms.uPaper={value:this.packedMasksTexture};
      this.lampWash(shader,'plot.xy');
      shader.vertexShader='attribute float finish; varying vec3 plot;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nplot=vec3(position.xy,finish);');
      shader.fragmentShader='uniform sampler2D uShade,uPaper; varying vec3 plot;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        vec2 p=plot.xy;
        float px=max(fwidth(p.x),fwidth(p.y));
        float close=1.-smoothstep(.045,.31,px);
        vec2 fibre=texture2D(uPaper,p*.54).rg-.5;
        float fleck=texture2D(uPaper,p*2.7).r-.5;
        float patchTone=texture2D(uPaper,p*.038).r-.5;
        vec3 paper;
        if(plot.z<1.5){
          // Limestone blocks and darker seams, with the original kraft road edge exposed.
          vec2 uv=mat2(.94,.341,-.341,.94)*p*vec2(1.85,2.94);
          uv.x+=.5*mod(floor(uv.y),2.);
          float tile=fract(52.982*fract(dot(floor(uv),vec2(.06711,.00583))))-.5;
          vec2 q=abs(fract(uv+fibre*.035)-.5);
          float seam=smoothstep(.429,.496,max(q.x,q.y));
          paper=vec3(.642,.566,.464)*(.965+close*(.16*tile-.29*seam));
        }else if(plot.z<4.5){
          vec3 green=plot.z<2.5?vec3(.217,.356,.108):vec3(.346,.445,.159);
          float row=p.x*.76+p.y*.65;
          if(plot.z>3.5)green=mix(vec3(.439,.441,.16),vec3(.29,.374,.117),
            smoothstep(.16,.42,abs(fract(row*.16)-.5)));
          float cut=sin(row*1.6+fibre.y*1.7);
          paper=green*(1.+.055*cut+.67*patchTone+fibre.y*.37);
        }else if(plot.z<5.5){
          paper=vec3(.279,.266,.245)*(.96+patchTone*.28+fleck*.55);
        }else if(plot.z<6.5)paper=vec3(.143,.23,.069);
        else if(plot.z<7.5)paper=vec3(.108,.303,.31);
        else if(plot.z<8.5)paper=vec3(.87,.774,.555);
        else if(plot.z<9.5)paper=vec3(.367,.449,.201)*(.975+.76*patchTone);
        else paper=vec3(.219,.302,.104);
        diffuseColor.rgb=paper*(1.+.57*fibre.x+close*.52*fleck);
        diffuseColor.rgb*=texture2D(uShade,(p+vec2(1680.,1760.))/vec2(3136.,3840.)).r;`);
    };
    return mat;
  }
  shadeRoad(mat:THREE.MeshStandardMaterial) {
    mat.onBeforeCompile=(shader)=>{
      shader.uniforms.uShade={value:this.shade};
      this.lampWash(shader,'road');
      shader.uniforms.uPaper={value:this.packedMasksTexture};
      shader.vertexShader='attribute vec3 laneCoords; varying vec3 lane; attribute float paving; varying float pavement; varying vec2 road;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlane=laneCoords;road=position.xy; pavement=paving;');
      shader.fragmentShader='uniform sampler2D uShade,uPaper; varying vec3 lane; varying float pavement; varying vec2 road;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 grain=texture2D(uPaper,road*.64).rg-.5;
        float speck=texture2D(uPaper,road*2.46).r-.5;
        float px=max(fwidth(road.x),fwidth(road.y));
        float close=1.-smoothstep(.028,.22,px);
        float grit=fract(52.982*fract(dot(floor(road*48.),vec2(.06711,.00583))))-.5;
        if(abs(pavement-1.)<.25){
          vec3 tar=vec3(.201,.194,.182)*(.98+grain.x*.62+speck*.71+grit*.38*(1.-smoothstep(.009,.051,px)));
          float side=abs(lane.x);
          float extent=min(lane.y,abs(lane.z)-lane.y);
          float edge=1.-smoothstep(.04,.087+px,abs(side-(lane.z<0.?3.19:2.42)));
          float dash=1.-smoothstep(1.13,1.21+px,abs(mod(lane.y,5.6)-2.8));
          float centre=dash*(1.-smoothstep(.04,.08+px,side));
          float marking=smoothstep(3.75,4.1,extent)*max(centre,edge);
          tar*=1.-.092*exp(-8.*pow(abs(side-1.42),2.))*smoothstep(2.,6.,extent);
          diffuseColor.rgb=mix(tar,vec3(.83,.764,.62),marking*(.84+grain.y*.34)*(1.-smoothstep(.12,.52,px)));
        }else if(abs(pavement-3.)<.25){
          diffuseColor.rgb=vec3(.70,.545,.35)*(1.+grain.y*.85+.52*speck);
        }else{
          bool deck=abs(pavement-2.)<.25;
          vec2 st=deck?road*vec2(.34,3.8):mat2(.8,.6,-.6,.8)*road*vec2(4.8,5.9);
          st.x+=mod(floor(st.y),2.)*.5;
          st+=grain*(deck?.035:.22);
          vec2 id=floor(st),q=fract(st)-.5;
          vec2 corner=max(abs(q)-.366,vec2(0.));
          float seam=length(corner),tone=fract(52.982*fract(dot(id,vec2(.06711,.00583))))-.5;
          float bevel=smoothstep(.038,.106,seam)*(q.x+q.y);
          float mortar=smoothstep(.093,.14,seam);
          vec3 stock=deck?vec3(.69,.456,.234):vec3(.746,.639,.499);
          diffuseColor.rgb=stock*(.982+.52*grain.x+.44*speck+close*(.21*tone-.22*bevel-.385*mortar));
          if(deck)diffuseColor.rgb*=1.+close*.063*sin(road.y*76.+sin(road.x*.7)*3.+grain.y*2.);
        }
        diffuseColor.rgb*=texture2D(uShade,(road+vec2(1680.,1760.))/vec2(3136.,3840.)).r;`);
    };
  }
  dispose(): void {
    this.green?.dispose();
    this.shade?.dispose();
    for (const mat of this.cache.values()) {
      mat.dispose();
    }
    this.cache.clear();
    this.packedMasksTexture.dispose();
    this.roofTexture.dispose();
  }
}
