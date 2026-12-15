import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LocalGeoProjection } from '@/geo/projections';
import type { TerrainGrid } from '@/schemas/citySchema';
import type { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import { LayeredPaperTerrain } from '@/world/TerrainMesh';

function createMockMaterials(): SharedMaterialLibrary {
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xe9d9bd,
    transparent: true,
    opacity: 0.92,
  });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xc49d6e });
  return {
    getTerrainPaperMaterial: () => terrainMat,
    getCardboardEdgeMaterial: () => edgeMat,
  } as unknown as SharedMaterialLibrary;
}

describe('Phase 10 — LayeredPaperTerrain & Bilinear Elevation Sampling', () => {
  const origin = { lat: 39.548594, lon: -8.978628 };
  const proj = new LocalGeoProjection(origin);

  // Build an in-memory 3x3 sloped test grid (~100m x 100m around origin)
  const sw = proj.localToLonLat(-50, -50);
  const ne = proj.localToLonLat(50, 50);
  const slopeGrid: TerrainGrid = {
    schemaVersion: '1.0.0',
    cityId: 'test-slope',
    sourceCrs: 'EPSG:3763',
    verticalDatum: 'Cascais 1938 (Test)',
    originElevationM: 42.0,
    stepM: 50,
    cols: 3,
    rows: 3,
    boundsWgs84: [sw.lon, sw.lat, ne.lon, ne.lat],
    // z = 0 along South row, +5m along Middle row, +10m along North row
    elevationsM: [
      0, 2, 4,
      5, 7, 9,
      10, 12, 14,
    ],
  };

  it('returns 0.0 when no measured DGT terrain grid is loaded and accurate bilinear elevations when loaded', () => {
    const terrain = new LayeredPaperTerrain(createMockMaterials());
    expect(terrain.hasMeasuredTerrain()).toBe(false);
    expect(terrain.sampleElevationAtLocal(0, 0)).toBe(0);

    terrain.loadGrid(slopeGrid, proj);
    expect(terrain.hasMeasuredTerrain()).toBe(true);

    // Corners & center
    expect(terrain.sampleElevationAtLocal(-50, -50)).toBeCloseTo(0, 2);
    expect(terrain.sampleElevationAtLocal(50, -50)).toBeCloseTo(4, 2);
    expect(terrain.sampleElevationAtLocal(0, 0)).toBeCloseTo(7, 2);
    expect(terrain.sampleElevationAtLocal(50, 50)).toBeCloseTo(14, 2);

    // Midpoint bilinear interpolation between (0,0)=7 and (50,50)=14 -> (25,25)=10.5
    expect(terrain.sampleElevationAtLocal(25, 25)).toBeCloseTo(10.5, 2);

    // Outside grid bounds safely falls back to 0
    expect(terrain.sampleElevationAtLocal(200, 200)).toBe(0);
  });

  it('switches progressive LOD coarse/fine meshes and fades smoothly at regional zoom', () => {
    const terrain = new LayeredPaperTerrain(createMockMaterials());
    terrain.loadGrid(slopeGrid, proj);

    // Regional zoom: hidden
    terrain.updateLod(10.6, 'LOD0_REGIONAL');
    expect(terrain.root.visible).toBe(false);

    // Approach LOD2: visible, coarse mesh active
    terrain.updateLod(14.5, 'LOD2_RAISED_TOWN');
    expect(terrain.root.visible).toBe(true);
    const fineAtLod2 = terrain.root.children[0] as THREE.Mesh;
    const coarseAtLod2 = terrain.root.children[1] as THREE.Mesh;
    expect(fineAtLod2.visible).toBe(false);
    expect(coarseAtLod2.visible).toBe(true);

    // City LOD3: fine mesh active
    terrain.updateLod(16.8, 'LOD3_WALKABLE_CITY');
    expect(fineAtLod2.visible).toBe(true);
    expect(coarseAtLod2.visible).toBe(false);

    // Clean disposal resets state
    terrain.dispose();
    expect(terrain.hasMeasuredTerrain()).toBe(false);
    expect(terrain.root.visible).toBe(false);
  });
});
