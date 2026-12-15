import * as THREE from 'three';
import type { BuildingOverride, BuildingRecord } from '@/schemas/citySchema';
import { LocalGeoProjection, normalizeCCWRing } from '@/geo/projections';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import {
  ARTISAN_PROTOTYPE_OSM_ID,
  buildArtisanModularHouse,
} from '@/world/ArtisanHousePrototype';
import {
  easeOutBackSoft,
  easeOutCubic,
  hashString,
  mergeGeometryGroup as mergeGroup,
  normalizeForMerge,
} from '@/world/buildingGeometryUtils';

export interface StaticMeshPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

export type HouseArchetype =
  | 'A1_narrow'
  | 'A2_standard'
  | 'A3_shallow_wide'
  | 'A4_deep'
  | 'A5_corner'
  | 'A6_civic_shopfront';

export function classifyHouseArchetype(
  spanU: number,
  spanV: number,
  floors: number,
  seed: number
): HouseArchetype {
  const ratio = spanU / Math.max(1, spanV);
  if (spanU <= 6.2 && floors >= 2) return 'A1_narrow';
  if (ratio > 1.75 && spanV <= 7.5) return 'A3_shallow_wide';
  if (spanU >= 11.5 && spanV >= 8.5 && floors >= 2) {
    return seed % 2 === 0 ? 'A6_civic_shopfront' : 'A5_corner';
  }
  if (spanV >= 11.0 && spanU <= 8.5) return 'A4_deep';
  return 'A2_standard';
}

export interface AnimatedBuildingActor {
  id: string;
  chunkId: string;
  record: BuildingRecord;
  x: number;
  y: number;
  root: THREE.Group;
  applyProgress: (t: number, reducedMotion?: boolean) => void;
  /** Collects world-space (chunk-local) static geometry parts for chunk-level baking once OPEN. */
  extractBakedParts: () => StaticMeshPart[];
  dispose: () => void;
}

// Shared geometry & easing helpers live in @/world/buildingGeometryUtils

/**
 * Generates a differentiated Portuguese paper-and-wood building directly from its
 * real OSM polygon footprint with:
 * - Exact 0.000m inverse hinge-pivot registration (no street drift!)
 * - Footprint-clipped roofs for irregular polygons (no road overhangs!)
 * - Per-material merged detail meshes (~6 draw calls while unfolding, 0 after chunk baking!)
 * - Cut-wood tab/slot cornice notches for close-up visual fidelity.
 */
export function buildProceduralBuilding(
  rawRecord: BuildingRecord,
  override: BuildingOverride | undefined,
  projection: LocalGeoProjection,
  materials: SharedMaterialLibrary
): AnimatedBuildingActor {
  if (rawRecord.id === ARTISAN_PROTOTYPE_OSM_ID) {
    return buildArtisanModularHouse(rawRecord, override, projection, materials);
  }

  const record: BuildingRecord = override
    ? { ...rawRecord, ...override }
    : rawRecord;

  const centroidLocal = projection.lonLatToLocal(
    record.centroid[0],
    record.centroid[1],
    record.groundElevationM ?? 0
  );

  const root = new THREE.Group();
  root.position.set(centroidLocal.x, centroidLocal.y, centroidLocal.z);
  root.userData.buildingId = record.id;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  // Convert outer ring into local coordinates relative to building centroid
  const outerWgs = record.footprint[0] ?? [];
  const ccwWgs = normalizeCCWRing(outerWgs);
  const pts2D: THREE.Vector2[] = ccwWgs.map(([lon, lat]) => {
    const p = projection.lonLatToLocal(lon, lat, 0);
    return new THREE.Vector2(p.x - centroidLocal.x, p.y - centroidLocal.y);
  });

  if (pts2D.length < 3) {
    pts2D.push(
      new THREE.Vector2(-4, -3),
      new THREE.Vector2(4, -3),
      new THREE.Vector2(4, 3),
      new THREE.Vector2(-4, 3)
    );
  }

  // Compute polygon area & longest edge (primary facade axis & hinge)
  let polyArea = 0;
  let longestLen = 0;
  let longestAngle = 0;
  let hingeEdgeMid = new THREE.Vector2(0, 0);
  for (let i = 0; i < pts2D.length; i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    polyArea += a.x * b.y - b.x * a.y;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len > longestLen) {
      longestLen = len;
      longestAngle = Math.atan2(dy, dx);
      hingeEdgeMid = new THREE.Vector2((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
    }
  }
  polyArea = Math.abs(polyArea) * 0.5;

  const h = Math.max(2.6, record.heightM);
  const floors = Math.max(1, record.floors);
  const seed = hashString(record.id);

  // 1. Base paper/cardboard foundation plinth (extends 2.2m down so sloped terrain corners never float)
  const footprintShape = new THREE.Shape(pts2D);
  const baseGeo = trackGeo(
    new THREE.ExtrudeGeometry(footprintShape, {
      depth: 2.48,
      bevelEnabled: false,
    })
  );
  baseGeo.translate(0, 0, -2.2);
  const baseMat = materials.getCardboardEdgeMaterial('cardboard_core');
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.userData.buildingId = record.id;
  root.add(baseMesh);

  // 2. Wall body hinged along the longest edge
  // CRITICAL MATH: wallPivot applies T(m) * R_z(a).
  // Its EXACT inverse is R_z(-a) * T(-m), which in Three.js T(pos) * R(rot) form is:
  //   rot = -a, pos = -R_z(-a) * m
  // This guarantees 0.000m displacement when wallPivot.rotation.x === 0!
  const wallPivot = new THREE.Group();
  wallPivot.position.set(hingeEdgeMid.x, hingeEdgeMid.y, 0.25);
  wallPivot.rotation.z = longestAngle;
  root.add(wallPivot);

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

  const wallGeo = trackGeo(
    new THREE.ExtrudeGeometry(footprintShape, {
      depth: h,
      bevelEnabled: false,
    })
  );
  const facadeMat = materials.getFacadeMaterial(record.facadeColor);
  const wallMesh = new THREE.Mesh(wallGeo, facadeMat);
  wallMesh.position.z = 0.25;
  wallMesh.userData.buildingId = record.id;
  wallContainer.add(wallMesh);

  // Thin cut-wood cornice & notched tab-joint rim at top of walls
  const rimGeos: THREE.BufferGeometry[] = [];
  const rimBase = new THREE.ExtrudeGeometry(footprintShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.12,
    bevelSegments: 1,
  });
  rimBase.translate(0, 0, h + 0.16);
  rimGeos.push(rimBase);

  // Subtle laser-cut wood tab-joint teeth along top wall edges (reference image 04)
  for (let i = 0; i < Math.min(pts2D.length, 6); i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const edgeLen = Math.hypot(dx, dy);
    if (edgeLen < 3.5) continue;
    const edgeAngle = Math.atan2(dy, dx);
    const tabs = Math.min(4, Math.max(2, Math.floor(edgeLen / 3.4)));
    for (let t = 0; t < tabs; t++) {
      const frac = (t + 0.5) / tabs;
      const tab = new THREE.BoxGeometry(0.45, 0.26, 0.22);
      tab.rotateZ(edgeAngle);
      tab.translate(a.x + dx * frac, a.y + dy * frac, h + 0.34);
      rimGeos.push(tab);
    }
  }
  const mergedRimGeo = mergeGroup(rimGeos);
  for (const g of rimGeos) g.dispose();
  const rimMat = materials.getLightWoodMaterial('wood_ply_inner');
  if (mergedRimGeo) {
    trackGeo(mergedRimGeo);
    const rimMesh = new THREE.Mesh(mergedRimGeo, rimMat);
    wallContainer.add(rimMesh);
  }

  // 3. Procedural facade details — MERGED by material into 1 draw call per detail type!
  const detailsGroup = new THREE.Group();
  wallContainer.add(detailsGroup);

  const windowMat = materials.getFlatMaterial('window_glass', 0.65);
  const frameMat = materials.getLightWoodMaterial('window_frame');
  const doorMat = materials.getFlatMaterial(
    seed % 2 === 0 ? 'door_sage' : 'door_wood',
    0.88
  );
  const shutterMat = materials.getFlatMaterial(
    seed % 3 === 0 ? 'shutter_blue' : 'shutter_sage',
    0.88
  );
  const balconyMat = materials.getFlatMaterial('balcony_iron', 0.78);

  const windowGeos: THREE.BufferGeometry[] = [];
  const sillGeos: THREE.BufferGeometry[] = [];
  const doorGeos: THREE.BufferGeometry[] = [];
  const shutterGeos: THREE.BufferGeometry[] = [];
  const balconyGeos: THREE.BufferGeometry[] = [];

  const hasBalconies =
    record.materialVariant === 'paper_balcony' || (floors >= 2 && seed % 3 === 0);
  const hasShutters = seed % 5 < 2;

  const maxDetailedEdges = Math.min(pts2D.length, 6);
  for (let i = 0; i < maxDetailedEdges; i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const edgeLen = Math.hypot(dx, dy);
    if (edgeLen < 4.2) continue;

    // Outward normal for CCW polygon: (dy, -dx) / len
    const nx = dy / edgeLen;
    const ny = -dx / edgeLen;
    const edgeAngle = Math.atan2(dy, dx);

    const baySpacing = 2.6;
    const bays = Math.max(1, Math.min(6, Math.floor((edgeLen - 1.2) / baySpacing)));
    const floorH = h / floors;

    for (let fl = 0; fl < floors; fl++) {
      const zCenter = 0.25 + fl * floorH + floorH * 0.54;
      for (let bay = 0; bay < bays; bay++) {
        const frac = (bay + 0.5) / bays;
        const px = a.x + dx * frac + nx * 0.08;
        const py = a.y + dy * frac + ny * 0.08;

        const isDoor = fl === 0 && bay === Math.floor(bays / 2) && i === 0;
        if (isDoor) {
          const doorH = Math.min(2.25, floorH * 0.82);
          const g = new THREE.BoxGeometry(1.15, 0.14, doorH);
          g.rotateZ(edgeAngle);
          g.translate(px, py, 0.25 + doorH * 0.5);
          doorGeos.push(g);
        } else {
          const winW = 0.92;
          const winH = Math.min(1.45, floorH * 0.54);
          const wg = new THREE.BoxGeometry(winW, 0.1, winH);
          wg.rotateZ(edgeAngle);
          wg.translate(px, py, zCenter);
          windowGeos.push(wg);

          const sg = new THREE.BoxGeometry(winW + 0.24, 0.16, 0.12);
          sg.rotateZ(edgeAngle);
          sg.translate(px + nx * 0.04, py + ny * 0.04, zCenter - winH * 0.5 - 0.06);
          sillGeos.push(sg);

          if (hasShutters && !hasBalconies) {
            const tx = dx / edgeLen;
            const ty = dy / edgeLen;
            for (const side of [-1, 1]) {
              const shg = new THREE.BoxGeometry(0.32, 0.08, winH);
              shg.rotateZ(edgeAngle);
              shg.translate(
                px + tx * side * (winW * 0.5 + 0.18) + nx * 0.03,
                py + ty * side * (winW * 0.5 + 0.18) + ny * 0.03,
                zCenter
              );
              shutterGeos.push(shg);
            }
          }

          if (hasBalconies && fl === 1 && bay % 2 === 0) {
            const bg = new THREE.BoxGeometry(winW + 0.36, 0.36, 0.52);
            bg.rotateZ(edgeAngle);
            bg.translate(px + nx * 0.22, py + ny * 0.22, zCenter - winH * 0.35);
            balconyGeos.push(bg);
          }
        }
      }
    }
  }

  const mountMerged = (
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    parent: THREE.Group
  ) => {
    const merged = mergeGroup(geos);
    for (const g of geos) g.dispose();
    if (merged) {
      trackGeo(merged);
      parent.add(new THREE.Mesh(merged, mat));
    }
  };

  mountMerged(windowGeos, windowMat, detailsGroup);
  mountMerged(sillGeos, frameMat, detailsGroup);
  mountMerged(doorGeos, doorMat, detailsGroup);
  mountMerged(shutterGeos, shutterMat, detailsGroup);
  mountMerged(balconyGeos, balconyMat, detailsGroup);

  // 4. Roof group (descends and locks into wall grooves)
  const roofGroup = new THREE.Group();
  roofGroup.position.z = h + 0.35;
  root.add(roofGroup);

  const roofMat = materials.getRoofMaterial(record.roofColor);

  // Compute oriented bounding box along longestAngle
  const cosA = Math.cos(-longestAngle);
  const sinA = Math.sin(-longestAngle);
  let minU = Infinity,
    maxU = -Infinity,
    minV = Infinity,
    maxV = -Infinity;
  for (const p of pts2D) {
    const u = p.x * cosA - p.y * sinA;
    const v = p.x * sinA + p.y * cosA;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const spanU = Math.max(2.5, maxU - minU);
  const spanV = Math.max(2.5, maxV - minV);
  const bboxArea = spanU * spanV;
  const isIrregularFootprint = polyArea > 0 && bboxArea / polyArea > 1.38;

  let applyRoofParts: ((roofT: number, reducedMotion: boolean) => void) | null = null;

  if (record.roofType === 'flat' || isIrregularFootprint) {
    // Footprint-exact beveled terracotta cap — NEVER overhangs streets on L-shaped/courtyard buildings!
    const capGeo = trackGeo(
      new THREE.ExtrudeGeometry(footprintShape, {
        depth: isIrregularFootprint ? 0.95 : 0.35,
        bevelEnabled: isIrregularFootprint,
        bevelThickness: 0.45,
        bevelSize: -0.35,
        bevelSegments: 1,
      })
    );
    roofGroup.add(new THREE.Mesh(capGeo, roofMat));
  } else {
    const midU = (minU + maxU) * 0.5;
    const midV = (minV + maxV) * 0.5;
    const roofLocal = new THREE.Group();
    roofLocal.rotation.z = longestAngle;
    roofLocal.position.set(
      midU * Math.cos(longestAngle) - midV * Math.sin(longestAngle),
      midU * Math.sin(longestAngle) + midV * Math.cos(longestAngle),
      0
    );
    roofGroup.add(roofLocal);

    const pitchRad = ((record.roofPitchDeg ?? 25) * Math.PI) / 180;
    const ridgeH = Math.min(3.8, Math.max(1.0, spanV * 0.5 * Math.tan(pitchRad)));

    if (record.roofType === 'shed') {
      const shedShape = new THREE.Shape();
      shedShape.moveTo(-spanV * 0.5, 0);
      shedShape.lineTo(spanV * 0.5, 0);
      shedShape.lineTo(spanV * 0.5, ridgeH * 0.8);
      shedShape.closePath();
      const shedGeo = trackGeo(
        new THREE.ExtrudeGeometry(shedShape, {
          depth: spanU + 0.3,
          bevelEnabled: false,
        })
      );
      shedGeo.rotateX(Math.PI / 2);
      shedGeo.rotateZ(Math.PI / 2);
      shedGeo.translate(-spanU * 0.5 - 0.15, 0, 0);
      roofLocal.add(new THREE.Mesh(shedGeo, roofMat));
    } else {
      // Split gable roof into TWO SEPARATE descending & tilting roof-slope halves + ridge cap
      // so the assembly reads clearly like handcrafted cut-wood/paper sheets docking into place!
      const halfSpanV = spanV * 0.52;
      const slopeLen = Math.hypot(halfSpanV, ridgeH) + 0.16;
      const slopeAngle = Math.atan2(ridgeH, halfSpanV);

      const leftPivot = new THREE.Group();
      leftPivot.position.set(0, -halfSpanV, 0);
      const leftPanelGeo = trackGeo(
        new THREE.BoxGeometry(spanU + 0.38, slopeLen, 0.2)
      );
      leftPanelGeo.translate(0, slopeLen * 0.5, 0);
      leftPivot.add(new THREE.Mesh(leftPanelGeo, roofMat));
      roofLocal.add(leftPivot);

      const rightPivot = new THREE.Group();
      rightPivot.position.set(0, halfSpanV, 0);
      const rightPanelGeo = trackGeo(
        new THREE.BoxGeometry(spanU + 0.38, slopeLen, 0.2)
      );
      rightPanelGeo.translate(0, -slopeLen * 0.5, 0);
      rightPivot.add(new THREE.Mesh(rightPanelGeo, roofMat));
      roofLocal.add(rightPivot);

      // Triangular paper gable end-walls closing the roof ends cleanly
      const gableTriShape = new THREE.Shape();
      gableTriShape.moveTo(-spanV * 0.49, 0);
      gableTriShape.lineTo(spanV * 0.49, 0);
      gableTriShape.lineTo(0, ridgeH);
      gableTriShape.closePath();
      const endTriGeo = trackGeo(
        new THREE.ExtrudeGeometry(gableTriShape, {
          depth: 0.16,
          bevelEnabled: false,
        })
      );
      endTriGeo.rotateX(Math.PI / 2);
      endTriGeo.rotateZ(Math.PI / 2);
      const gableEnds = new THREE.Group();
      const endFront = new THREE.Mesh(endTriGeo, facadeMat);
      endFront.position.x = -spanU * 0.5;
      const endBack = new THREE.Mesh(endTriGeo, facadeMat);
      endBack.position.x = spanU * 0.5 - 0.16;
      gableEnds.add(endFront, endBack);
      roofLocal.add(gableEnds);

      // Cut-wood ridge beam cap + optional chimney dock right after roof halves seat
      const ridgeGroup = new THREE.Group();
      const ridgeGeo = trackGeo(new THREE.BoxGeometry(spanU + 0.46, 0.26, 0.24));
      const ridge = new THREE.Mesh(
        ridgeGeo,
        materials.getFlatMaterial('terracotta_deep', 0.86)
      );
      ridge.position.z = ridgeH + 0.04;
      ridgeGroup.add(ridge);

      if (seed % 9 < 4) {
        const chGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.6, 1.25));
        const ch = new THREE.Mesh(chGeo, facadeMat);
        ch.position.set(spanU * 0.22, spanV * 0.15, ridgeH * 0.72);
        ridgeGroup.add(ch);
      }
      roofLocal.add(ridgeGroup);

      applyRoofParts = (roofT: number, reducedMotion: boolean) => {
        if (reducedMotion || roofT >= 0.999) {
          leftPivot.position.z = 0;
          leftPivot.rotation.x = slopeAngle;
          rightPivot.position.z = 0;
          rightPivot.rotation.x = -slopeAngle;
          gableEnds.scale.z = 1;
          ridgeGroup.visible = true;
          ridgeGroup.position.z = 0;
          return;
        }
        const halfT = easeOutCubic(Math.min(1, roofT / 0.75));
        const dropOffset = (1 - halfT) * 5.8;
        const flare = (1 - halfT) * 0.55;
        leftPivot.position.z = dropOffset;
        leftPivot.rotation.x = slopeAngle - flare;
        rightPivot.position.z = dropOffset;
        rightPivot.rotation.x = -slopeAngle + flare;

        const endT = easeOutCubic(Math.min(1, roofT / 0.55));
        gableEnds.scale.z = Math.max(0.05, endT);

        const capT = Math.max(0, Math.min(1, (roofT - 0.55) / 0.45));
        ridgeGroup.visible = capT > 0.02;
        ridgeGroup.position.z = (1 - easeOutCubic(capT)) * 3.5;
      };
    }
  }

  const applyProgress = (rawT: number, reducedMotion = false) => {
    const t = Math.max(0, Math.min(1, rawT));
    if (t <= 0.001) {
      root.visible = false;
      return;
    }
    root.visible = true;

    if (reducedMotion) {
      baseMesh.scale.setScalar(1);
      wallPivot.rotation.x = 0;
      wallPivot.scale.setScalar(1);
      roofGroup.visible = true;
      roofGroup.position.z = h + 0.35;
      roofGroup.scale.setScalar(1);
      applyRoofParts?.(1, true);
      detailsGroup.visible = true;
      detailsGroup.scale.setScalar(1);
      return;
    }

    const baseT = easeOutCubic(Math.min(1, t / 0.16));
    baseMesh.scale.set(baseT, baseT, 1);

    const wallT = easeOutBackSoft(Math.max(0, Math.min(1, (t - 0.08) / 0.48)));
    wallPivot.rotation.x = -(1 - wallT) * (Math.PI * 0.49);
    wallPivot.scale.z = 0.08 + 0.92 * Math.min(1, wallT);

    const roofT = Math.max(0, Math.min(1, (t - 0.46) / 0.4));
    if (roofT <= 0.01) {
      roofGroup.visible = false;
    } else {
      roofGroup.visible = true;
      if (applyRoofParts) {
        roofGroup.position.z = h + 0.35;
        roofGroup.scale.setScalar(1);
        applyRoofParts(roofT, false);
      } else {
        const easedRoof = easeOutCubic(roofT);
        roofGroup.position.z = h + 0.35 + (1 - easedRoof) * 5.8;
        roofGroup.scale.setScalar(0.84 + 0.16 * easedRoof);
      }
    }

    const detT = Math.max(0, Math.min(1, (t - 0.7) / 0.3));
    detailsGroup.visible = detT > 0.02;
    detailsGroup.scale.setScalar(0.2 + 0.8 * easeOutCubic(detT));
  };

  /**
   * Collects world-space (root-local + root offset) geometries for chunk-level static baking
   * once this building is fully OPEN (t = 1).
   */
  const extractBakedParts = (): StaticMeshPart[] => {
    applyProgress(1, true);
    root.updateMatrixWorld(true);
    const parts: StaticMeshPart[] = [];
    const rootInv = new THREE.Matrix4();
    if (root.parent) {
      rootInv.copy(root.parent.matrixWorld).invert();
    }

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) {
        const cloned = normalizeForMerge(obj.geometry);
        const relMat = new THREE.Matrix4().multiplyMatrices(
          rootInv,
          obj.matrixWorld
        );
        cloned.applyMatrix4(relMat);
        parts.push({
          geometry: cloned,
          material: obj.material as THREE.Material,
        });
      }
    });
    return parts;
  };

  applyProgress(0);

  return {
    id: record.id,
    chunkId: record.chunkId,
    record,
    x: centroidLocal.x,
    y: centroidLocal.y,
    root,
    applyProgress,
    extractBakedParts,
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
    },
  };
}
