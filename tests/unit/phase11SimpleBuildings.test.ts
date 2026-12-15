import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ChunkDataSchema,
  ChunkIndexSchema,
  CityManifestSchema,
  LandmarkManifestSchema,
  type BuildingRecord,
} from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';
import {
  buildSimpleBlockGeometry,
  buildSimpleChunk,
  solidVerticalExtent,
} from '@/world/SimpleBlockBuilding';

const CITY = 'public/city-data/alcobaca';
const read = (rel: string) =>
  JSON.parse(fs.readFileSync(path.resolve(process.cwd(), CITY, rel), 'utf-8'));

const manifest = CityManifestSchema.parse(read('manifest.json'));
const chunkIndex = ChunkIndexSchema.parse(read('chunk_index.json'));
const allBuildings: BuildingRecord[] = chunkIndex.chunks.flatMap(
  (c) => ChunkDataSchema.parse(read(`chunks/${c.chunkId}.json`)).buildings
);
const byRef = new Map(allBuildings.map((b) => [b.sourceRefs[0], b]));
const projection = new LocalGeoProjection(manifest.mapOrigin);

function pointInRing(lon: number, lat: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function bottomVertexLonLats(geo: THREE.BufferGeometry, baseZ: number, anchor: { x: number; y: number }) {
  const pos = geo.getAttribute('position');
  const out: Array<[number, number]> = [];
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i) - baseZ) > 1e-4) continue;
    const ll = projection.localToLonLat(pos.getX(i) + anchor.x, pos.getY(i) + anchor.y);
    out.push([ll.lon, ll.lat]);
  }
  return out;
}

describe('Phase 11 — exact simple block geometry', () => {
  const church = byRef.get('way/1120306742')!;

  it('places every footprint vertex exactly (≤ 1 cm) and adds no geometry outside it', () => {
    const anchor = projection.lonLatToLocal(church.centroid[0], church.centroid[1], 0);
    const geo = buildSimpleBlockGeometry(church, projection, anchor, 0)!;
    const { baseZ, topZ } = solidVerticalExtent(church);
    const bottom = bottomVertexLonLats(geo, baseZ, anchor);

    const mPerDegLat = 111_320;
    const mPerDegLon = 111_320 * Math.cos((church.centroid[1] * Math.PI) / 180);
    // Every source vertex is reproduced...
    for (const [lon, lat] of church.footprint[0]) {
      const best = Math.min(
        ...bottom.map(([l, a]) => Math.hypot((l - lon) * mPerDegLon, (a - lat) * mPerDegLat))
      );
      expect(best).toBeLessThan(0.01);
    }
    // ...and no vertex exists that is not a source vertex (no bevel/rim/overhang)
    for (const [l, a] of bottom) {
      const best = Math.min(
        ...church.footprint[0].map(([lon, lat]) =>
          Math.hypot((l - lon) * mPerDegLon, (a - lat) * mPerDegLat)
        )
      );
      expect(best).toBeLessThan(0.01);
    }
    geo.computeBoundingBox();
    expect(geo.boundingBox!.min.z).toBeCloseTo(baseZ, 4);
    expect(geo.boundingBox!.max.z).toBeCloseTo(topZ, 4);
    expect(topZ - baseZ).toBeCloseTo(church.heightM - (church.minHeightM ?? 0), 2);
    geo.dispose();
  });

  it('keeps courtyards as holes (multipolygon relation)', () => {
    const rel = byRef.get('relation/15257346')!;
    expect(rel).toBeDefined();
    expect(rel.footprint.length).toBe(3); // outer + 2 inner courtyards

    const anchor = projection.lonLatToLocal(rel.centroid[0], rel.centroid[1], 0);
    const geo = buildSimpleBlockGeometry(rel, projection, anchor, 0)!;
    const { topZ } = solidVerticalExtent(rel);
    // Roof-cap area == outer area − hole areas (courtyards are not covered)
    const pos = geo.getAttribute('position');
    let capArea = 0;
    for (let i = 0; i < pos.count; i += 3) {
      const zs = [pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)];
      if (zs.every((z) => Math.abs(z - topZ) < 1e-4)) {
        const a = new THREE.Vector3(pos.getX(i), pos.getY(i), 0);
        const b = new THREE.Vector3(pos.getX(i + 1), pos.getY(i + 1), 0);
        const c = new THREE.Vector3(pos.getX(i + 2), pos.getY(i + 2), 0);
        capArea += new THREE.Triangle(a, b, c).getArea();
      }
    }
    expect(capArea).toBeGreaterThan(0);
    expect(Math.abs(capArea - rel.areaM2!) / rel.areaM2!).toBeLessThan(0.02);
    geo.dispose();
  });

  it('merges a chunk into one solid and one edge mesh with per-triangle building ids', () => {
    const entry = chunkIndex.chunks.find((c) => c.buildingCount >= 5)!;
    const data = ChunkDataSchema.parse(read(`chunks/${entry.chunkId}.json`));
    const anchor = projection.lonLatToLocal(entry.center[0], entry.center[1], 0);
    const built = buildSimpleChunk(
      data.buildings,
      projection,
      anchor,
      new THREE.MeshBasicMaterial(),
      new THREE.LineBasicMaterial()
    );
    expect(built.solid).not.toBeNull();
    expect(built.edges).not.toBeNull();
    expect(built.records.length).toBe(data.buildings.length);
    const idx = built.solid!.geometry.getAttribute('buildingIndex');
    const seen = new Set<number>();
    for (let i = 0; i < idx.count; i++) seen.add(idx.getX(i));
    expect(seen.size).toBe(data.buildings.length);
    for (const g of built.geometries) g.dispose();
  });
});

describe('Phase 11 — real Alcobaça building dataset', () => {
  const landmarks = LandmarkManifestSchema.parse(read('landmarks.json')).landmarks;

  it('contains the real Mosteiro complex footprints (no procedural replacement)', () => {
    const refs = [
      'way/1120306742', // Santa Maria de Alcobaça (abbey church)
      'way/1120306744',
      'way/1120306745', // hotel wing
      'way/1120306746', // Nova Sacristia
      'way/1120306747',
      'way/1120306748',
      'way/1120308229', // Panteão Real
    ];
    for (const r of refs) expect(byRef.has(r), r).toBe(true);
    // Real complex extent ≈ 231 × 130 m
    const pts = refs.flatMap((r) => byRef.get(r)!.footprint[0]);
    const lons = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    const ew = (Math.max(...lons) - Math.min(...lons)) * 111_320 * Math.cos((39.548 * Math.PI) / 180);
    const ns = (Math.max(...lats) - Math.min(...lats)) * 111_320;
    expect(ew).toBeGreaterThan(200);
    expect(ns).toBeGreaterThan(110);
  });

  it('anchors landmarks on real footprints and excludes nothing', () => {
    for (const lm of landmarks) {
      expect(lm.excludedOsmIds ?? []).toEqual([]);
      if (lm.type==='castle'||lm.type==='sports'){
        expect(lm.assetStatus).toBe('PROCEDURAL_HERO_MODEL');
        expect(lm.officialFeatureId).toMatch(/^(node|way)\/\d+$/);
        expect(lm.buildingIds).toEqual([]);
      }else{
        expect(lm.assetStatus).toBe('REAL_FOOTPRINT');
        expect(lm.buildingIds.length).toBeGreaterThan(0);
        for(const id of lm.buildingIds)expect(allBuildings.some(b=>b.id===id&&b.isLandmark&&b.landmarkId===lm.id)).toBe(true);
      }
    }
    const mosteiro = landmarks.find((l) => l.id === 'mosteiro-alcobaca')!;
    const church = byRef.get('way/1120306742')!;
    expect(pointInRing(mosteiro.position.lon, mosteiro.position.lat, church.footprint[0])).toBe(true);
  });

  it('covers the whole urban area from OSM plus non-overlapping gap-fill', () => {
    const [w, s, e, n] = manifest.bounds;
    expect(e - w).toBeGreaterThan(0.025);
    expect(n - s).toBeGreaterThan(0.025);
    const osm = allBuildings.filter((b) => b.footprintSource === 'osm').length;
    const ovt = allBuildings.filter((b) => b.footprintSource === 'overture').length;
    const lid = allBuildings.filter((b) => b.footprintSource === 'lidar').length;
    expect(osm).toBeGreaterThanOrEqual(600);
    expect(allBuildings.length).toBe(osm + ovt + lid);
    expect(manifest.stats?.buildingCount).toBe(allBuildings.length);
    // Valid geometry: ≥ 3 vertices in every ring, positive height, base below top
    for (const b of allBuildings) {
      for (const ring of b.footprint) expect(ring.length).toBeGreaterThanOrEqual(3);
      const { baseZ, topZ } = solidVerticalExtent(b);
      expect(topZ).toBeGreaterThan(baseZ);
    }
  });
});

describe('Phase 12 — LiDAR-measured gap-fill footprints', () => {
  const lidar = allBuildings.filter((b) => b.footprintSource === 'lidar');
  const mapped = allBuildings.filter((b) => b.footprintSource !== 'lidar');
  const toLocal = (ring: Array<[number, number]>) =>
    ring.map(([lon, lat]) => {
      const p = projection.lonLatToLocal(lon, lat, 0);
      return new THREE.Vector2(p.x, p.y);
    });

  it('adds measured buildings where OSM and Overture have none', () => {
    expect(lidar.length).toBeGreaterThan(100);
    expect(manifest.sourceCredits.some((c) => /LiDAR/.test(c.name))).toBe(true);
    for (const b of lidar) {
      expect(b.id.startsWith('lid_')).toBe(true);
      expect(b.areaM2!).toBeGreaterThanOrEqual(15);
      // every LiDAR footprint gets its height and ground from the same LiDAR survey
      expect(b.heightSource).toBe('measured');
    }
  });

  it('never overlaps a mapped (OSM/Overture) footprint', () => {
    // Sample every LiDAR footprint on a 1 m grid; a sample inside a mapped footprint
    // (outer ring minus courtyards) is 1 m² of overlap. Allow < 2 m² per pair for
    // boundary samples on shared walls.
    const inRing = (x: number, y: number, ring: THREE.Vector2[]) => {
      let ins = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const b = ring[j];
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) ins = !ins;
      }
      return ins;
    };
    const inPoly = (x: number, y: number, rings: THREE.Vector2[][]) =>
      inRing(x, y, rings[0]) && !rings.slice(1).some((h) => inRing(x, y, h));
    const mappedPolys = mapped.map((b) => {
      const rings = b.footprint.map(toLocal);
      return { rings, box: new THREE.Box2().setFromPoints(rings[0]) };
    });
    let worst = 0;
    for (const b of lidar) {
      const rings = b.footprint.map(toLocal);
      const box = new THREE.Box2().setFromPoints(rings[0]);
      const near = mappedPolys.filter((m) => m.box.intersectsBox(box));
      if (near.length === 0) continue;
      const counts = new Map<number, number>();
      for (let x = Math.ceil(box.min.x) + 0.5; x < box.max.x; x += 1) {
        for (let y = Math.ceil(box.min.y) + 0.5; y < box.max.y; y += 1) {
          if (!inPoly(x, y, rings)) continue;
          near.forEach((m, k) => {
            if (inPoly(x, y, m.rings)) counts.set(k, (counts.get(k) ?? 0) + 1);
          });
        }
      }
      for (const c of counts.values()) worst = Math.max(worst, c);
    }
    expect(worst).toBeLessThan(2);
  });
});
