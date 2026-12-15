import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(process.cwd(), 'assets/houdini/exports');
const ARCH = [
  'A1_narrow_townhouse',
  'A2_standard_townhouse',
  'A3_shallow_wide_house',
  'A4_deep_house',
  'A5_corner_house',
  'A6_civic_shopfront',
  'S1_shed_cottage',
  'F1_flat_roof_house',
];

interface Gltf {
  asset: { version: string; generator: string; extras: { units: string; uvMetresPerTile: number } };
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[];
  materials: { name: string; doubleSided: boolean; extras: { wanderpop: { class: string } } }[];
  accessors: { count: number; componentType: number }[];
}

function readGlb(file: string): { gltf: Gltf; bytes: number } {
  const buf = fs.readFileSync(file);
  expect(buf.toString('ascii', 0, 4)).toBe('glTF');
  expect(buf.readUInt32LE(4)).toBe(2);
  expect(buf.readUInt32LE(8)).toBe(buf.length);
  const jsonLen = buf.readUInt32LE(12);
  return { gltf: JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as Gltf, bytes: buf.length };
}

function triangles(g: Gltf): number {
  let t = 0;
  for (const m of g.meshes) for (const p of m.primitives) t += g.accessors[p.indices].count / 3;
  return t;
}

describe('Houdini procedural house kit (assets/houdini)', () => {
  it('exports LOD0, LOD1 and LOD2 for every archetype within web budgets', () => {
    for (const a of ARCH) {
      const l0 = readGlb(path.join(DIR, `${a}_lod0.glb`));
      const l1 = readGlb(path.join(DIR, `${a}_lod1.glb`));
      const l2 = readGlb(path.join(DIR, `${a}_lod2.glb`));
      expect(triangles(l0.gltf)).toBeLessThanOrEqual(300);
      expect(triangles(l1.gltf)).toBeLessThanOrEqual(2500);
      expect(triangles(l2.gltf)).toBeLessThanOrEqual(5000);
      expect(triangles(l1.gltf)).toBeLessThan(triangles(l2.gltf));
      expect(triangles(l0.gltf)).toBeLessThan(triangles(l1.gltf));
      expect(l1.bytes).toBeLessThan(250_000); // mid-distance house, before meshopt/gzip
      expect(l2.bytes).toBeLessThan(500_000);
    }
  });

  it('uses only the shared material classes, metre units, and Houdini provenance', () => {
    const allowed = new Set(['plaster', 'trim', 'roof', 'door', 'metal', 'glass', 'stone', 'wood', 'awning', 'cardboard', 'plant']);
    for (const a of ARCH) {
      const { gltf } = readGlb(path.join(DIR, `${a}_lod1.glb`));
      expect(gltf.asset.generator).toContain('Houdini');
      expect(gltf.asset.extras.units).toBe('metres');
      expect(gltf.materials.length).toBeLessThanOrEqual(11);
      for (const m of gltf.materials) expect(allowed.has(m.extras.wanderpop.class)).toBe(true);
      for (const mesh of gltf.meshes)
        for (const p of mesh.primitives) {
          // tint in COLOR_0 + uv for the shared masks: no per-house textures anywhere
          expect(Object.keys(p.attributes).sort()).toEqual(['COLOR_0', 'NORMAL', 'POSITION', 'TEXCOORD_0']);
        }
      expect((gltf as unknown as { images?: unknown[] }).images).toBeUndefined();
    }
  });

  it('ships exactly three shared 512x512 RGBA maps (packed masks + wear + relief)', () => {
    for (const f of [
      'public/textures/packed_RGBA_shared_masks.png',
      'assets/houdini/textures/wp_wear_mask_512.png',
      'assets/houdini/textures/wp_relief_512.png',
    ]) {
      const buf = fs.readFileSync(path.resolve(process.cwd(), f));
      expect(buf.readUInt32BE(16)).toBe(512);
      expect(buf.readUInt32BE(20)).toBe(512);
      expect(buf[25]).toBe(6); // colour type 6 = RGBA
    }
  });

  it('declares reflections + bump per material class in the contract', () => {
    const mats = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'assets/houdini/wanderpop_materials.json'), 'utf8'));
    expect(Object.keys(mats.maps)).toEqual(['shared', 'wear', 'relief']);
    for (const [name, c] of Object.entries(mats.classes) as [string, { look: { envIntensity: number; bump: { map: string } } }][]) {
      expect(c.look.envIntensity, name).toBeGreaterThan(0);
      expect(['none', 'R', 'G', 'B', 'wearA']).toContain(c.look.bump.map);
    }
    // window panes are flat opaque painted paper, not mirrors (reference boards)
    expect(mats.classes.glass.look.metalness).toBe(0);
    expect(mats.palette.glass_top).toBe(mats.palette.glass_bot);
  });

  it('carries the papercraft style block (wrap lighting, dead-matte, cut-line, tilt-shift)', () => {
    const mats = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'assets/houdini/wanderpop_materials.json'), 'utf8'));
    const pc = mats.papercraft;
    expect(pc.wrap).toBeGreaterThan(0);
    expect(pc.specular).toBe(0); // dead-matte cardstock
    expect(pc.lens.line).toBeGreaterThan(0);
    expect(pc.lens.maxBlur).toBeGreaterThan(0);
    expect(pc.shadowIntensity).toBeLessThan(1); // paper shadows are never black
  });
});
