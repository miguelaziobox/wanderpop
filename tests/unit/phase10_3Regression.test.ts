import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { computeTravelerVisibility } from '@/camera/travelerVisibility';
import { buildDrapedRoadVertices } from '@/world/RoadDraper';
import { LocalGeoProjection } from '@/geo/projections';
import {
  ARTISAN_PROTOTYPE_OSM_ID,
  buildArtisanModularHouse,
} from '@/world/ArtisanHousePrototype';
import { ChunkDataSchema, CityManifestSchema } from '@/schemas/citySchema';
import { PALETTE_HEX, type SharedMaterialLibrary } from '@/materials/MaterialPalette';

function createHeadlessMaterials(): SharedMaterialLibrary {
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const getOrCreate = (key: string, colorKey: string) => {
    const existing = cache.get(key);
    if (existing) return existing;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE_HEX[colorKey] ?? '#E9D9BD'),
    });
    cache.set(key, mat);
    return mat;
  };

  return {
    getFacadeMaterial: (c: string) => getOrCreate(`facade:${c}`, c),
    getCardboardEdgeMaterial: (c = 'cardboard_core') =>
      getOrCreate(`cardboard:${c}`, c),
    getLightWoodMaterial: (c = 'wood_ply_inner') =>
      getOrCreate(`wood:${c}`, c),
    getRoofMaterial: (c: string) => getOrCreate(`roof:${c}`, c),
    getFlatMaterial: (c: string) => getOrCreate(`flat:${c}`, c),
  } as unknown as SharedMaterialLibrary;
}

describe('Phase 10.3 — Traveler Uniqueness, Steep-Slope Roads & Artisan House Prototype', () => {
  it('guarantees exactly one visible traveler representation in regional vs city/landmark modes', () => {
    // Regional map: 2D pin visible, 3D hidden
    const reg = computeTravelerVisibility(10.6, 'REGIONAL_EXPLORE');
    expect(reg.showRegional2d).toBe(true);
    expect(reg.regionalOpacity).toBe(1);
    expect(reg.show3dTraveler).toBe(false);

    // City walk at zoom 18+: 2D pin must NEVER remain visible alongside 3D traveler
    const walk = computeTravelerVisibility(19.25, 'CITY_WALK');
    expect(walk.showRegional2d).toBe(false);
    expect(walk.regionalOpacity).toBe(0);
    expect(walk.show3dTraveler).toBe(true);
    expect(walk.traveler3dScale).toBe(1);

    // Landmark focus even at medium zoom: only 3D traveler allowed
    const lm = computeTravelerVisibility(14.5, 'LANDMARK_FOCUS');
    expect(lm.showRegional2d).toBe(false);
    expect(lm.regionalOpacity).toBe(0);
    expect(lm.show3dTraveler).toBe(true);

    // Regression against zoom=18.65 + CITY_WALK where duplicate pin lingered in 10.2
    const walkDemo = computeTravelerVisibility(18.65, 'CITY_WALK');
    expect(walkDemo.showRegional2d).toBe(false);
    expect(walkDemo.show3dTraveler).toBe(true);
  });

  it('prevents road ribbons from clipping below steep sloped and convex hillside terrain', () => {
    const manifest = CityManifestSchema.parse(
      JSON.parse(
        fs.readFileSync(
          path.resolve(process.cwd(), 'public/city-data/alcobaca/manifest.json'),
          'utf-8'
        )
      )
    );
    const proj = new LocalGeoProjection(manifest.mapOrigin);

    const pStart = proj.localToLonLat(-30, -20);
    const pEnd = proj.localToLonLat(35, 25);

    // Steep diagonal hillside + sharp convex bump centered on the road centerline
    const steepConvexTerrain = (x: number, y: number) =>
      12 + x * 0.25 + y * 0.18 + 1.8 * Math.exp(-((x * x + y * y) / 90));

    const { casingVerts, surfaceVerts } = buildDrapedRoadVertices(
      {
        nodes: [
          { id: 'n1', lon: pStart.lon, lat: pStart.lat, degree: 1 },
          { id: 'n2', lon: pEnd.lon, lat: pEnd.lat, degree: 1 },
        ],
        edges: [
          {
            from: 'n1',
            to: 'n2',
            distanceM: Math.hypot(65, 45),
            highway: 'residential',
          },
        ],
      },
      proj,
      steepConvexTerrain,
      null
    );

    expect(casingVerts.length).toBeGreaterThan(0);
    expect(surfaceVerts.length).toBeGreaterThan(0);

    // Every single vertex of casing and road surface must stay cleanly above terrain
    for (let i = 0; i < casingVerts.length; i += 3) {
      const vx = casingVerts[i];
      const vy = casingVerts[i + 1];
      const vz = casingVerts[i + 2];
      expect(vz - steepConvexTerrain(vx, vy)).toBeGreaterThanOrEqual(0.119);
    }
    for (let i = 0; i < surfaceVerts.length; i += 3) {
      const vx = surfaceVerts[i];
      const vy = surfaceVerts[i + 1];
      const vz = surfaceVerts[i + 2];
      expect(vz - steepConvexTerrain(vx, vy)).toBeGreaterThanOrEqual(0.169);
    }
  });

  it('builds the final-quality Artisan House Prototype on real OSM osm_way_530379450 with staged unfolding and low draw calls', () => {
    const manifest = CityManifestSchema.parse(
      JSON.parse(
        fs.readFileSync(
          path.resolve(process.cwd(), 'public/city-data/alcobaca/manifest.json'),
          'utf-8'
        )
      )
    );
    const chunk = ChunkDataSchema.parse(
      JSON.parse(
        fs.readFileSync(
          path.resolve(
            process.cwd(),
            'public/city-data/alcobaca/chunks/c_-3_-1.json'
          ),
          'utf-8'
        )
      )
    );

    const rec = chunk.buildings.find((b) => b.id === ARTISAN_PROTOTYPE_OSM_ID);
    expect(rec).toBeDefined();

    const proj = new LocalGeoProjection(manifest.mapOrigin);
    const mats = createHeadlessMaterials();
    const actor = buildArtisanModularHouse(rec!, undefined, proj, mats);

    // Matches exact OSM centroid in local coordinates (< 1 mm)
    const expectedCenter = proj.lonLatToLocal(
      rec!.centroid[0],
      rec!.centroid[1],
      rec!.groundElevationM ?? 0
    );
    expect(actor.x).toBeCloseTo(expectedCenter.x, 4);
    expect(actor.y).toBeCloseTo(expectedCenter.y, 4);

    // Choreography checkpoints
    actor.applyProgress(0);
    expect(actor.root.visible).toBe(false);

    actor.applyProgress(0.35);
    expect(actor.root.visible).toBe(true);

    actor.applyProgress(0.65);
    expect(actor.root.visible).toBe(true);

    actor.applyProgress(1.0);
    let visibleMeshCount = 0;
    actor.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) {
        visibleMeshCount++;
        const mat = obj.material as THREE.MeshStandardMaterial;
        expect(mat.normalMap).toBeNull();
      }
    });
    expect(visibleMeshCount).toBeGreaterThanOrEqual(14);
    expect(visibleMeshCount).toBeLessThanOrEqual(25);

    const baked = actor.extractBakedParts();
    expect(baked.length).toBe(visibleMeshCount);
    for (const part of baked) part.geometry.dispose();

    actor.dispose();
  });
});
