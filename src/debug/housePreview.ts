/**
 * Papercraft style adapted from the MIT-licensed xikhar/papercraft technique (matte wrapped lighting, back-lit
 * translucency, paper fibre relief, soft coloured shadows, dark cut-line at silhouettes, tilt-shift macro grade).
 * Dev-only preview of the Houdini-generated house kit (assets/houdini → public/models/houses).
 * Shows how THREE shared maps (packed_RGBA_shared_masks.png + wp_wear_mask_512.png + wp_relief_512.png)
 * plus vertex colour give the handcrafted look with no per-house textures: albedo variation, bump relief,
 * gloss variation, and HDRI reflections (procedural sky by default, or load your own .hdr/.exr). Open /houdini-preview.html.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';

interface WanderMatExtras {
  wanderpop?: {
    class: string;
    sharedMask: Record<string, number>;
    wearMask: Record<string, number>;
    look?: {
      metalness: number;
      envIntensity: number;
      rv: number;
      bump: { map: string; depth: number };
      streak: number;
      damp: number;
      blotch: number;
    };
  };
}

const MODELS = [
  'wanderpop_gallery_lod1',
  'wanderpop_variants_lod1',
  'A1_narrow_townhouse_lod1',
  'A2_standard_townhouse_lod1',
  'A3_shallow_wide_house_lod1',
  'A4_deep_house_lod1',
  'A5_corner_house_lod1',
  'A6_civic_shopfront_lod1',
  'A2_standard_townhouse_lod2',
  'A5_corner_house_lod2',
  'A6_civic_shopfront_lod2',
  'A2_standard_townhouse_lod0',
];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BG = new THREE.Color('#EFE6D2');
scene.background = BG;
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.5, 600);
const controls = new OrbitControls(camera, renderer.domElement);
const hemi = new THREE.HemisphereLight('#FFF4E0', '#B9A98A', 0.35);
scene.add(hemi);
const fill = new THREE.DirectionalLight('#BFD4FF', 0);
fill.position.set(45, 22, -30);
scene.add(fill);
const SUN_DIR = new THREE.Vector3(-30, 50, 40).normalize();
const sun = new THREE.DirectionalLight('#FFF1D6', 2.4);
sun.position.copy(SUN_DIR).multiplyScalar(80);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
sun.shadow.radius = 5;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#E3D6B8', roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.14;
ground.receiveShadow = true;
scene.add(ground);

// ---------------------------------------------------------------- HDRI (procedural default, or user file)
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT: THREE.WebGLRenderTarget | null = null;
let skyTex: THREE.Texture | null = null;
const envState = { on: true, bg: false, rot: 0 };

/** Procedural equirect HDR sky: warm horizon, blue zenith, HDR sun, soft clouds, rooftop silhouette. */
function proceduralSky(w = 512, h = 256): THREE.DataTexture {
  const d = new Float32Array(w * h * 4);
  const hash = (x: number, y: number) => {
    const t = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return t - Math.floor(t);
  };
  const vnoise = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), e = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
  for (let j = 0; j < h; j++) {
    const lat = Math.PI * (0.5 - (j + 0.5) / h);
    const y = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = 2 * Math.PI * ((i + 0.5) / w) - Math.PI;
      const x = Math.cos(lat) * Math.sin(lon), z = Math.cos(lat) * Math.cos(lon);
      let r: number, g: number, b: number;
      if (y >= 0) {
        const t = Math.pow(y, 0.45);
        r = 1.9 + (0.30 - 1.9) * t; g = 1.55 + (0.52 - 1.55) * t; b = 1.15 + (1.0 - 1.15) * t;
        const cl = vnoise(lon * 3.2 + 10, y * 9) * 0.6 + vnoise(lon * 7.1, y * 22) * 0.4;
        const cloud = Math.max(0, cl - 0.52) * 2.6 * Math.min(1, y * 3.5) * (1 - Math.min(1, y * 1.2));
        r += cloud * 1.4; g += cloud * 1.4; b += cloud * 1.35;
        const skyline = 0.045 + 0.035 * vnoise(lon * 14, 3) + 0.02 * Math.sin(lon * 40);
        if (y < skyline) { r = 0.22; g = 0.19; b = 0.16; }
      } else {
        const t = Math.min(1, -y * 3);
        r = 0.42 - 0.12 * t; g = 0.36 - 0.1 * t; b = 0.28 - 0.08 * t;
      }
      const dot = x * SUN_DIR.x + y * SUN_DIR.y + z * SUN_DIR.z;
      r += (Math.pow(Math.max(dot, 0), 6) * 0.9 + Math.pow(Math.max(dot, 0), 90) * 5) * 1.0;
      g += (Math.pow(Math.max(dot, 0), 6) * 0.75 + Math.pow(Math.max(dot, 0), 90) * 4.2);
      b += (Math.pow(Math.max(dot, 0), 6) * 0.5 + Math.pow(Math.max(dot, 0), 90) * 3);
      if (dot > 0.9993) { r = 80; g = 68; b = 48; }
      const o = (j * w + i) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 1;
    }
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function applyEnv(tex: THREE.Texture): void {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex?.dispose();
  envRT?.dispose();
  skyTex = tex;
  envRT = pmrem.fromEquirectangular(tex);
  refreshEnv();
}

function refreshEnv(): void {
  const on = envState.on && envRT;
  scene.environment = on ? envRT!.texture : null;
  scene.environmentRotation.set(0, THREE.MathUtils.degToRad(envState.rot), 0);
  scene.backgroundRotation.set(0, THREE.MathUtils.degToRad(envState.rot), 0);
  scene.background = envState.bg && skyTex ? skyTex : BG;
  const paperOn = paperU.uPaperOn.value > 0.5;
  hemi.intensity = on ? (paperOn ? 0.6 : 0.0) : paperOn ? 1.0 : 1.15;
  fill.intensity = paperOn ? 0.95 : 0;
  sun.intensity = on ? 2.2 : 2.1;
  classMats.forEach((m) => {
    m.envMap = on ? envRT!.texture : null;
    m.needsUpdate = true;
  });
}


// ---------------------------------------------------------------- papercraft style (shared by every class material)
const paperCfg = {
  wrap: 0.3, leak: '#A0602C', trans: 0.3, transTint: '#FFB070', specular: 0.0, envScale: 0.35,
  shadowIntensity: 0.62, cardColor: '#F3EAD6', cardEdge: '#CDB88F', cardThickness: 0.14,
  lens: { band: 0.34, ramp: 0.4, maxBlur: 9, line: 0.55, lineColor: '#6A4A38', linePx: 1.3, vignette: 0.06, grain: 0.012, saturation: 0.95, contrast: 1.08 },
};
const paperU = {
  uPaperOn: { value: 1 },
  uPaperWrap: { value: paperCfg.wrap },
  uPaperTrans: { value: paperCfg.trans },
  uPaperTransTint: { value: new THREE.Color(paperCfg.transTint) },
  uPaperSpec: { value: paperCfg.specular },
};
/** three's physical direct-light function with paper wrap, back-lit translucency and dead-matte specular. */
function paperLightsChunk(): string {
  let c = THREE.ShaderChunk.lights_physical_pars_fragment;
  const A = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const B = 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );';
  const D = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  if (!c.includes(A) || !c.includes(B) || !c.includes(D)) console.warn('[papercraft] three lighting chunk changed; paper lighting disabled');
  c = c.replace(A, 'float nlRaw = dot( geometryNormal, directLight.direction ); float wrapK = uPaperWrap * uPaperOn; float dotNL = saturate( ( nlRaw + wrapK ) / ( 1.0 + wrapK ) );');
  c = c.replace(B, 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material ) * mix( 1.0, uPaperSpec, uPaperOn );');
  c = c.replace(D, D + '\n\treflectedLight.directDiffuse += saturate( ( -nlRaw + 0.1 ) / 1.1 ) * uPaperTrans * uPaperOn * uPaperTransTint * directLight.color * BRDF_Lambert( material.diffuseColor );');
  return 'uniform float uPaperOn; uniform float uPaperWrap; uniform float uPaperTrans; uniform vec3 uPaperTransTint; uniform float uPaperSpec;\n' + c;
}
const PAPER_LIGHTS = paperLightsChunk();
void fetch('/models/houses/wanderpop_materials.json')
  .then((r) => r.json())
  .then((j: { papercraft?: Partial<typeof paperCfg> }) => {
    if (!j.papercraft) return;
    Object.assign(paperCfg, j.papercraft);
    Object.assign(paperCfg.lens, (j.papercraft as { lens?: object }).lens ?? {});
    paperU.uPaperWrap.value = paperCfg.wrap;
    paperU.uPaperTrans.value = paperCfg.trans;
    paperU.uPaperTransTint.value.set(paperCfg.transTint);
    paperU.uPaperSpec.value = paperCfg.specular;
    applyPaper(paperU.uPaperOn.value > 0.5);
  })
  .catch(() => undefined);

const tl = new THREE.TextureLoader();
function mask(url: string): THREE.Texture {
  const t = tl.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace; // linear data, never sRGB
  t.anisotropy = 8;
  return t;
}
const sharedTex = mask('/textures/packed_RGBA_shared_masks.png');
const wearTex = mask('/textures/wp_wear_mask_512.png');
const reliefTex = mask('/textures/wp_relief_512.png');
const uniformsShared = { wpOn: { value: 1 }, wpBumpOn: { value: 1 } };

const cardMats = [paperCardEdge(), paperCardEdge(), paperCardTop(), paperCardEdge(), paperCardEdge(), paperCardEdge()];
function paperCardEdge(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: paperCfg.cardEdge, roughness: 1 });
}
function paperCardTop(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: paperCfg.cardColor, roughness: 1 });
}
const cardBase = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), cardMats);
cardBase.receiveShadow = true;
cardBase.castShadow = true;
cardBase.visible = true;
scene.add(cardBase);

const BUMP_CH: Record<string, number> = { none: 0, R: 1, G: 2, B: 3, wearA: 4 };

/** One runtime material per class (11 total, shared by every house). */
const classMats = new Map<string, THREE.MeshStandardMaterial>();
function classMaterial(src: THREE.MeshStandardMaterial, extras: WanderMatExtras): THREE.MeshStandardMaterial {
  const info = extras.wanderpop;
  const key = info?.class ?? src.name;
  const cached = classMats.get(key);
  if (cached) return cached;
  const look = info?.look;
  const m = new THREE.MeshStandardMaterial({
    name: src.name,
    vertexColors: true,
    roughness: src.roughness,
    metalness: look?.metalness ?? 0,
    envMapIntensity: look?.envIntensity ?? 0.4,
    side: src.side,
  });
  const sh = info?.sharedMask ?? {};
  const we = info?.wearMask ?? {};
  const chip = key === 'door' ? new THREE.Color('#D9B88A') : new THREE.Color('#F3EBD9');
  m.onBeforeCompile = (shader) => {
    shader.uniforms.wpShared = { value: sharedTex };
    shader.uniforms.wpWear = { value: wearTex };
    shader.uniforms.wpRelief = { value: reliefTex };
    Object.assign(shader.uniforms, paperU);
    shader.uniforms.wpPaperRough = { value: key === 'metal' ? 0.55 : 0.9 };
    shader.uniforms.wpOn = uniformsShared.wpOn;
    shader.uniforms.wpBumpOn = uniformsShared.wpBumpOn;
    shader.uniforms.wpSh = { value: new THREE.Vector3(sh.R ?? 0, sh.G ?? 0, sh.B ?? 0) };
    shader.uniforms.wpWe = { value: new THREE.Vector4(we.R ?? 0, we.G ?? 0, we.B ?? 0, we.A ?? 0) };
    shader.uniforms.wpChip = { value: chip };
    shader.uniforms.wpBump = { value: new THREE.Vector2(look?.bump.depth ?? 0, BUMP_CH[look?.bump.map ?? 'none']) };
    shader.uniforms.wpLook = { value: new THREE.Vector4(look?.rv ?? 0, look?.streak ?? 0, look?.damp ?? 0, look?.blotch ?? 0) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWpUv;\nvarying float vWpY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWpUv = uv;\nvWpY = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', PAPER_LIGHTS)
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWpUv; varying float vWpY;
uniform sampler2D wpShared; uniform sampler2D wpWear; uniform sampler2D wpRelief;
uniform float wpOn; uniform float wpBumpOn; uniform vec3 wpSh; uniform vec4 wpWe; uniform vec3 wpChip;
uniform vec2 wpBump; uniform vec4 wpLook; uniform float wpPaperRough;
float wpHeight(vec2 uv) {
  int ch = int(wpBump.y + 0.5);
  if (ch == 1) return 0.6 * texture2D(wpRelief, uv).r + 0.4 * texture2D(wpRelief, uv * 0.31 + vec2(0.17, 0.43)).r;
  if (ch == 2) return texture2D(wpRelief, uv).g;
  if (ch == 3) return texture2D(wpRelief, uv).b;
  if (ch == 4) return texture2D(wpWear, uv).a;
  return 0.5;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (wpOn > 0.5) {
          vec2 uvA = vWpUv;
          vec4 s = texture2D(wpShared, uvA);
          vec4 w = texture2D(wpWear, uvA);
          vec4 rl = texture2D(wpRelief, uvA);
          // second, rotated + rescaled lookup breaks the tile repetition on big walls
          vec2 uvB = vec2(uvA.y * 0.37 + 0.31, -uvA.x * 0.37 + 0.11);
          vec4 wB = texture2D(wpWear, uvB);
          vec4 sB = texture2D(wpShared, uvB * 1.43);
          vec3 c = diffuseColor.rgb;
          c *= 1.0 + (s.r - 0.5) * wpSh.x * 2.0 + (s.g - 0.5) * wpSh.y * 2.0;        // fibers + hand-paint wash
          // printed-cardstock tooth: fine paper fibre multiplied into the print
          c *= 1.0 + (texture2D(wpShared, uvA * 3.1).r - 0.5) * 0.30 * uPaperOn;
          c *= 1.0 - (w.r - 0.5) * wpWe.x * 2.0;                                    // dirt / damp
          c *= 1.0 + (w.b - 0.5) * wpWe.z * 2.0;                                    // plaster grain
          c *= 1.0 + (w.a - 0.5) * wpWe.w * 2.0;                                    // roof tile cadence
          // large patches: repaint tone + warm/cool drift (never repeats at one scale)
          float blot = (wB.r - 0.5) + (sB.g - 0.5) * 0.8;
          c *= 1.0 + blot * 0.26 * wpLook.w;
          c = mix(c, c * vec3(1.05, 1.0, 0.90), clamp(blot * 1.6 * wpLook.w + 0.5, 0.0, 1.0) * 0.32);
          // stucco layers show as subtle tone steps
          c *= 1.0 + (rl.r - 0.5) * 0.22 * step(0.5, wpLook.w) * step(abs(wpBump.y - 1.0), 0.5);
          // vertical rain streaks from sills / eaves
          float streak = texture2D(wpWear, vec2(uvA.x * 2.3 + wB.g * 0.3, uvA.y * 0.11)).r;
          c *= 1.0 - smoothstep(0.52, 0.85, streak) * 0.26 * wpLook.y;
          // rising damp near the ground: darker, slightly green-grey, mottled
          float damp = (1.0 - smoothstep(0.1, 1.5 + (w.r - 0.5) * 1.2, vWpY)) * wpLook.z;
          c = mix(c, c * vec3(0.78, 0.82, 0.76), damp * 0.7);
          c = mix(c, wpChip, clamp(w.g * wpWe.y * 3.0, 0.0, 0.85));                 // scratches / chipped paint
          diffuseColor.rgb = c;
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (wpOn > 0.5) {
          float gl = texture2D(wpRelief, vWpUv * 0.5).a;
          roughnessFactor += (gl - 0.5) * 2.0 * wpLook.x;                            // weathered vs fresh gloss
          roughnessFactor += (texture2D(wpWear, vWpUv).r - 0.5) * 0.35 * wpLook.x;   // dirt is dull
          roughnessFactor += texture2D(wpWear, vWpUv).g * wpWe.y * 1.2;              // chipped paint is dull
          roughnessFactor = clamp(roughnessFactor, 0.04, 1.0);
        }
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, wpPaperRough), uPaperOn);   // dead-matte paper`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (wpOn > 0.5 && wpBumpOn > 0.5 && (wpBump.y > 0.5 || uPaperOn > 0.5)) {
          // metres of relief: class bump + paper fibre grain
          float hgt = (wpBump.y > 0.5 ? wpBump.x * wpHeight(vWpUv) : 0.0) + uPaperOn * 0.004 * texture2D(wpShared, vWpUv * 3.1).r;
          vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec2 dh = vec2(dFdx(hgt), dFdy(hgt));
          vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
          normal = normalize(abs(det) * normal - grad);
        }`
      );
  };
  if (envState.on && envRT) m.envMap = envRT.texture;
  m.customProgramCacheKey = () => 'wp-house-v3-' + key;
  m.userData.envBase = look?.envIntensity ?? 0.4;
  m.envMapIntensity = m.userData.envBase * (paperU.uPaperOn.value > 0.5 ? paperCfg.envScale : 1);
  classMats.set(key, m);
  return m;
}


// ---------------------------------------------------------------- macro-lens post chain (cut-line, tilt-shift, grade)
const postRT = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
  depthTexture: new THREE.DepthTexture(window.innerWidth, window.innerHeight),
});
const postU = {
  tColor: { value: postRT.texture },
  tDepth: { value: postRT.depthTexture },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uNear: { value: 0.5 },
  uFar: { value: 600 },
  uTilt: { value: 1 },
  uBand: { value: paperCfg.lens.band },
  uRamp: { value: paperCfg.lens.ramp },
  uMaxBlur: { value: paperCfg.lens.maxBlur },
  uLine: { value: paperCfg.lens.line },
  uLineCol: { value: new THREE.Color(paperCfg.lens.lineColor) },
  uLinePx: { value: paperCfg.lens.linePx },
  uExposure: { value: 1 },
  uVig: { value: paperCfg.lens.vignette },
  uGrain: { value: paperCfg.lens.grain },
  uSat: { value: paperCfg.lens.saturation },
  uCon: { value: paperCfg.lens.contrast },
};
const postMat = new THREE.ShaderMaterial({
  uniforms: postU,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    #include <packing>
    uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear; uniform float uFar;
    uniform float uTilt; uniform float uBand; uniform float uRamp; uniform float uMaxBlur;
    uniform float uLine; uniform vec3 uLineCol; uniform float uLinePx; uniform float uExposure;
    uniform float uVig; uniform float uGrain; uniform float uSat; uniform float uCon;
    varying vec2 vUv;
    float viewDepth(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
    float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main(){
      vec2 texel = 1.0 / uRes;
      // tilt-shift: blur grows with distance from the horizontal focus band (macro-lens diorama look)
      float cy = abs(vUv.y - 0.5);
      float a = clamp((cy - uBand * 0.5) / uRamp, 0.0, 1.0);
      a = a * a * (3.0 - 2.0 * a);
      float c = a * uMaxBlur * uTilt;
      vec3 col = texture2D(tColor, vUv).rgb;
      if (c > 0.6) {
        float phi = hash12(gl_FragCoord.xy) * 6.2831853;
        vec3 acc = col; float ws = 1.0;
        for (int i = 0; i < 24; i++) {
          float tr = pow((float(i) + 0.5) / 24.0, 0.75);
          float t = float(i) * 2.39996323 + phi;
          vec2 uv = vUv + vec2(cos(t), sin(t)) * tr * c * texel;
          float w = pow(tr, 0.6667);
          acc += min(texture2D(tColor, uv).rgb, vec3(24.0)) * w; ws += w;
        }
        col = acc / ws;
      }
      // dark cut-line where a paper piece silhouettes against what is behind it
      float z = viewDepth(vUv); float r = uLinePx;
      float zf = max(max(viewDepth(vUv + vec2(r, 0.0) * texel), viewDepth(vUv - vec2(r, 0.0) * texel)),
                     max(viewDepth(vUv + vec2(0.0, r) * texel), viewDepth(vUv - vec2(0.0, r) * texel)));
      float zs = 0.006 * z;
      float line = smoothstep(zs, zs * 2.6, zf - z) * uLine * (1.0 - smoothstep(1.5, 4.0, c));
      col = mix(col, col * uLineCol, clamp(line, 0.0, 1.0));
      col = aces(col * uExposure);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = toSRGB(col);
      col = (col - 0.42) * uCon + 0.42;
      float vg = smoothstep(0.2, 0.85, length((vUv - 0.5) * vec2(1.0, 0.85)) * 1.15);
      col = mix(col, vec3(0.16, 0.09, 0.04), vg * uVig * 4.0);
      col += (hash12(gl_FragCoord.xy + 17.0) - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const postScene = new THREE.Scene();
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postState = { on: true };

function applyPaper(on: boolean): void {
  paperU.uPaperOn.value = on ? 1 : 0;
  postState.on = on;
  cardBase.visible = on;
  ground.material.color.set(on ? '#D8C9A6' : '#E3D6B8');
  (cardMats[2] as THREE.MeshStandardMaterial).color.set(paperCfg.cardColor);
  cardMats.forEach((m, i) => { if (i !== 2) (m as THREE.MeshStandardMaterial).color.set(paperCfg.cardEdge); });
  sun.shadow.intensity = on ? paperCfg.shadowIntensity : 0.85;
  hemi.color.set(on ? '#FFE6C8' : '#FFF4E0');
  fill.intensity = on ? 0.95 : 0;
  hemi.intensity = envState.on ? (on ? 0.6 : 0.0) : on ? 1.0 : 1.15;
  classMats.forEach((m) => {
    m.envMapIntensity = (m.userData.envBase as number) * (on ? paperCfg.envScale : 1);
  });
  renderer.toneMapping = on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  Object.assign(postU.uBand, { value: paperCfg.lens.band });
  postU.uRamp.value = paperCfg.lens.ramp;
  postU.uMaxBlur.value = paperCfg.lens.maxBlur;
  postU.uLine.value = paperCfg.lens.line;
  postU.uLineCol.value.set(paperCfg.lens.lineColor);
  postU.uVig.value = paperCfg.lens.vignette;
  postU.uGrain.value = paperCfg.lens.grain;
  postU.uSat.value = paperCfg.lens.saturation;
  postU.uCon.value = paperCfg.lens.contrast;
}
applyPaper(new URLSearchParams(location.search).get('paper') !== '0');

const loader = new GLTFLoader();
let current: THREE.Object3D | null = null;
const stats = document.getElementById('stats')!;

async function load(name: string): Promise<void> {
  const gltf = await loader.loadAsync(`/models/houses/${name}.glb`);
  if (current) scene.remove(current);
  current = gltf.scene;
  let tris = 0;
  const parts = new Set<string>();
  current.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    mesh.material = classMaterial(src, (src.userData ?? {}) as WanderMatExtras);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tris += (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
    parts.add(src.name);
  });
  scene.add(current);
  const box = new THREE.Box3().setFromObject(current);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  // printed-ground card the houses stand on: a thin die-cut slab with a darker cut edge
  cardBase.geometry.dispose();
  cardBase.geometry = new THREE.BoxGeometry(size.x + 7, paperCfg.cardThickness, size.z + 7);
  cardBase.position.set(center.x, -paperCfg.cardThickness / 2 - 0.0, center.z);
  const sc = Math.max(size.x, size.z) * 0.8 + 12;
  Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 1, far: 260 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(center.x, 0, center.z);
  sun.position.copy(SUN_DIR).multiplyScalar(110).add(sun.target.position);
  scene.add(sun.target);
  controls.target.set(center.x, size.y * 0.35, center.z);
  const dist = Math.max(size.x * 0.9, size.y * 2.2, 14);
  camera.position.set(center.x + dist * 0.25, size.y * 1.1 + dist * 0.18, center.z + dist);
  controls.update();
  stats.textContent = `${name}\n${Math.round(tris)} tris · ${parts.size} materials · bbox ${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)} m`;
}

const box = document.getElementById('models')!;
for (const n of MODELS) {
  const b = document.createElement('button');
  b.textContent = n.replace('_lod', ' L').replace('wanderpop_', '');
  b.onclick = () => void load(n);
  box.appendChild(b);
}
(document.getElementById('masks') as HTMLInputElement).onchange = (e) => {
  uniformsShared.wpOn.value = (e.target as HTMLInputElement).checked ? 1 : 0;
};
const bind = (id: string, fn: (el: HTMLInputElement) => void) => {
  const el = document.getElementById(id) as HTMLInputElement;
  el.oninput = () => fn(el);
  el.onchange = () => fn(el);
};
bind('hdri', (e) => { envState.on = e.checked; refreshEnv(); });
bind('bump', (e) => { uniformsShared.wpBumpOn.value = e.checked ? 1 : 0; });
bind('sky', (e) => { envState.bg = e.checked; refreshEnv(); });
bind('exp', (e) => { renderer.toneMappingExposure = parseFloat(e.value); postU.uExposure.value = parseFloat(e.value); });
bind('paper', (e) => { applyPaper(e.checked); });
bind('tilt', (e) => { postU.uTilt.value = parseFloat(e.value); });
bind('rot', (e) => { envState.rot = parseFloat(e.value); refreshEnv(); });
bind('hdrfile', (e) => {
  const f = e.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  const ld = f.name.toLowerCase().endsWith('.exr') ? new EXRLoader() : new RGBELoader();
  ld.load(url, (t) => { applyEnv(t as THREE.Texture); envState.on = true; (document.getElementById('hdri') as HTMLInputElement).checked = true; refreshEnv(); URL.revokeObjectURL(url); });
});
(document.getElementById('wire') as HTMLInputElement).onchange = (e) => {
  const w = (e.target as HTMLInputElement).checked;
  classMats.forEach((m) => (m.wireframe = w));
};
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  const pr = renderer.getPixelRatio();
  postRT.setSize(window.innerWidth * pr, window.innerHeight * pr);
  postU.uRes.value.set(window.innerWidth * pr, window.innerHeight * pr);
});
(window as unknown as { __preview: unknown }).__preview = {
  load,
  camera,
  controls,
  setMasks: (v: boolean) => (uniformsShared.wpOn.value = v ? 1 : 0),
  setPaper: (on: boolean) => applyPaper(on),
  setBump: (v: boolean) => (uniformsShared.wpBumpOn.value = v ? 1 : 0),
  setEnv: (on: boolean, bg = false, rot = 0) => { envState.on = on; envState.bg = bg; envState.rot = rot; refreshEnv(); },
  renderer,
  info: () => renderer.info.render,
};
renderer.setAnimationLoop(() => {
  controls.update();
  if (postState.on) {
    const pr = renderer.getPixelRatio();
    if (postRT.width !== Math.floor(window.innerWidth * pr)) {
      postRT.setSize(window.innerWidth * pr, window.innerHeight * pr);
      postU.uRes.value.set(window.innerWidth * pr, window.innerHeight * pr);
    }
    postU.uNear.value = camera.near;
    postU.uFar.value = camera.far;
    renderer.setRenderTarget(postRT);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  } else {
    renderer.render(scene, camera);
  }
});
applyEnv(proceduralSky());
void load(new URLSearchParams(location.search).get('m') ?? MODELS[0]);
