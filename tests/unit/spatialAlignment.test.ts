import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  LocalGeoProjection,
  lonLatToMercator,
} from '@/geo/projections';
import {
  ChunkDataSchema,
  ChunkIndexSchema,
  CityManifestSchema,
  WalkGraphSchema,
} from '@/schemas/citySchema';
import { FoldScheduler } from '@/world/FoldScheduler';
import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { PedestrianRouteGraph } from '@/geo/routeGraph';
import { RouteFollower } from '@/character/RouteFollower';

function loadJson(relPath: string): unknown {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8')
  );
}

describe('Phase 8 QA — Spatial Alignment, Footprint Exclusion & Unfolding', () => {
  it('aligns 100% of Alcobaça OSM building vertices to MapLibre Mercator with < 1mm error', () => {
    const manifest = CityManifestSchema.parse(
      loadJson('public/city-data/alcobaca/manifest.json')
    );
    const chunkIndex = ChunkIndexSchema.parse(
      loadJson('public/city-data/alcobaca/chunk_index.json')
    );
    const proj = new LocalGeoProjection(manifest.mapOrigin);
    const originMerc = lonLatToMercator(
      manifest.mapOrigin.lon,
      manifest.mapOrigin.lat
    );

    let maxErrorM = 0;
    let totalVertices = 0;

    for (const entry of chunkIndex.chunks) {
      const chunk = ChunkDataSchema.parse(
        loadJson(`public${entry.url}`)
      );
      for (const b of chunk.buildings) {
        for (const [lon, lat] of b.footprint[0]) {
          const local = proj.lonLatToLocal(lon, lat, 0);
          // Reconstruct Mercator coordinate exactly as CityWorldLayer does
          const mx = originMerc.x + local.x * proj.meterScale;
          const my = originMerc.y - local.y * proj.meterScale;
          const truth = lonLatToMercator(lon, lat);
          const errM = Math.hypot(
            (mx - truth.x) / proj.meterScale,
            (my - truth.y) / proj.meterScale
          );
          if (errM > maxErrorM) maxErrorM = errM;
          totalVertices++;
        }
      }
    }

    expect(totalVertices).toBeGreaterThan(1000);
    expect(maxErrorM).toBeLessThan(0.001); // < 1 millimeter!
  });

  it('verifies wallPivot * wallContainer inverse hinge transform has 0.000m residual displacement', () => {
    const hingeEdgeMid = new THREE.Vector2(6.4, -4.8);
    const longestAngle = 0.73;

    const wallPivot = new THREE.Group();
    wallPivot.position.set(hingeEdgeMid.x, hingeEdgeMid.y, 0.25);
    wallPivot.rotation.z = longestAngle;

    const cosNeg = Math.cos(-longestAngle);
    const sinNeg = Math.sin(-longestAngle);
    const wallContainer = new THREE.Group();
    wallContainer.rotation.z = -longestAngle;
    wallContainer.position.set(
      -(hingeEdgeMid.x * cosNeg - hingeEdgeMid.y * sinNeg),
      -(hingeEdgeMid.x * sinNeg + hingeEdgeMid.y * cosNeg),
      -0.25
    );
    wallPivot.add(wallContainer);
    wallPivot.updateMatrixWorld(true);

    const testVertex = new THREE.Vector3(3.2, 5.1, 4.0);
    const worldVertex = testVertex.clone().applyMatrix4(wallContainer.matrixWorld);
    expect(worldVertex.distanceTo(testVertex)).toBeLessThan(1e-6);
  });

  it('replaces circular exclusion with exact footprint-based exclusion (excludes Mosteiro wings, preserves nearby houses)', () => {
    const fpGeo = loadJson('public/city-data/alcobaca/osm_footprints.geojson') as {
      features: Array<{ properties: { id: string } }>;
    };
    const ids = new Set(fpGeo.features.map((f) => f.properties.id));

    // Mosteiro complex wings MUST be excluded
    expect(ids.has('osm_way_1120306742')).toBe(false);
    expect(ids.has('osm_way_1120306745')).toBe(false);
    expect(ids.has('osm_way_1120306746')).toBe(false);

    // Real historic houses on Rua Dom Pedro V & Praça Dom Afonso Henriques MUST be preserved
    expect(ids.has('osm_way_1120540586')).toBe(true);
    expect(ids.has('osm_way_1120540615')).toBe(true);
    expect(ids.has('osm_way_1120540616')).toBe(true);
  });

  it('enforces 1.4 m/s default walking pace and controlled intro city-reveal wave', () => {
    const walkRaw = WalkGraphSchema.parse(
      loadJson('public/city-data/alcobaca/pedestrian_graph.json')
    );
    const follower = new RouteFollower(new PedestrianRouteGraph(walkRaw));
    expect(follower.getBaseSpeedMps()).toBeCloseTo(1.4, 2);

    const p0 = follower.step(0, true, 1);
    const p1 = follower.step(1.0, true, 1);
    expect(p1.distanceM - p0.distanceM).toBeCloseTo(1.4, 2);

    const store = new UnfoldStateStore();
    const scheduler = new FoldScheduler(store, 10);
    for (let i = 0; i < 20; i++) {
      scheduler.registerActor({
        id: `b_${i}`,
        x: 0,
        y: 12 + i * 3,
        applyProgress: () => {},
      });
    }
    const queued = scheduler.triggerIntroReveal(0, 0, 0, 8);
    expect(queued).toBe(8);
  });
});
