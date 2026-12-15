import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { VariantDims } from '@/world/houseFit';

/** Material class ids; MUST match MAT_NAMES in assets/houdini/wp_house_generator.py. */
export const HOUSE_CLASSES = [
  'plaster', 'trim', 'roof', 'door', 'metal', 'glass', 'stone', 'wood', 'awning', 'cardboard', 'plant',
] as const;
export const CLS = Object.fromEntries(HOUSE_CLASSES.map((c, i) => [c, i])) as Record<(typeof HOUSE_CLASSES)[number], number>;

/** One library variant as flat typed arrays in the house frame: Z up, facade normal = -Y, origin = plan centre. */
export interface HouseMesh {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** linear RGB tint with baked ground / eave occlusion */
  colors: Float32Array;
  cls: Uint8Array;
  indices: Uint32Array;
}

export interface HouseVariant extends VariantDims {
  lod: number;
  mesh: HouseMesh;
}

interface IndexFile {
  variants: Array<{ key: string; lod: number; width: number; depth: number; floors: number; roof: string; height: number }>;
}

const BASE = '/models/houses/';

function toHouseMesh(root: THREE.Object3D): HouseMesh {
  root.updateMatrixWorld(true);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const cls: number[] = [];
  const idx: number[] = [];
  // glTF Y-up (facade +Z) -> local Z-up (facade -Y): (x, y, z) -> (x, -z, y)
  // node translation is only the layout slot along X; the geometry itself is already centred on the house origin
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const mat = m.material as THREE.Material;
    const name = (mat.userData as { wanderpop?: { class?: string } }).wanderpop?.class ?? 'plaster';
    const cid = CLS[name as keyof typeof CLS] ?? 0;
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    const c = g.getAttribute('color');
    const base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), -p.getZ(i), p.getY(i));
      nor.push(n.getX(i), -n.getZ(i), n.getY(i));
      uv.push(u.getX(i), u.getY(i));
      col.push(c.getX(i), c.getY(i), c.getZ(i));
      cls.push(cid);
    }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  });
  // the (x,-z,y) swap is a rotation (det +1), so triangle winding is preserved
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(nor),
    uvs: new Float32Array(uv),
    colors: new Float32Array(col),
    cls: Uint8Array.from(cls),
    indices: Uint32Array.from(idx),
  };
}

export class HouseLibrary {
  private byLod: Array<HouseVariant[]> = [[], []];
  private index: IndexFile | null = null;

  /** Variants for a detail level (0 far, 1 near); falls back to what has loaded. */
  variants(lod: number): HouseVariant[] {
    return this.byLod[lod]?.length ? this.byLod[lod] : this.byLod[0];
  }

  hasLod(lod: number): boolean {
    return this.byLod[lod]?.length > 0;
  }

  /** Dimensions for fitting (the LOD0 list carries identical dims). */
  fitVariants(): VariantDims[] {
    return this.byLod[0].map(({ key, width, depth, floors, roof, height }) => ({ key, width, depth, floors, roof, height }));
  }

  variantByKey(key: string, lod: number): HouseVariant | undefined {
    const wanted = key.replace(/_L\d$/, `_L${lod}`);
    return this.variants(lod).find((v) => v.key === wanted) ?? this.byLod[0].find((v) => v.key === key);
  }

  private async loadLod(lod: number): Promise<void> {
    if (!this.index) throw new Error('house library index not loaded');
    const loader=new GLTFLoader();
    const url=`${BASE}house_library_lod${lod}.glb`;
    const compressed=async()=>{
      const res=await fetch(url+'.gzip');
      if(!res.ok || !res.body) throw new Error('Missing compressed house library');
      const buffer=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      return loader.parseAsync(buffer,BASE);
    };
    const gltf = typeof DecompressionStream==='undefined' ? await loader.loadAsync(url)
      : await compressed().catch(()=>loader.loadAsync(url));
    const dims = new Map(this.index.variants.filter((v) => v.lod === lod).map((v) => [v.key, v]));
    const out: HouseVariant[] = [];
    for (const node of gltf.scene.children) {
      const d = dims.get(node.name);
      if (!d) continue;
      out.push({ key: d.key.replace(/_L\d$/, '_L0'), lod, width: d.width, depth: d.depth, floors: d.floors, roof: d.roof, height: d.height, mesh: toHouseMesh(node) });
    }
    // keep keys lod-agnostic for fitting: strip the _L suffix once, re-add on lookup
    for (const v of out) v.key = v.key.replace(/_L\d$/, `_L${lod}`);
    this.byLod[lod] = out;
  }

  /** Loads the small far-detail file first, then the near-detail file in the background. */
  static async load(onNear?: () => void): Promise<HouseLibrary> {
    const lib = new HouseLibrary();
    const res = await fetch(`${BASE}house_library.json`);
    if (!res.ok) throw new Error(`house library index HTTP ${res.status}`);
    lib.index = (await res.json()) as IndexFile;
    await lib.loadLod(0);
    void lib.loadLod(1).then(() => onNear?.()).catch((e) => console.warn('[houses] near-detail library failed', e));
    return lib;
  }
}
