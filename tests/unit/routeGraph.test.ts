import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  ChunkIndexSchema,
  CityManifestSchema,
  LandmarkManifestSchema,
  WalkGraphSchema,
} from '@/schemas/citySchema';
import { PedestrianRouteGraph } from '@/geo/routeGraph';

function loadJson(relPath: string): unknown {
  const full = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(full, 'utf-8'));
}

describe('Real OSM city datasets & pedestrian graph', () => {
  it('validates Alcobaça manifest, 8 distinct landmarks, exact PT-PT copy, and motorway-free walk graph', () => {
    const manifest = CityManifestSchema.parse(
      loadJson('public/city-data/alcobaca/manifest.json')
    );
    expect(manifest.cityId).toBe('alcobaca');
    expect(manifest.isSyntheticSample).toBe(false);
    expect((manifest.stats?.buildingCount ?? 0)).toBeGreaterThanOrEqual(100);

    const chunkIdx = ChunkIndexSchema.parse(
      loadJson('public/city-data/alcobaca/chunk_index.json')
    );
    expect(chunkIdx.chunks.length).toBeGreaterThan(0);

    const landmarks = LandmarkManifestSchema.parse(
      loadJson('public/city-data/alcobaca/landmarks.json')
    );
    expect(landmarks.landmarks.length).toBe(8);
    expect(new Set(landmarks.landmarks.map(l=>l.id)).size).toBe(8);
    expect(landmarks.landmarks.filter(l=>l.type==='chapel')).toHaveLength(1);
    expect(landmarks.landmarks.filter(l=>l.type==='castle')).toHaveLength(1);
    expect(landmarks.landmarks.filter(l=>l.type==='sports')).toHaveLength(2);

    const mosteiro = landmarks.landmarks.find((l) => l.id === 'mosteiro-alcobaca');
    expect(mosteiro).toBeDefined();
    expect(mosteiro!.info['pt-PT'].title).toBe('Mosteiro de Alcobaça');
    expect(mosteiro!.info['pt-PT'].description).toBe(
      'Mosteiro cisterciense, Património Mundial da UNESCO'
    );
    expect(mosteiro!.openInfoOnlyOnClick).toBe(true);

    // Ensure the abbey church is not counted twice
    const churchNames = landmarks.landmarks
      .filter((l) => l.type === 'church')
      .map((l) => l.name['pt-PT'].toLowerCase());
    expect(churchNames.length).toBe(2);
    expect(churchNames.every((n) => !n.includes('santa maria de alcobaça'))).toBe(
      true
    );

    const walkRaw = WalkGraphSchema.parse(
      loadJson('public/city-data/alcobaca/pedestrian_graph.json')
    );
    expect(
      walkRaw.edges.some(
        (e) => e.highway.includes('motorway') || e.highway.includes('trunk')
      )
    ).toBe(false);

    const graph = new PedestrianRouteGraph(walkRaw);
    const waypoints = graph.getGuidedWaypoints();
    expect(waypoints.length).toBeGreaterThan(5);
    const totalDist = waypoints[waypoints.length - 1].cumDistM;
    expect(totalDist).toBeGreaterThan(200);

    const mid = PedestrianRouteGraph.sampleRoute(waypoints, totalDist * 0.5);
    expect(mid.progress).toBeCloseTo(0.5, 2);
  });

  it('validates second multi-city dataset (Óbidos) using the exact same schemas', () => {
    const manifest = CityManifestSchema.parse(
      loadJson('public/city-data/obidos/manifest.json')
    );
    expect(manifest.cityId).toBe('obidos');
    expect((manifest.stats?.buildingCount ?? 0)).toBeGreaterThanOrEqual(100);
  });
});
