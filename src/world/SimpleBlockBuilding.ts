import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildingRecord } from '@/schemas/citySchema';
import type { LocalGeoProjection } from '@/geo/projections';

/**
 * Phase 11 — geographically exact, static "simple block" buildings.
 *
 * Each building is ONE straight extrusion of its exact footprint (outer ring + holes), from
 * `groundElevationM + minHeightM` to `groundElevationM + heightM`. No bevel, rim, roof,
 * plinth, overhang, per-building transform or animation: every bottom vertex is exactly the
 * source footprint vertex projected with the same Web Mercator math MapLibre uses.
 *
 * Coordinates are local metres (East = +X, North = +Y, Up = +Z) relative to `anchor`
 * (the chunk's local origin), so a whole chunk can be merged into a single mesh.
 */

export const SIMPLE_MIN_SOLID_HEIGHT_M = 0.5;

export interface LocalAnchor {
  x: number;
  y: number;
}

function ringToLocal(
  ring: Array<[number, number]>,
  projection: LocalGeoProjection,
  anchor: LocalAnchor
): THREE.Vector2[] {
  const pts = ring.map(([lon, lat]) => {
    const p = projection.lonLatToLocal(lon, lat, 0);
    return new THREE.Vector2(p.x - anchor.x, p.y - anchor.y);
  });
  // Tolerate closed rings (first vertex repeated)
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
  return pts;
}

/** Shape with holes; Three.js fixes ring winding itself (outer/holes) when extruding. */
export function footprintToShape(
  record: Pick<BuildingRecord, 'footprint'>,
  projection: LocalGeoProjection,
  anchor: LocalAnchor
): THREE.Shape | null {
  const [outer, ...holes] = record.footprint;
  if (!outer) return null;
  const outerPts = ringToLocal(outer, projection, anchor);
  if (outerPts.length < 3) return null;
  const shape = new THREE.Shape(outerPts);
  for (const h of holes) {
    const hp = ringToLocal(h, projection, anchor);
    if (hp.length >= 3) shape.holes.push(new THREE.Path(hp));
  }
  return shape;
}

export function solidVerticalExtent(
  record: Pick<BuildingRecord, 'heightM' | 'minHeightM' | 'groundElevationM'>
): { baseZ: number; topZ: number } {
  const ground = record.groundElevationM ?? 0;
  const minH = record.minHeightM ?? 0;
  const top = Math.max(record.heightM, minH + SIMPLE_MIN_SOLID_HEIGHT_M);
  return { baseZ: ground + minH, topZ: ground + top };
}

/**
 * Non-indexed geometry (position + normal + buildingIndex) for one building, or null if the
 * footprint is degenerate.
 */
export function buildSimpleBlockGeometry(
  record: BuildingRecord,
  projection: LocalGeoProjection,
  anchor: LocalAnchor,
  buildingIndex: number
): THREE.BufferGeometry | null {
  const shape = footprintToShape(record, projection, anchor);
  if (!shape) return null;
  const { baseZ, topZ } = solidVerticalExtent(record);
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth: topZ - baseZ,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  raw.translate(0, 0, baseZ);

  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.deleteAttribute('uv');
  geo.clearGroups();
  const count = geo.getAttribute('position').count;
  if (count === 0) {
    geo.dispose();
    return null;
  }
  geo.setAttribute(
    'buildingIndex',
    new THREE.Float32BufferAttribute(new Float32Array(count).fill(buildingIndex), 1)
  );
  return geo;
}

export interface SimpleChunkMeshes {
  /** Merged solid mesh (null if the chunk has no valid buildings) */
  solid: THREE.Mesh | null;
  /** Merged crease/outline lines so block shapes stay legible without textures */
  edges: THREE.LineSegments | null;
  /** buildingIndex -> record, for picking via the `buildingIndex` vertex attribute */
  records: BuildingRecord[];
  geometries: THREE.BufferGeometry[];
}

export function buildSimpleChunk(
  buildings: BuildingRecord[],
  projection: LocalGeoProjection,
  anchor: LocalAnchor,
  solidMaterial: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial
): SimpleChunkMeshes {
  const solids: THREE.BufferGeometry[] = [];
  const edgeParts: THREE.BufferGeometry[] = [];
  const records: BuildingRecord[] = [];

  for (const b of buildings) {
    const idx = records.length;
    const g = buildSimpleBlockGeometry(b, projection, anchor, idx);
    if (!g) continue;
    records.push(b);
    solids.push(g);
    const e = new THREE.EdgesGeometry(g, 25);
    edgeParts.push(e);
  }

  const geometries: THREE.BufferGeometry[] = [];
  let solid: THREE.Mesh | null = null;
  let edges: THREE.LineSegments | null = null;

  if (solids.length > 0) {
    const merged = mergeGeometries(solids, false);
    for (const g of solids) g.dispose();
    if (merged) {
      merged.computeBoundingSphere();
      geometries.push(merged);
      solid = new THREE.Mesh(merged, solidMaterial);
      solid.userData.simpleChunk = true;
    }
  }
  if (edgeParts.length > 0) {
    const mergedEdges = mergeGeometries(edgeParts, false);
    for (const g of edgeParts) g.dispose();
    if (mergedEdges) {
      geometries.push(mergedEdges);
      edges = new THREE.LineSegments(mergedEdges, edgeMaterial);
      edges.raycast = () => undefined; // picking goes through the solid mesh only
    }
  }
  return { solid, edges, records, geometries };
}
