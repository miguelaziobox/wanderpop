import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LocalGeoProjection } from '@/geo/projections';
import { fitHouse, fitHouses, HOUSE_RULES, minAreaRect, polygonArea, type VariantDims, type Pt } from '@/world/houseFit';
import { StreetIndex } from '@/world/streetIndex';

const root = process.cwd();
const lib = JSON.parse(fs.readFileSync(path.join(root, 'assets/houdini/house_library.json'), 'utf8')) as {
  variants: Array<VariantDims & { lod: number }>;
};
const variants: VariantDims[] = lib.variants.filter((v) => v.lod === 0);

function rect(cx: number, cy: number, w: number, d: number, ang: number): Pt[] {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c }));
}

describe('minAreaRect', () => {
  it('recovers a rotated rectangle', () => {
    const r = minAreaRect(rect(10, 20, 8, 5, 0.6))!;
    expect(Math.max(r.w, r.d)).toBeCloseTo(8, 6);
    expect(Math.min(r.w, r.d)).toBeCloseTo(5, 6);
    expect(r.cx).toBeCloseTo(10, 6);
    expect(r.cy).toBeCloseTo(20, 6);
  });
});

describe('fitHouse', () => {
  const base = { id: 'x', hasHoles: false, minHeightM: 0 };
  it('fits a townhouse-sized rectangle and faces the street', () => {
    const ring = rect(0, 0, 7, 12, 0.4);
    // street to the south-east of the building
    const street = () => ({ x: 30, y: -10 });
    const p = fitHouse({ ...base, ring, heightM: 8.5 }, variants, street)!;
    expect(p).toBeTruthy();
    // facade normal points toward the street side (positive dot with the street direction)
    expect(p.facade.x * 30 + p.facade.y * -10).toBeGreaterThan(0);
    expect(p.sx).toBeGreaterThan(HOUSE_RULES.planScale[0]);
    expect(p.sx).toBeLessThan(HOUSE_RULES.planScale[1]);
  });
  it('rejects an L-shape, a huge block and a floating part', () => {
    const L: Pt[] = [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 12 }, { x: 0, y: 12 }];
    expect(fitHouse({ ...base, ring: L, heightM: 8 }, variants)).toBeNull();
    expect(fitHouse({ ...base, ring: rect(0, 0, 40, 30, 0), heightM: 8 }, variants)).toBeNull();
    expect(fitHouse({ ...base, ring: rect(0, 0, 7, 10, 0), heightM: 8, minHeightM: 3 }, variants)).toBeNull();
  });
  it('is deterministic per id', () => {
    const a = fitHouse({ ...base, id: 'osm_way_1', ring: rect(0, 0, 8, 10, 0.2), heightM: 8 }, variants)!;
    const b = fitHouse({ ...base, id: 'osm_way_1', ring: rect(0, 0, 8, 10, 0.2), heightM: 8 }, variants)!;
    expect(a.variant.key).toBe(b.variant.key);
  });
});

describe('fitHouses (terraces)', () => {
  const base = { id: 'row', hasHoles: false, minHeightM: 0 };
  it('splits a long clean rectangle into townhouse-wide units along its length', () => {
    const ring = rect(0, 0, 60, 10, 0.3);
    const out = fitHouses({ ...base, ring, heightM: 9 }, variants, () => ({ x: 0, y: -40 }));
    expect(out.length).toBeGreaterThanOrEqual(6);
    // units tile the rectangle: centres are spread along its long axis
    const xs = out.map((o) => o.cx * Math.cos(0.3) + o.cy * Math.sin(0.3)).sort((a, b) => a - b);
    expect(xs[xs.length - 1] - xs[0]).toBeGreaterThan(40);
  });
  it('keeps a long L-shaped building as a block', () => {
    const L: Pt[] = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 6 }, { x: 8, y: 6 }, { x: 8, y: 30 }, { x: 0, y: 30 }];
    expect(fitHouses({ ...base, ring: L, heightM: 9 }, variants)).toEqual([]);
  });
});

describe('StreetIndex', () => {
  it('finds the nearest point on a segment', () => {
    const idx = new StreetIndex([[{ x: 0, y: 0 }, { x: 100, y: 0 }]]);
    const p = idx.nearest(30, 12)!;
    expect(p.x).toBeCloseTo(30, 6);
    expect(p.y).toBeCloseTo(0, 6);
    expect(idx.nearest(30, 500)).toBeNull();
  });
});

describe('real Alcobaça footprints', () => {
  const dir = path.join(root, 'public/city-data/alcobaca');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const proj = new LocalGeoProjection(manifest.mapOrigin);
  const graph = JSON.parse(fs.readFileSync(path.join(dir, 'pedestrian_graph.json'), 'utf8'));
  const nodes = new Map<string, { x: number; y: number }>(graph.nodes.map((n: { id: string; lon: number; lat: number }) => [n.id, proj.lonLatToLocal(n.lon, n.lat, 0)]));
  const segs: Array<[Pt, Pt]> = [];
  for (const e of graph.edges as Array<{ from: string; to: string }>) {
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if (a && b) segs.push([a, b]);
  }
  const streets = new StreetIndex(segs);
  const files = fs.readdirSync(path.join(dir, 'chunks')).filter((f) => f.endsWith('.json'));

  it('places a house on most footprints and never outside the scale limits', () => {
    let total = 0, fitted = 0, insideCentre = 0, units = 0;
    const reasons: Record<string, number> = {};
    for (const f of files) {
      const chunk = JSON.parse(fs.readFileSync(path.join(dir, 'chunks', f), 'utf8'));
      for (const b of chunk.buildings) {
        total++;
        const ring: Pt[] = b.footprint[0].map(([lon, lat]: [number, number]) => proj.lonLatToLocal(lon, lat, 0));
        const ps = fitHouses({ id: b.id, ring, hasHoles: b.footprint.length > 1, heightM: b.heightM, minHeightM: b.minHeightM ?? 0 }, variants, (x, y) => streets.nearest(x, y));
        const p = ps[0];
        if (!p) {
          const area = polygonArea(ring);
          const r = minAreaRect(ring);
          const k = area > HOUSE_RULES.maxAreaM2 ? 'area' : b.heightM < HOUSE_RULES.minHeightM || b.heightM > HOUSE_RULES.maxHeightM ? 'height' : r && area / (r.w * r.d) < HOUSE_RULES.minFill ? 'fill' : r && (Math.min(r.w, r.d) < HOUSE_RULES.minShortSideM || Math.max(r.w, r.d) > HOUSE_RULES.maxLongSideM) ? 'size' : 'scale';
          reasons[k] = (reasons[k] ?? 0) + 1;
          continue;
        }
        fitted++;
        units += ps.length;
        expect(p.sx).toBeGreaterThanOrEqual(HOUSE_RULES.planScale[0] - 1e-9);
        expect(p.sx).toBeLessThanOrEqual(HOUSE_RULES.planScale[1] + 1e-9);
        expect(p.sz).toBeLessThanOrEqual(HOUSE_RULES.heightScale[1] + 1e-9);
        // the house centre must lie inside a (near-)convex footprint
        let inside = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[i], c = ring[j];
          if (a.y > p.cy !== c.y > p.cy && p.cx < ((c.x - a.x) * (p.cy - a.y)) / (c.y - a.y) + a.x) inside = !inside;
        }
        if (inside) insideCentre++;
      }
    }
    console.log('[houses] coverage', { total, fitted, houseUnits: units, pct: Math.round((100 * fitted) / total), rejected: reasons });
    expect(total).toBeGreaterThan(2000);
    expect(fitted / total).toBeGreaterThan(0.55);
    expect(insideCentre / fitted).toBeGreaterThan(0.97);
  });
});

describe('house library GLB', () => {
  for (const lod of [0, 1]) {
    it(`LOD${lod}: every mesh is centred on its own origin (node translation is only a layout slot)`, () => {
      const f = fs.readFileSync(path.join(root, `public/models/houses/house_library_lod${lod}.glb`));
      const jsonLen = f.readUInt32LE(12);
      const j = JSON.parse(f.subarray(20, 20 + jsonLen).toString('utf8')) as {
        nodes: Array<{ name: string; mesh: number }>;
        meshes: Array<{ primitives: Array<{ attributes: { POSITION: number } }> }>;
        accessors: Array<{ min: number[]; max: number[] }>;
      };
      expect(j.nodes.length).toBe(46);
      for (const n of j.nodes) {
        // union over the house's primitives (a chimney or awning alone is naturally off-centre)
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (const p of j.meshes[n.mesh].primitives) {
          const a = j.accessors[p.attributes.POSITION];
          for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min[k]); hi[k] = Math.max(hi[k], a.max[k]); }
        }
        // runtime uses raw vertex positions, so they must already be centred: a baked layout slot displaced houses by up to 450 m
        expect(Math.abs((lo[0] + hi[0]) / 2), n.name).toBeLessThan(1);
        expect(Math.abs((lo[2] + hi[2]) / 2), n.name).toBeLessThan(2);
        expect(lo[1]).toBeGreaterThanOrEqual(-0.01);
      }
    });
  }
});
