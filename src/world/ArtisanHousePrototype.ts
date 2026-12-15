import * as THREE from 'three';
import type { BuildingOverride, BuildingRecord } from '@/schemas/citySchema';
import { LocalGeoProjection, normalizeCCWRing } from '@/geo/projections';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import type {
  AnimatedBuildingActor,
  StaticMeshPart,
} from '@/world/BuildingGenerator';
import {
  deterministicSignedNoise,
  easeOutBackSoft,
  easeOutCubic,
  hashString,
  mergeGeometryGroup,
  normalizeForMerge,
} from '@/world/buildingGeometryUtils';

export const ARTISAN_PROTOTYPE_OSM_ID = 'osm_way_530379450';

/**
 * Applies subtle, deterministic hand-cut edge irregularity (±1.4–2.0 cm) along
 * subdivided paper wall sheet edges without distorting footprint dimensions.
 */
function applyHandCutPaperJitter(
  geo: THREE.BufferGeometry,
  width: number,
  height: number,
  seed: number
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z <= 0.08) continue;

    const isSideEdge = Math.abs(Math.abs(x) - width * 0.5) < 0.05;
    const isTopEdge = Math.abs(z - height) < 0.05;
    const n1 = deterministicSignedNoise(seed, i * 3);
    const n2 = deterministicSignedNoise(seed + 17, i * 3 + 1);
    const n3 = deterministicSignedNoise(seed + 53, i * 3 + 2);

    let nx = x;
    let ny = y;
    let nz = z;

    if (isSideEdge) {
      nx += n1 * 0.015;
    }
    if (isTopEdge) {
      nz += n2 * 0.018;
    }
    // Subtle paper-fiber belly ripple along outer face (y near 0)
    if (y < 0.05) {
      ny += n3 * 0.012;
    }
    pos.setXYZ(i, nx, ny, nz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Reusable Phase 10.3 production-quality handcrafted paper, cardboard, and light-plywood
 * house prototype driven by real OSM polygon footprints & SharedMaterialLibrary masks.
 */
export function buildArtisanModularHouse(
  rawRecord: BuildingRecord,
  override: BuildingOverride | undefined,
  projection: LocalGeoProjection,
  materials: SharedMaterialLibrary
): AnimatedBuildingActor {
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

  const outerWgs = record.footprint[0] ?? [];
  const ccwWgs = normalizeCCWRing(outerWgs);
  const pts2D: THREE.Vector2[] = ccwWgs.map(([lon, lat]) => {
    const p = projection.lonLatToLocal(lon, lat, 0);
    return new THREE.Vector2(p.x - centroidLocal.x, p.y - centroidLocal.y);
  });

  if (pts2D.length < 3) {
    return {
      id: record.id,
      chunkId: record.chunkId,
      record,
      x: centroidLocal.x,
      y: centroidLocal.y,
      root,
      applyProgress: () => undefined,
      extractBakedParts: () => [],
      dispose: () => undefined,
    };
  }

  const h = Math.max(3.2, record.heightM);
  const floors = Math.max(1, record.floors);
  const floorH = h / floors;
  const seed = hashString(record.id);

  // Shared V3 materials (512px packed RGBA mask, 0 new textures, 0 normal maps)
  const facadeMat = materials.getFacadeMaterial(record.facadeColor || 'sandstone_pale');
  const trimPaperMat = materials.getFacadeMaterial('lime_white');
  const cardboardMat = materials.getCardboardEdgeMaterial('cardboard_core');
  const plyMat = materials.getLightWoodMaterial('wood_ply_edge');
  const roofMat = materials.getRoofMaterial(record.roofColor || 'terracotta_warm');
  const glassMat = materials.getFlatMaterial('window_glass', 0.62);
  const shutterMat = materials.getFlatMaterial(
    seed % 2 === 0 ? 'shutter_blue' : 'shutter_sage',
    0.86
  );
  const doorMat = materials.getFlatMaterial('door_wood', 0.85);
  const balconyMat = materials.getFlatMaterial('balcony_iron', 0.78);

  // ---------------------------------------------------------------------------
  // 1. Stepped corrugated cardboard plinth (2.2m slope-safe skirt + exposed step)
  // ---------------------------------------------------------------------------
  const plinthGroup = new THREE.Group();
  root.add(plinthGroup);

  const footprintShape = new THREE.Shape(pts2D);
  const plinthGeos: THREE.BufferGeometry[] = [];

  const mainPlinth = new THREE.ExtrudeGeometry(footprintShape, {
    depth: 2.34,
    bevelEnabled: false,
  });
  mainPlinth.translate(0, 0, -2.2);
  plinthGeos.push(mainPlinth);

  // Slightly inset lower cardboard base tier peeking around base edge
  const insetPts = pts2D.map((p) => p.clone().multiplyScalar(0.985));
  const trayGeos: THREE.BufferGeometry[] = [];
  const trayShape = new THREE.Shape(pts2D.map((p) => p.clone().multiplyScalar(0.955)));
  for (let fl = 1; fl < floors; fl++) {
    const slab = new THREE.ExtrudeGeometry(trayShape, {
      depth: 0.09,
      bevelEnabled: false,
    });
    slab.translate(0, 0, fl * floorH - 0.04);
    trayGeos.push(slab);
  }
  const groundPad = new THREE.ExtrudeGeometry(new THREE.Shape(insetPts), {
    depth: 0.14,
    bevelEnabled: false,
  });
  groundPad.translate(0, 0, 0.0);
  plinthGeos.push(groundPad);

  const mergedPlinthGeo = mergeGeometryGroup(plinthGeos);
  for (const g of plinthGeos) g.dispose();
  if (mergedPlinthGeo) {
    trackGeo(mergedPlinthGeo);
    const mesh = new THREE.Mesh(mergedPlinthGeo, cardboardMat);
    mesh.userData.buildingId = record.id;
    plinthGroup.add(mesh);
  }

  const floorTraysGroup = new THREE.Group();
  root.add(floorTraysGroup);
  const mergedTraysGeo = mergeGeometryGroup(trayGeos);
  for (const g of trayGeos) g.dispose();
  if (mergedTraysGeo) {
    trackGeo(mergedTraysGeo);
    const mesh = new THREE.Mesh(mergedTraysGeo, cardboardMat);
    floorTraysGroup.add(mesh);
  }

  // ---------------------------------------------------------------------------
  // 2. Four Separate Hinged Wall Panels (paper facade + visible cardboard core)
  // ---------------------------------------------------------------------------
  interface WallPanelRig {
    hingePivot: THREE.Group;
    phaseStart: number;
    phaseSpan: number;
    edgeAngle: number;
    edgeLen: number;
    a: THREE.Vector2;
    b: THREE.Vector2;
    nx: number;
    ny: number;
  }

  // Select street-facing SE edge for the entrance doorway
  let doorEdgeIdx = 0;
  let bestDoorScore = -Infinity;
  for (let i = 0; i < pts2D.length; i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 4.0) continue;
    const nx = dy / len;
    const ny = -dx / len;
    const score = nx * 0.72 - ny * 0.69 + len * 0.02;
    if (score > bestDoorScore) {
      bestDoorScore = score;
      doorEdgeIdx = i;
    }
  }

  // Order wall panel unfolding around the perimeter starting with street front
  const wallRigs: WallPanelRig[] = [];
  const baseWallH = h + 0.04;

  for (let i = 0; i < pts2D.length; i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const edgeLen = Math.hypot(dx, dy);
    const edgeAngle = Math.atan2(dy, dx);
    const nx = dy / Math.max(0.01, edgeLen);
    const ny = -dx / Math.max(0.01, edgeLen);

    const frame = new THREE.Group();
    frame.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 0.14);
    frame.rotation.z = edgeAngle;
    root.add(frame);

    const hingePivot = new THREE.Group();
    frame.add(hingePivot);

    // Outer painted paper sheet (hand-cut micro-irregularity along top & side edges)
    const sheetW = Math.max(0.4, edgeLen - 0.06);
    const paperGeo = trackGeo(
      applyHandCutPaperJitter(
        new THREE.BoxGeometry(sheetW, 0.11, baseWallH, 8, 1, 6),
        sheetW,
        baseWallH,
        seed + i * 97
      )
    );
    paperGeo.translate(0, 0.055, baseWallH * 0.5);
    const paperMesh = new THREE.Mesh(paperGeo, facadeMat);
    paperMesh.userData.buildingId = record.id;
    hingePivot.add(paperMesh);

    // Visible inner corrugated cardboard construction core (slightly inset at ends)
    const cardW = Math.max(0.3, edgeLen - 0.24);
    const cardGeo = trackGeo(new THREE.BoxGeometry(cardW, 0.12, baseWallH - 0.08));
    cardGeo.translate(0, 0.17, (baseWallH - 0.08) * 0.5);
    const cardMesh = new THREE.Mesh(cardGeo, cardboardMat);
    hingePivot.add(cardMesh);

    // Sequence order: front street wall opens first (0), sides (1, 3), back last (2)
    const relIdx = (i - doorEdgeIdx + pts2D.length) % pts2D.length;
    const orderSlot = relIdx === 0 ? 0 : relIdx === 1 ? 1 : relIdx === 3 ? 2 : 3;

    wallRigs.push({
      hingePivot,
      phaseStart: 0.1 + orderSlot * 0.045,
      phaseSpan: 0.24,
      edgeAngle,
      edgeLen,
      a,
      b,
      nx,
      ny,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Laser-Cut Light Plywood Corner Lock-Posts & Top Cornice Eave Rails
  // ---------------------------------------------------------------------------
  const trimGroup = new THREE.Group();
  root.add(trimGroup);

  const trimGeos: THREE.BufferGeometry[] = [];
  // Corner lock-posts with alternating tab/slot teeth at each OSM vertex
  for (let i = 0; i < pts2D.length; i++) {
    const p = pts2D[i];
    const nextP = pts2D[(i + 1) % pts2D.length];
    const ang = Math.atan2(nextP.y - p.y, nextP.x - p.x);

    const post = new THREE.BoxGeometry(0.18, 0.18, baseWallH + 0.08);
    post.rotateZ(ang);
    post.translate(p.x, p.y, 0.14 + (baseWallH + 0.08) * 0.5);
    trimGeos.push(post);

    const toothCount = Math.min(6, Math.max(3, Math.floor(baseWallH / 1.8)));
    for (let k = 0; k < toothCount; k++) {
      const zTooth = 0.5 + (k + 0.5) * (baseWallH / toothCount);
      const tooth = new THREE.BoxGeometry(0.24, 0.14, 0.34);
      tooth.rotateZ(ang);
      tooth.translate(p.x, p.y, 0.14 + zTooth);
      trimGeos.push(tooth);
    }
  }

  // Top eave cornice beams with notched rafter pockets
  for (const rig of wallRigs) {
    const cornice = new THREE.BoxGeometry(rig.edgeLen + 0.12, 0.24, 0.16);
    cornice.rotateZ(rig.edgeAngle);
    cornice.translate(
      (rig.a.x + rig.b.x) * 0.5 + rig.nx * 0.04,
      (rig.a.y + rig.b.y) * 0.5 + rig.ny * 0.04,
      0.14 + baseWallH + 0.06
    );
    trimGeos.push(cornice);

    const tabs = Math.min(5, Math.max(3, Math.floor(rig.edgeLen / 2.8)));
    for (let t = 0; t < tabs; t++) {
      const frac = (t + 0.5) / tabs;
      const tab = new THREE.BoxGeometry(0.32, 0.28, 0.18);
      tab.rotateZ(rig.edgeAngle);
      tab.translate(
        rig.a.x + (rig.b.x - rig.a.x) * frac + rig.nx * 0.04,
        rig.a.y + (rig.b.y - rig.a.y) * frac + rig.ny * 0.04,
        0.14 + baseWallH + 0.2
      );
      trimGeos.push(tab);
    }
  }

  const mergedTrimGeo = mergeGeometryGroup(trimGeos);
  for (const g of trimGeos) g.dispose();
  if (mergedTrimGeo) {
    trackGeo(mergedTrimGeo);
    const trimMesh = new THREE.Mesh(mergedTrimGeo, plyMat);
    trimGroup.add(trimMesh);
  }

  // ---------------------------------------------------------------------------
  // 4. Oriented Gable Roof Rig (2 Separate Gable End-Walls + 2 Terracotta Slopes
  //    with Underside Plywood Rafters + Notched Ridge Cap & Chimney)
  // ---------------------------------------------------------------------------
  let bestLen = 0;
  let uDir = new THREE.Vector2(1, 0);
  for (let i = 0; i < pts2D.length; i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > bestLen) {
      bestLen = len;
      uDir.set((b.x - a.x) / len, (b.y - a.y) / len);
    }
  }
  const vDir = new THREE.Vector2(-uDir.y, uDir.x);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const p of pts2D) {
    const u = p.x * uDir.x + p.y * uDir.y;
    const v = p.x * vDir.x + p.y * vDir.y;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  const centerU = (minU + maxU) * 0.5;
  const centerV = (minV + maxV) * 0.5;
  const halfU = (maxU - minU) * 0.5;
  const halfV = (maxV - minV) * 0.5;
  const spanU = maxU - minU;
  const pitchRad = ((record.roofPitchDeg || 24) * Math.PI) / 180;
  const ridgeH = Math.min(3.3, Math.max(1.85, Math.tan(pitchRad) * halfV * 1.1));

  const roofBaseZ = 0.14 + baseWallH + 0.14;
  const roofAssembly = new THREE.Group();
  roofAssembly.position.set(
    centerU * uDir.x + centerV * vDir.x,
    centerU * uDir.y + centerV * vDir.y,
    roofBaseZ
  );
  roofAssembly.rotation.z = Math.atan2(uDir.y, uDir.x);
  root.add(roofAssembly);

  // Two hinged triangular paper gable end-walls at x = ±(halfU - 0.12)
  const gableShape = new THREE.Shape([
    new THREE.Vector2(-halfV, 0),
    new THREE.Vector2(halfV, 0),
    new THREE.Vector2(0, ridgeH),
  ]);
  const gableGeoRaw = new THREE.ExtrudeGeometry(gableShape, {
    depth: 0.14,
    bevelEnabled: false,
  });
  gableGeoRaw.rotateX(Math.PI / 2);
  gableGeoRaw.rotateZ(Math.PI / 2);
  gableGeoRaw.translate(-0.07, 0, 0);
  const sharedGableGeo = trackGeo(gableGeoRaw);

  const leftGablePivot = new THREE.Group();
  leftGablePivot.position.set(-(halfU - 0.12), 0, 0);
  leftGablePivot.add(new THREE.Mesh(sharedGableGeo, facadeMat));
  roofAssembly.add(leftGablePivot);

  const rightGablePivot = new THREE.Group();
  rightGablePivot.position.set(halfU - 0.12, 0, 0);
  rightGablePivot.add(new THREE.Mesh(sharedGableGeo, facadeMat));
  roofAssembly.add(rightGablePivot);

  // Two separate terracotta roof-slope panels with exposed underside plywood rafters
  const eaveOverhang = 0.34;
  const runV = halfV + eaveOverhang;
  const slopeLen = Math.hypot(runV, ridgeH);
  const slopeAngle = Math.atan2(ridgeH, runV);

  const createSlopePanel = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(0, side * runV, -Math.sin(slopeAngle) * 0.15);

    const roofLenX = spanU + 0.44;
    const panelGeo = trackGeo(new THREE.BoxGeometry(roofLenX, slopeLen, 0.14));
    panelGeo.translate(0, -side * (slopeLen * 0.5), 0.08);
    const topMesh = new THREE.Mesh(panelGeo, roofMat);
    topMesh.userData.buildingId = record.id;
    pivot.add(topMesh);

    // Underside exposed light-plywood rafters + ridge docking tabs + barge trims
    const rafterGeos: THREE.BufferGeometry[] = [];
    const rafterCount = 5;
    for (let r = 0; r < rafterCount; r++) {
      const rx = -roofLenX * 0.44 + (r / (rafterCount - 1)) * (roofLenX * 0.88);
      const rib = new THREE.BoxGeometry(0.14, slopeLen - 0.16, 0.12);
      rib.translate(rx, -side * (slopeLen * 0.5), -0.02);
      rafterGeos.push(rib);

      // Visible ridge docking tab protruding from inner slope edge
      const dockTab = new THREE.BoxGeometry(0.24, 0.2, 0.12);
      dockTab.translate(rx, -side * (slopeLen - 0.05), 0.03);
      rafterGeos.push(dockTab);
    }
    // Outer eave cardboard/ply fascia bar
    const eaveFascia = new THREE.BoxGeometry(roofLenX + 0.04, 0.1, 0.18);
    eaveFascia.translate(0, -side * 0.04, 0.05);
    rafterGeos.push(eaveFascia);

    const mergedRafterGeo = mergeGeometryGroup(rafterGeos);
    for (const g of rafterGeos) g.dispose();
    if (mergedRafterGeo) {
      trackGeo(mergedRafterGeo);
      pivot.add(new THREE.Mesh(mergedRafterGeo, plyMat));
    }

    return pivot;
  };

  const leftRoofPivot = createSlopePanel(-1);
  const rightRoofPivot = createSlopePanel(1);
  roofAssembly.add(leftRoofPivot, rightRoofPivot);

  // Notched light-plywood ridge beam + stepped paper chimney
  const ridgeCapGroup = new THREE.Group();
  roofAssembly.add(ridgeCapGroup);

  const ridgeBeamGeo = trackGeo(new THREE.BoxGeometry(spanU + 0.56, 0.28, 0.24));
  ridgeBeamGeo.translate(0, 0, ridgeH + 0.06);
  ridgeCapGroup.add(new THREE.Mesh(ridgeBeamGeo, plyMat));

  const chimneyGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.64, 1.45));
  chimneyGeo.translate(spanU * 0.22, -halfV * 0.34, ridgeH + 0.22);
  ridgeCapGroup.add(new THREE.Mesh(chimneyGeo, trimPaperMat));

  // ---------------------------------------------------------------------------
  // 5. Modular Windows, Shutters, Paneled Front Door & Juliet Balconies
  //    (Merged across all 4 walls -> 5 clean draw calls!)
  // ---------------------------------------------------------------------------
  const detailsGroup = new THREE.Group();
  root.add(detailsGroup);

  const glassGeos: THREE.BufferGeometry[] = [];
  const frameGeos: THREE.BufferGeometry[] = [];
  const shutterGeos: THREE.BufferGeometry[] = [];
  const balconyGeos: THREE.BufferGeometry[] = [];
  const doorGeos: THREE.BufferGeometry[] = [];

  for (let i = 0; i < wallRigs.length; i++) {
    const rig = wallRigs[i];
    const isFront = i === doorEdgeIdx;
    const dx = rig.b.x - rig.a.x;
    const dy = rig.b.y - rig.a.y;
    const bays = Math.max(2, Math.min(5, Math.floor((rig.edgeLen - 1.6) / 2.6)));
    const centerBay = Math.floor(bays / 2);

    for (let fl = 0; fl < floors; fl++) {
      const zCenter = 0.14 + fl * floorH + floorH * 0.54;
      for (let bay = 0; bay < bays; bay++) {
        const frac = (bay + 0.5) / bays;
        const px = rig.a.x + dx * frac + rig.nx * 0.01;
        const py = rig.a.y + dy * frac + rig.ny * 0.01;

        if (isFront && fl === 0 && bay === centerBay) {
          // Recessed paneled front timber door + stone entrance threshold step + wood architrave
          const doorH = Math.min(2.3, floorH * 0.84);
          const doorW = 1.24;
          const dg = new THREE.BoxGeometry(doorW, 0.14, doorH);
          dg.rotateZ(rig.edgeAngle);
          dg.translate(px + rig.nx * 0.04, py + rig.ny * 0.04, 0.14 + doorH * 0.5);
          doorGeos.push(dg);

          // Cream wood door surround & fanlight transom header
          const surround = new THREE.BoxGeometry(doorW + 0.28, 0.18, 0.24);
          surround.rotateZ(rig.edgeAngle);
          surround.translate(px + rig.nx * 0.07, py + rig.ny * 0.07, 0.14 + doorH + 0.12);
          frameGeos.push(surround);

          // Stepped front limestone/cardboard threshold
          const step1 = new THREE.BoxGeometry(doorW + 0.65, 0.52, 0.16);
          step1.rotateZ(rig.edgeAngle);
          step1.translate(px + rig.nx * 0.26, py + rig.ny * 0.26, 0.08);
          frameGeos.push(step1);
          continue;
        }

        // Standard modular window opening with outer plywood frame, dark pane & cross muntin
        const winW = 1.02;
        const winH = Math.min(1.52, floorH * 0.56);

        const pane = new THREE.BoxGeometry(winW - 0.12, 0.08, winH - 0.12);
        pane.rotateZ(rig.edgeAngle);
        pane.translate(px + rig.nx * 0.02, py + rig.ny * 0.02, zCenter);
        glassGeos.push(pane);

        // Outer timber window surround (top header, sill, and side jambs)
        const sill = new THREE.BoxGeometry(winW + 0.28, 0.22, 0.12);
        sill.rotateZ(rig.edgeAngle);
        sill.translate(
          px + rig.nx * 0.08,
          py + rig.ny * 0.08,
          zCenter - winH * 0.5 - 0.04
        );
        frameGeos.push(sill);

        const lintel = new THREE.BoxGeometry(winW + 0.24, 0.14, 0.14);
        lintel.rotateZ(rig.edgeAngle);
        lintel.translate(
          px + rig.nx * 0.05,
          py + rig.ny * 0.05,
          zCenter + winH * 0.5 + 0.05
        );
        frameGeos.push(lintel);

        const mullionV = new THREE.BoxGeometry(0.07, 0.11, winH);
        mullionV.rotateZ(rig.edgeAngle);
        mullionV.translate(px + rig.nx * 0.04, py + rig.ny * 0.04, zCenter);
        frameGeos.push(mullionV);

        // Slightly angled folded paper shutters flanking alternate/upper windows
        const showShutters = fl >= 1 || !isFront;
        if (showShutters) {
          const tx = dx / rig.edgeLen;
          const ty = dy / rig.edgeLen;
          for (const side of [-1, 1]) {
            const cant =
              side *
              (0.14 +
                0.08 *
                  Math.abs(deterministicSignedNoise(seed, i * 31 + fl * 7 + bay)));
            const sh = new THREE.BoxGeometry(0.36, 0.07, winH - 0.04);
            sh.rotateZ(rig.edgeAngle + cant);
            sh.translate(
              px + tx * side * (winW * 0.5 + 0.22) + rig.nx * 0.07,
              py + ty * side * (winW * 0.5 + 0.22) + rig.ny * 0.07,
              zCenter
            );
            shutterGeos.push(sh);
          }
        }

        // Distinct Juliet balconies with base slab & vertical balusters on floor 1 & 2 center/even bays
        if ((fl === 1 || fl === 2) && (bay === centerBay || isFront)) {
          const balW = winW + 0.44;
          const balZ = zCenter - winH * 0.5 + 0.04;
          const slab = new THREE.BoxGeometry(balW, 0.42, 0.09);
          slab.rotateZ(rig.edgeAngle);
          slab.translate(px + rig.nx * 0.22, py + rig.ny * 0.22, balZ);
          frameGeos.push(slab);

          const railTop = new THREE.BoxGeometry(balW, 0.08, 0.07);
          railTop.rotateZ(rig.edgeAngle);
          railTop.translate(px + rig.nx * 0.39, py + rig.ny * 0.39, balZ + 0.56);
          balconyGeos.push(railTop);

          const tx = dx / rig.edgeLen;
          const ty = dy / rig.edgeLen;
          for (let bIdx = 0; bIdx < 5; bIdx++) {
            const bf = -0.42 + (bIdx / 4) * 0.84;
            const post = new THREE.BoxGeometry(0.05, 0.05, 0.54);
            post.rotateZ(rig.edgeAngle);
            post.translate(
              px + tx * balW * bf + rig.nx * 0.39,
              py + ty * balW * bf + rig.ny * 0.39,
              balZ + 0.29
            );
            balconyGeos.push(post);
          }
        }
      }
    }
  }

  const mountMergedDetail = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
    const merged = mergeGeometryGroup(geos);
    for (const g of geos) g.dispose();
    if (merged) {
      trackGeo(merged);
      detailsGroup.add(new THREE.Mesh(merged, mat));
    }
  };
  mountMergedDetail(glassGeos, glassMat);
  mountMergedDetail(frameGeos, plyMat);
  mountMergedDetail(shutterGeos, shutterMat);
  mountMergedDetail(balconyGeos, balconyMat);
  mountMergedDetail(doorGeos, doorMat);

  // ---------------------------------------------------------------------------
  // 6. Meaningful Multi-Stage Choreography (readable at 1× speed)
  // ---------------------------------------------------------------------------
  const applyProgress = (rawT: number, reducedMotion = false) => {
    const t = Math.max(0, Math.min(1, rawT));
    if (t <= 0.001) {
      root.visible = false;
      return;
    }
    root.visible = true;

    if (reducedMotion) {
      plinthGroup.scale.setScalar(1);
      floorTraysGroup.visible = true;
      floorTraysGroup.scale.setScalar(1);
      for (const rig of wallRigs) {
        rig.hingePivot.visible = true;
        rig.hingePivot.rotation.x = 0;
        rig.hingePivot.scale.setScalar(1);
      }
      trimGroup.visible = true;
      trimGroup.scale.setScalar(1);
      roofAssembly.visible = true;
      leftGablePivot.visible = true;
      leftGablePivot.rotation.y = 0;
      rightGablePivot.visible = true;
      rightGablePivot.rotation.y = 0;
      leftRoofPivot.visible = true;
      leftRoofPivot.position.z = -Math.sin(slopeAngle) * 0.15;
      leftRoofPivot.rotation.x = slopeAngle;
      rightRoofPivot.visible = true;
      rightRoofPivot.position.z = -Math.sin(slopeAngle) * 0.15;
      rightRoofPivot.rotation.x = -slopeAngle;
      ridgeCapGroup.visible = true;
      ridgeCapGroup.position.z = 0;
      detailsGroup.visible = true;
      detailsGroup.scale.setScalar(1);
      return;
    }

    // 0.00 -> 0.12: Cardboard stepped plinth & interior floor trays rise cleanly
    const plinthT = easeOutCubic(Math.min(1, t / 0.12));
    plinthGroup.scale.set(plinthT, plinthT, 1);

    const trayT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.05) / 0.14)));
    floorTraysGroup.visible = trayT > 0.01;
    floorTraysGroup.scale.set(0.75 + 0.25 * trayT, 0.75 + 0.25 * trayT, trayT);

    // 0.10 -> 0.48: Four separate wall panels fold UP sequentially from flat petals
    for (const rig of wallRigs) {
      const localW = Math.max(0, Math.min(1, (t - rig.phaseStart) / rig.phaseSpan));
      if (localW <= 0.005) {
        rig.hingePivot.visible = false;
      } else {
        rig.hingePivot.visible = true;
        const eased = easeOutBackSoft(localW);
        rig.hingePivot.rotation.x = Math.max(-0.04, (1 - eased) * (Math.PI * 0.49));
        rig.hingePivot.scale.setScalar(0.92 + 0.08 * Math.min(1, localW));
      }
    }

    // 0.42 -> 0.58: Laser-cut corner lock-posts & cornice rails lock walls together
    const trimT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.42) / 0.16)));
    trimGroup.visible = trimT > 0.02;
    trimGroup.scale.set(1, 1, Math.max(0.05, trimT));

    // 0.46 -> 0.62: Both triangular gable end-walls hinge upward from roof bed
    const gableT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.46) / 0.16)));
    const showRoofBed = t > 0.46;
    roofAssembly.visible = showRoofBed;
    leftGablePivot.visible = gableT > 0.02;
    rightGablePivot.visible = gableT > 0.02;
    leftGablePivot.rotation.y = (1 - gableT) * (Math.PI * 0.48);
    rightGablePivot.rotation.y = (1 - gableT) * (-Math.PI * 0.48);

    // 0.54 -> 0.84: Left & right terracotta roof panels descend & dock rafters onto eaves/ridge
    const baseRoofZ = -Math.sin(slopeAngle) * 0.15;
    const leftRT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.54) / 0.26)));
    leftRoofPivot.visible = leftRT > 0.01;
    leftRoofPivot.position.z = baseRoofZ + (1 - leftRT) * 3.4;
    leftRoofPivot.rotation.x = slopeAngle - (1 - leftRT) * 0.42;

    const rightRT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.58) / 0.26)));
    rightRoofPivot.visible = rightRT > 0.01;
    rightRoofPivot.position.z = baseRoofZ + (1 - rightRT) * 3.4;
    rightRoofPivot.rotation.x = -slopeAngle + (1 - rightRT) * 0.42;

    // 0.76 -> 0.90: Ridge beam & stepped paper chimney seat onto crown
    const capT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.76) / 0.14)));
    ridgeCapGroup.visible = capT > 0.02;
    ridgeCapGroup.position.z = (1 - capT) * 2.6;

    // 0.72 -> 1.00: Modular windows, angled shutters, front door & Juliet balconies pop into place
    const detT = easeOutBackSoft(Math.max(0, Math.min(1, (t - 0.72) / 0.28)));
    detailsGroup.visible = t > 0.72;
    detailsGroup.scale.set(
      0.85 + 0.15 * detT,
      0.85 + 0.15 * detT,
      0.7 + 0.3 * Math.min(1, detT)
    );
  };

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
