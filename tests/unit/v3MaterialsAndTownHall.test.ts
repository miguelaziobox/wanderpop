import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PALETTE_HEX } from '@/materials/MaterialPalette';
import { classifyHouseArchetype } from '@/world/BuildingGenerator';
import { TerrainLodCoordinator } from '@/geo/terrainLod';
import { LandmarkManifestSchema } from '@/schemas/citySchema';

describe('Phase 9 / V3 — Shared Masks, House Archetypes, Terrain LOD & Town Hall', () => {
  it('bundles the single 512px packed RGBA shared mask and V3 multi-color facade palette', () => {
    const maskPath = path.resolve(
      process.cwd(),
      'public/textures/packed_RGBA_shared_masks.png'
    );
    expect(fs.existsSync(maskPath)).toBe(true);
    expect(fs.statSync(maskPath).size).toBeGreaterThan(100_000);

    // Verify 4+ distinct wall pigments exist in shared palette
    expect(PALETTE_HEX.lime_white).toBeDefined();
    expect(PALETTE_HEX.ochre_soft).toBeDefined();
    expect(PALETTE_HEX.terracotta_pink).toBeDefined();
    expect(PALETTE_HEX.pale_blue).toBeDefined();
    expect(PALETTE_HEX.townhall_pink).toBe('#D98E80');
  });

  it('classifies all 6 V3 grammatical Portuguese house archetypes deterministically', () => {
    expect(classifyHouseArchetype(5.0, 8.0, 2, 1)).toBe('A1_narrow');
    expect(classifyHouseArchetype(7.5, 8.0, 2, 1)).toBe('A2_standard');
    expect(classifyHouseArchetype(11.0, 5.5, 2, 1)).toBe('A3_shallow_wide');
    expect(classifyHouseArchetype(7.5, 13.0, 2, 1)).toBe('A4_deep');
    expect(classifyHouseArchetype(13.0, 10.0, 3, 1)).toBe('A5_corner');
    expect(classifyHouseArchetype(13.0, 10.0, 3, 2)).toBe('A6_civic_shopfront');
  });

  it('applies Terrain LOD hysteresis cleanly without flicker and reports absent DGT honestly', () => {
    const lod = new TerrainLodCoordinator();
    const r0 = lod.update(10.6, false);
    expect(r0.band).toBe('LOD0_REGIONAL');
    expect(r0.elevationStatus).toBe('absent_flat_datum');

    const r3 = lod.update(16.8, false);
    expect(r3.band).toBe('LOD3_WALKABLE_CITY');

    // Slight zoom jitter right around threshold must stay stable (hysteresis)
    expect(lod.update(15.55, false).band).toBe('LOD3_WALKABLE_CITY');

    const r5 = lod.update(18.1, true);
    expect(r5.band).toBe('LOD5_LANDMARK_FOCUS');
  });

  it('configures Alcobaça Town Hall (Chalet de Oriol Pena) at Praça João de Deus Ramos, distinct from Mosteiro', () => {
    const lmData = LandmarkManifestSchema.parse(
      JSON.parse(
        fs.readFileSync(
          path.resolve(process.cwd(), 'public/city-data/alcobaca/landmarks.json'),
          'utf-8'
        )
      )
    );
    const th = lmData.landmarks.find((l) => l.id === 'camara-municipal-alcobaca');
    const mosteiro = lmData.landmarks.find((l) => l.id === 'mosteiro-alcobaca');
    expect(th).toBeDefined();
    expect(mosteiro).toBeDefined();
    // Phase 11: landmarks are info anchors on their real OSM footprints
    expect(th!.assetStatus).toBe('REAL_FOOTPRINT');
    expect(th!.buildingIds.length).toBe(1);
    expect(th!.info['pt-PT'].description).toContain('Chalet de Oriol Pena');
    // Distinct location (> 300m from Mosteiro plaza)
    expect(Math.abs(th!.position.lat - mosteiro!.position.lat)).toBeGreaterThan(
      0.0025
    );
  });
});
