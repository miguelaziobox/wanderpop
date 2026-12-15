import * as THREE from 'three';
import type { LandmarkRecord } from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import { buildAlcobaçaTownHallHero } from '@/world/TownHallModel';

export interface AnimatedLandmarkActor {
  record: LandmarkRecord;
  x: number;
  y: number;
  root: THREE.Group;
  applyProgress: (t: number, reducedMotion?: boolean) => void;
  dispose: () => void;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Builds the hero procedural paper-and-wood model for Mosteiro de Alcobaça
 * with semantic staged hierarchy:
 *   BASE -> WINGS -> WALLS (Nave) -> FACADE -> TOWERS -> ROOFS -> DETAILS
 * Inspired by official Mosteiro proportions & reference_images/05_monastery_marker.png.
 */
function buildMosteiroHero(
  materials: SharedMaterialLibrary,
  track: <T extends THREE.BufferGeometry>(g: T) => T
): {
  group: THREE.Group;
  stages: Record<string, THREE.Group>;
} {
  const group = new THREE.Group();
  const stoneMat = materials.getFacadeMaterial('monastery_stone');
  const shadowStoneMat = materials.getFlatMaterial('monastery_shadow', 0.92);
  const stepMat = materials.getFlatMaterial('monastery_step', 0.9);
  const roofMat = materials.getRoofMaterial('terracotta_classic');
  const darkRoofMat = materials.getRoofMaterial('terracotta_deep');
  const doorMat = materials.getFlatMaterial('door_wood', 0.88);
  const windowMat = materials.getFlatMaterial('window_glass', 0.72);
  const hedgeMat = materials.getFlatMaterial('foliage_cypress', 0.92);

  const BASE = new THREE.Group();
  BASE.name = 'BASE';
  const WINGS = new THREE.Group();
  WINGS.name = 'WINGS';
  const WALLS = new THREE.Group();
  WALLS.name = 'WALLS';
  const FACADE = new THREE.Group();
  FACADE.name = 'FACADE';
  const TOWERS = new THREE.Group();
  TOWERS.name = 'TOWERS';
  const ROOFS = new THREE.Group();
  ROOFS.name = 'ROOFS';
  const DETAILS = new THREE.Group();
  DETAILS.name = 'DETAILS';

  group.add(BASE, WINGS, WALLS, FACADE, TOWERS, ROOFS, DETAILS);

  // 1. BASE: Praça 25 de Abril stone parvis + grand tiered monastery steps
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(74, 46, 0.55)),
    stepMat
  );
  plinth.position.set(0, 6, 0.275);
  plinth.receiveShadow = true;
  BASE.add(plinth);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(22 - s * 1.1, 6.5 - s * 0.95, 0.34)),
      stepMat
    );
    step.position.set(0, -17.5 + s * 0.45, 0.35 + s * 0.32);
    BASE.add(step);
  }

  // 2. WINGS: Iconic long symmetrical Cistercian monastic wings + arched cloister courtyard
  const leftWing = new THREE.Mesh(
    track(new THREE.BoxGeometry(26, 13, 12.5)),
    stoneMat
  );
  leftWing.position.set(-22, -7, 6.6);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  WINGS.add(leftWing);

  const rightWing = new THREE.Mesh(
    track(new THREE.BoxGeometry(26, 13, 12.5)),
    stoneMat
  );
  rightWing.position.set(22, -7, 6.6);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  WINGS.add(rightWing);

  // Rear cloister wings enclosing green cypress garden
  const cloisterBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(56, 8, 9.5)),
    stoneMat
  );
  cloisterBack.position.set(0, 22, 5.1);
  cloisterBack.castShadow = true;
  WINGS.add(cloisterBack);

  const cloisterEast = new THREE.Mesh(
    track(new THREE.BoxGeometry(8, 26, 9.5)),
    stoneMat
  );
  cloisterEast.position.set(28, 10, 5.1);
  WINGS.add(cloisterEast);

  const cloisterWest = new THREE.Mesh(
    track(new THREE.BoxGeometry(8, 26, 9.5)),
    stoneMat
  );
  cloisterWest.position.set(-28, 10, 5.1);
  WINGS.add(cloisterWest);

  // Wing arched windows
  for (let side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      for (let fl = 0; fl < 2; fl++) {
        const win = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.1, 0.3, 2.2)),
          windowMat
        );
        win.position.set(side * (12.5 + i * 3.8), -13.6, 4.2 + fl * 4.6);
        WINGS.add(win);
      }
    }
  }

  // 3. WALLS: Central abbey church nave rising above the wings
  const nave = new THREE.Mesh(
    track(new THREE.BoxGeometry(17.5, 34, 18.5)),
    stoneMat
  );
  nave.position.set(0, 4, 9.6);
  nave.castShadow = true;
  nave.receiveShadow = true;
  WALLS.add(nave);

  // 4. FACADE: Ornate layered Baroque central portal, pilasters, rose window & pediment
  const facadeSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(18.5, 2.4, 21)),
    stoneMat
  );
  facadeSlab.position.set(0, -13.6, 10.8);
  facadeSlab.castShadow = true;
  FACADE.add(facadeSlab);

  // Four vertical Baroque pilasters
  for (const px of [-7.6, -4.4, 4.4, 7.6]) {
    const pilaster = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.2, 0.85, 20.5)),
      shadowStoneMat
    );
    pilaster.position.set(px, -15.0, 10.6);
    FACADE.add(pilaster);
  }

  // Arched Gothic main portal
  const portalArch = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 1.1, 7.2)),
    shadowStoneMat
  );
  portalArch.position.set(0, -14.9, 4.8);
  FACADE.add(portalArch);

  const portalDoor = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.4, 0.6, 5.4)),
    doorMat
  );
  portalDoor.position.set(0, -15.4, 4.1);
  FACADE.add(portalDoor);

  // Rose window above the portal
  const roseOuter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.65, 2.65, 0.7, 18)),
    shadowStoneMat
  );
  roseOuter.position.set(0, -15.0, 12.6);
  FACADE.add(roseOuter);

  const roseGlass = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.05, 2.05, 0.85, 16)),
    windowMat
  );
  roseGlass.position.set(0, -15.05, 12.6);
  FACADE.add(roseGlass);

  // Sculpted Baroque central gable pediment + cross
  const pediment = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 1.5, 4.6)),
    stoneMat
  );
  pediment.position.set(0, -14.2, 22.8);
  FACADE.add(pediment);

  const crossV = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.45, 0.45, 2.8)),
    shadowStoneMat
  );
  crossV.position.set(0, -14.2, 26.2);
  const crossH = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.6, 0.45, 0.45)),
    shadowStoneMat
  );
  crossH.position.set(0, -14.2, 26.8);
  FACADE.add(crossV, crossH);

  // 5. TOWERS: Iconic twin bell towers flanking the facade
  for (const side of [-1, 1]) {
    const tx = side * 7.6;
    const towerBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.6, 5.6, 25.5)),
      stoneMat
    );
    towerBase.position.set(tx, -13.4, 13.0);
    towerBase.castShadow = true;
    TOWERS.add(towerBase);

    // Belfry opening
    const belfry = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.4, 6.0, 3.6)),
      doorMat
    );
    belfry.position.set(tx, -13.4, 22.8);
    TOWERS.add(belfry);

    // Cornice crown
    const crown = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.3, 6.3, 0.9)),
      shadowStoneMat
    );
    crown.position.set(tx, -13.4, 25.9);
    TOWERS.add(crown);

    // Bell-shaped Baroque cupola dome + spire
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(2.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      stoneMat
    );
    dome.rotation.x = Math.PI / 2;
    dome.position.set(tx, -13.4, 26.2);
    TOWERS.add(dome);

    const spire = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.7, 2.6, 8)),
      shadowStoneMat
    );
    spire.rotation.x = Math.PI / 2;
    spire.position.set(tx, -13.4, 29.6);
    TOWERS.add(spire);
  }

  // 6. ROOFS: Terracotta pitched roofs over nave, wings, and cloister
  const makeGableRoof = (w: number, d: number, rh: number, mat: THREE.Material) => {
    const s = new THREE.Shape();
    s.moveTo(-w * 0.5, 0);
    s.lineTo(w * 0.5, 0);
    s.lineTo(0, rh);
    s.closePath();
    const g = track(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }));
    g.rotateX(Math.PI / 2);
    g.translate(0, d * 0.5, 0);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    return m;
  };

  const naveRoof = makeGableRoof(18.2, 34.4, 4.6, roofMat);
  naveRoof.position.set(0, 4, 18.85);
  ROOFS.add(naveRoof);

  const leftWingRoof = makeGableRoof(13.6, 26.5, 3.2, darkRoofMat);
  leftWingRoof.rotation.z = Math.PI / 2;
  leftWingRoof.position.set(-22, -7, 12.85);
  ROOFS.add(leftWingRoof);

  const rightWingRoof = makeGableRoof(13.6, 26.5, 3.2, darkRoofMat);
  rightWingRoof.rotation.z = Math.PI / 2;
  rightWingRoof.position.set(22, -7, 12.85);
  ROOFS.add(rightWingRoof);

  const backRoof = makeGableRoof(8.6, 56.5, 2.2, roofMat);
  backRoof.rotation.z = Math.PI / 2;
  backRoof.position.set(0, 22, 9.85);
  ROOFS.add(backRoof);

  // 7. DETAILS: Cloister cypress trees + courtyard garden beds
  const lawn = new THREE.Mesh(
    track(new THREE.BoxGeometry(40, 20, 0.3)),
    materials.getFlatMaterial('foliage_sage', 0.94)
  );
  lawn.position.set(0, 9, 0.65);
  DETAILS.add(lawn);

  for (const [cx, cy] of [
    [-16, 12],
    [16, 12],
    [-16, 5],
    [16, 5],
  ]) {
    const cyp = new THREE.Mesh(track(new THREE.ConeGeometry(1.3, 6.2, 7)), hedgeMat);
    cyp.rotation.x = Math.PI / 2;
    cyp.position.set(cx, cy, 3.8);
    DETAILS.add(cyp);
  }

  return {
    group,
    stages: { BASE, WINGS, WALLS, FACADE, TOWERS, ROOFS, DETAILS },
  };
}

/**
 * Stylized clearly-labeled architectural blockout for configurable landmark slots
 * (Câmara Municipal, verified independent churches, or multi-city test hero landmarks).
 */
function buildLandmarkBlockout(
  record: LandmarkRecord,
  materials: SharedMaterialLibrary,
  track: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = materials.getFacadeMaterial('ivory_light');
  const roofMat = materials.getRoofMaterial('terracotta_warm');
  const accentMat = materials.getFlatMaterial('wood_ply_edge', 0.9);

  if (record.type === 'church') {
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(12, 20, 10)), stoneMat);
    body.position.z = 5;
    body.castShadow = true;
    const bellTower = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 4.2, 16)), stoneMat);
    bellTower.position.set(4.5, -8, 8);
    bellTower.castShadow = true;
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(9.2, 3.8, 4)), roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.rotation.y = Math.PI / 4;
    roof.position.z = 11.9;
    g.add(body, bellTower, roof);
  } else if (record.type === 'castle') {
    const keep = new THREE.Mesh(track(new THREE.BoxGeometry(22, 18, 13)), stoneMat);
    keep.position.z = 6.5;
    keep.castShadow = true;
    g.add(keep);
    for (const [tx, ty] of [
      [-10, -8],
      [10, -8],
      [-10, 8],
      [10, 8],
    ]) {
      const tower = new THREE.Mesh(
        track(new THREE.CylinderGeometry(2.8, 3.1, 17, 10)),
        accentMat
      );
      tower.rotation.x = Math.PI / 2;
      tower.position.set(tx, ty, 8.5);
      g.add(tower);
    }
  } else {
    // Town Hall / Civic blockout
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(22, 14, 10.5)), stoneMat);
    base.position.z = 5.25;
    base.castShadow = true;
    const pediment = new THREE.Mesh(track(new THREE.BoxGeometry(9, 2, 3.5)), accentMat);
    pediment.position.set(0, -6.5, 11.5);
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(23, 15, 2.2)), roofMat);
    roof.position.z = 11.4;
    g.add(base, pediment, roof);
  }
  return g;
}

export function createLandmarkActor(
  record: LandmarkRecord,
  projection: LocalGeoProjection,
  materials: SharedMaterialLibrary
): AnimatedLandmarkActor {
  const local = projection.lonLatToLocal(record.position.lon, record.position.lat, 0);
  const root = new THREE.Group();
  root.position.set(local.x, local.y, 0);
  root.rotation.z = -(record.bearingDeg * Math.PI) / 180;
  root.scale.set(record.scaleM[0], record.scaleM[1], record.scaleM[2]);
  root.userData.landmarkId = record.id;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  if (record.assetStatus === 'PROCEDURAL_HERO_MODEL' && record.type === 'monastery') {
    const { group, stages } = buildMosteiroHero(materials, track);
    root.add(group);

    const applyProgress = (rawT: number, reducedMotion = false) => {
      const t = Math.max(0, Math.min(1, rawT));
      if (t <= 0.001) {
        root.visible = false;
        return;
      }
      root.visible = true;
      if (reducedMotion) {
        for (const st of Object.values(stages)) {
          st.visible = true;
          st.scale.setScalar(1);
          st.position.z = 0;
        }
        return;
      }

      const stageAnim = (g: THREE.Group, start: number, dur: number, dropZ = 0) => {
        const u = easeOutCubic(Math.max(0, Math.min(1, (t - start) / dur)));
        g.visible = u > 0.01;
        g.scale.set(1, 1, Math.max(0.02, u));
        g.position.z = (1 - u) * dropZ;
      };

      stageAnim(stages.BASE, 0.0, 0.18, 0);
      stageAnim(stages.WINGS, 0.12, 0.28, 0);
      stageAnim(stages.WALLS, 0.22, 0.28, 0);
      stageAnim(stages.FACADE, 0.36, 0.28, 0);
      stageAnim(stages.TOWERS, 0.52, 0.26, 0);
      stageAnim(stages.ROOFS, 0.68, 0.22, 6.0);
      stageAnim(stages.DETAILS, 0.82, 0.18, 0);
    };

    applyProgress(0);
    return {
      record,
      x: local.x,
      y: local.y,
      root,
      applyProgress,
      dispose: () => disposableGeos.forEach((g) => g.dispose()),
    };
  }

  if (record.assetStatus === 'PROCEDURAL_HERO_MODEL' && record.type === 'town_hall') {
    const { group, applyProgress } = buildAlcobaçaTownHallHero(materials, track);
    root.add(group);
    return {
      record,
      x: local.x,
      y: local.y,
      root,
      applyProgress,
      dispose: () => disposableGeos.forEach((g) => g.dispose()),
    };
  }

  // Stylized blockout for verified churches, or multi-city landmarks
  const blockout = buildLandmarkBlockout(record, materials, track);
  root.add(blockout);

  const applyProgress = (rawT: number, reducedMotion = false) => {
    const t = Math.max(0, Math.min(1, rawT));
    root.visible = t > 0.001;
    const u = reducedMotion ? 1 : easeOutCubic(t);
    blockout.scale.set(1, 1, Math.max(0.02, u));
  };

  applyProgress(0);
  return {
    record,
    x: local.x,
    y: local.y,
    root,
    applyProgress,
    dispose: () => disposableGeos.forEach((g) => g.dispose()),
  };
}
