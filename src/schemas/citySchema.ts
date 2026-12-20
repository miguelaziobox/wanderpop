import { z } from 'zod';

export const GeoCoordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  altitudeM: z.number().optional(),
});
export type GeoCoordinate = z.infer<typeof GeoCoordinateSchema>;

export const FeatureConfidenceSchema = z.enum([
  'measured',
  'derived',
  'estimated',
  'manual',
]);
export type FeatureConfidence = z.infer<typeof FeatureConfidenceSchema>;

export const RoofTypeSchema = z.enum([
  'flat',
  'gable',
  'hip',
  'shed',
  'complex',
  'unknown',
]);
export type RoofType = z.infer<typeof RoofTypeSchema>;

export const SourceCreditSchema = z.object({
  name: z.string(),
  url: z.string().url(),
  license: z.string(),
  acquiredAt: z.string().nullable().optional(),
  usageRightsVerified: z.boolean().default(false),
  notes: z.string().optional(),
});
export type SourceCredit = z.infer<typeof SourceCreditSchema>;

export const LocalizedTextSchema = z.object({
  'pt-PT': z.string(),
  en: z.string(),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const BuildingRecordSchema = z.object({
  id: z.string(),
  // WGS84 [lon, lat] rings, exactly as in the source data: ring 0 = outer (CCW), rings 1..n = holes
  footprint: z.array(z.array(z.tuple([z.number(), z.number()]))),
  centroid: z.tuple([z.number(), z.number()]), // [lon, lat]
  heightM: z.number().positive(),
  heightSource: FeatureConfidenceSchema,
  /** Base of the solid above local ground (building:part min_height); 0 for whole buildings. */
  minHeightM: z.number().nonnegative().default(0),
  /** Manual outlines are local interpretations of street and elevation references. */
  footprintSource: z.enum(['osm', 'overture', 'lidar', 'manual']).default('osm'),
  osmType: z.enum(['way', 'relation', 'overture', 'lidar']).optional(),
  partOf: z.string().nullable().optional(),
  areaM2: z.number().nonnegative().optional(),
  heightMethod: z.string().optional(),
  lidarCheck: z.string().optional(),
  groundElevationM: z.number().default(0).optional(),
  elevationSource: FeatureConfidenceSchema.optional(),
  floors: z.number().int().min(1).max(20),
  roofType: RoofTypeSchema,
  roofPitchDeg: z.number().min(0).max(60).optional(),
  roofColor: z.string(),
  facadeColor: z.string(),
  materialVariant: z.string(),
  isLandmark: z.boolean().default(false),
  landmarkId: z.string().nullable().optional(),
  chunkId: z.string(),
  sourceRefs: z.array(z.string()),
  name: z.string().nullable().optional(),
});
export type BuildingRecord = z.infer<typeof BuildingRecordSchema>;

export const TreeRecordSchema = z.object({
  id: z.string(),
  position: z.tuple([z.number(), z.number()]), // [lon, lat]
  species: z.enum(['olive', 'cypress', 'plane', 'oak', 'pine']),
  heightM: z.number().positive(),
  canopyRadiusM: z.number().positive(),
  chunkId: z.string(),
  source: FeatureConfidenceSchema,
});
export type TreeRecord = z.infer<typeof TreeRecordSchema>;

export const ChunkDataSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  chunkId: z.string(),
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]), // [minLon, minLat, maxLon, maxLat]
  center: z.tuple([z.number(), z.number()]),
  buildings: z.array(BuildingRecordSchema),
  trees: z.array(TreeRecordSchema),
});
export type ChunkData = z.infer<typeof ChunkDataSchema>;

export const ChunkIndexEntrySchema = z.object({
  chunkId: z.string(),
  url: z.string(),
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  center: z.tuple([z.number(), z.number()]),
  buildingCount: z.number().int().nonnegative(),
  treeCount: z.number().int().nonnegative(),
});
export type ChunkIndexEntry = z.infer<typeof ChunkIndexEntrySchema>;

export const ChunkIndexSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  chunkSizeM: z.number().positive(),
  chunks: z.array(ChunkIndexEntrySchema),
});
export type ChunkIndex = z.infer<typeof ChunkIndexSchema>;

export const WalkNodeSchema = z.object({
  id: z.string(),
  lon: z.number(),
  lat: z.number(),
});
export type WalkNode = z.infer<typeof WalkNodeSchema>;

export const WalkEdgeSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  lengthM: z.number().nonnegative(),
  highway: z.string(),
  lanes: z.number().int().positive().optional(),
  name: z.string().nullable().optional(),
  osmId: z.string().optional(),
});
export type WalkEdge = z.infer<typeof WalkEdgeSchema>;

export const WalkGraphSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  nodes: z.array(WalkNodeSchema),
  edges: z.array(WalkEdgeSchema),
  guidedRouteNodeIds: z.array(z.string()),
  entryNodeId: z.string(),
  heroArrivalNodeId: z.string(),
});
export type WalkGraph = z.infer<typeof WalkGraphSchema>;

export const LandmarkRecordSchema = z.object({
  id: z.string(),
  slot: z.enum(['hero', 'town_hall', 'church_a', 'church_b','conceicao','castle','stadium','tennis']),
  type: z.enum(['monastery', 'town_hall', 'church','chapel','sports', 'castle', 'monument']),
  name: LocalizedTextSchema,
  position: GeoCoordinateSchema,
  bearingDeg: z.number().default(0),
  scaleM: z.tuple([z.number(), z.number(), z.number()]).default([1, 1, 1]),
  footprintRadiusM: z.number().positive().default(25),
  excludedOsmIds: z.array(z.string()).optional(),
  sourceReference: z.string().optional(),
  officialFeatureId: z.string().nullable().optional(),
  /** Real building footprints (chunk building ids) this landmark describes. */
  buildingIds: z.array(z.string()).default([]),
  assetStatus: z.enum([
    'REAL_FOOTPRINT',
    'PROCEDURAL_HERO_MODEL',
    'AUTHORED_GLB',
    'STYLIZED_BLOCKOUT',
    'VERIFY_LOCATION_AND_MODEL',
  ]),
  modelUrl: z.string().nullable().optional(),
  info: z.object({
    'pt-PT': z.object({ title: z.string(), description: z.string() }),
    en: z.object({ title: z.string(), description: z.string() }),
  }),
  showMarkerOnlyOnApproach: z.boolean().default(true),
  openInfoOnlyOnClick: z.boolean().default(true),
  approachRadiusM: z.number().positive().default(120),
  cameraFocus: z
    .object({
      center: GeoCoordinateSchema,
      zoom: z.number(),
      pitch: z.number(),
      bearing: z.number(),
    })
    .optional(),
});
export type LandmarkRecord = z.infer<typeof LandmarkRecordSchema>;

export const LandmarkManifestSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  landmarks: z.array(LandmarkRecordSchema),
});
export type LandmarkManifest = z.infer<typeof LandmarkManifestSchema>;

export const CityManifestSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  cityName: z.string(),
  regionalLabel: z.string(),
  countryCode: z.string(),
  isSyntheticSample: z.boolean().default(false),
  dataDisclaimer: LocalizedTextSchema.optional(),
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]), // [minLon, minLat, maxLon, maxLat]
  regionalBounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  sourceCrs: z.string(),
  mapOrigin: GeoCoordinateSchema,
  regionalCamera: z.object({
    center: GeoCoordinateSchema,
    zoom: z.number(),
    pitch: z.number(),
    bearing: z.number(),
  }),
  cityEntryCamera: z.object({
    center: GeoCoordinateSchema,
    zoom: z.number(),
    pitch: z.number(),
    bearing: z.number(),
  }),
  geographyVersion: z.string(),
  acquiredAt: z.string(),
  chunkIndexUrl: z.string(),
  walkGraphUrl: z.string(),
  landmarkManifestUrl: z.string(),
  osmFootprintsUrl: z.string().nullable().optional(),
  terrainGridUrl: z.string().nullable().optional(),
  regionalOverlayUrl: z.string().nullable().optional(),
  overridesUrl: z.string().nullable().optional(),
  sourceCredits: z.array(SourceCreditSchema),
  stats: z
    .object({
      buildingCount: z.number().int().nonnegative(),
      walkNodeCount: z.number().int().nonnegative(),
      walkEdgeCount: z.number().int().nonnegative(),
      treeCount: z.number().int().nonnegative(),
      chunkCount: z.number().int().nonnegative(),
    })
    .optional(),
});
export type CityManifest = z.infer<typeof CityManifestSchema>;

export const BuildingOverrideSchema = z.object({
  heightM: z.number().positive().optional(),
  floors: z.number().int().min(1).max(20).optional(),
  roofType: RoofTypeSchema.optional(),
  roofPitchDeg: z.number().min(0).max(60).optional(),
  facadeColor: z.string().optional(),
  roofColor: z.string().optional(),
  landmarkId: z.string().nullable().optional(),
  notes: z.string().optional(),
});
export type BuildingOverride = z.infer<typeof BuildingOverrideSchema>;

export const CityOverridesFileSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  updatedAt: z.string(),
  overrides: z.record(z.string(), BuildingOverrideSchema),
});
export type CityOverridesFile = z.infer<typeof CityOverridesFileSchema>;

export const TerrainGridSchema = z.object({
  schemaVersion: z.string(),
  cityId: z.string(),
  sourceCrs: z.string(),
  verticalDatum: z.string(),
  originElevationM: z.number(),
  stepM: z.number().positive(),
  cols: z.number().int().min(2),
  rows: z.number().int().min(2),
  boundsWgs84: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  elevationsM: z.array(z.number()),
});
export type TerrainGrid = z.infer<typeof TerrainGridSchema>;
