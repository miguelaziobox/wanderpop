import * as THREE from 'three';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBackSoft(t: number): number {
  const c1 = 1.15;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Bespoke photographic hero model of Câmara Municipal de Alcobaça
 * (Paços do Concelho / Chalet de Oriol Pena), reconstructed from the 7 user-supplied
 * photographs in 01_REFERENCE_IMAGES/02_TOWN_HALL_USER_PHOTOS/:
 *
 * - Salmon/dusty pink painted paper walls (#D98E80) sharing the 512px packed RGBA mask
 * - Light limestone ground plinth & front entrance stairs
 * - Three prominent steep asymmetric front gables (left medium, center tallest, right dormer)
 * - Prominent cylindrical right-side corner turret with tall pointed flared conical terracotta roof + finial
 * - Cream corner pilasters, stringcourses, narrow window surrounds & gable verge trim
 * - 7-stage foldable assembly rig: BASE -> WALLS -> GABLES -> TURRET -> ROOFS -> CONE_SPIRE -> DETAILS
 */
export function buildAlcobaçaTownHallHero(
  materials: SharedMaterialLibrary,
  track: <T extends THREE.BufferGeometry>(g: T) => T
): {
  group: THREE.Group;
  applyProgress: (t: number, reducedMotion?: boolean) => void;
} {
  const group = new THREE.Group();
  group.name = 'TownHall_ChaletOriolPena';

  // Uses the EXACT SAME globally shared packed RGBA mask material library!
  const pinkMat = materials.getFacadeMaterial('townhall_pink');
  const creamMat = materials.getLightWoodMaterial('townhall_cream');
  const stoneMat = materials.getFacadeMaterial('townhall_stone');
  const cardboardMat = materials.getCardboardEdgeMaterial('cardboard_core');
  const roofMat = materials.getRoofMaterial('townhall_roof');
  const spireMat = materials.getFlatMaterial('townhall_spire', 0.72);
  const windowMat = materials.getFlatMaterial('window_glass', 0.65);
  const doorMat = materials.getFlatMaterial('monastery_shadow', 0.85);
  const ironMat = materials.getFlatMaterial('balcony_iron', 0.78);

  const BASE = new THREE.Group();
  BASE.name = 'BASE';
  const WALLS = new THREE.Group();
  WALLS.name = 'WALLS';
  const GABLES = new THREE.Group();
  GABLES.name = 'GABLES';
  const TURRET = new THREE.Group();
  TURRET.name = 'TURRET';
  const ROOFS = new THREE.Group();
  ROOFS.name = 'ROOFS';
  const CONE_SPIRE = new THREE.Group();
  CONE_SPIRE.name = 'CONE_SPIRE';
  const DETAILS = new THREE.Group();
  DETAILS.name = 'DETAILS';

  group.add(BASE, WALLS, GABLES, TURRET, ROOFS, CONE_SPIRE, DETAILS);

  // 1. BASE: Cardboard edge pad + light limestone cellar plinth + front entrance steps
  const basePad = new THREE.Mesh(
    track(new THREE.BoxGeometry(20.5, 15.0, 0.32)),
    cardboardMat
  );
  basePad.position.set(0.5, 0, 0.16);
  BASE.add(basePad);

  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(17.2, 12.0, 1.7)),
    stoneMat
  );
  plinth.position.set(-0.6, 0, 1.15);
  BASE.add(plinth);

  const turretPlinth = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.75, 2.82, 1.7, 18)),
    stoneMat
  );
  turretPlinth.rotation.x = Math.PI / 2;
  turretPlinth.position.set(8.2, -3.6, 1.15);
  BASE.add(turretPlinth);

  // Front entrance stairs leading to recessed left-center portal
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.4, 2.4 - s * 0.36, 0.34)),
      stoneMat
    );
    step.position.set(-3.4, -7.2 + s * 0.18, 0.34 + s * 0.32);
    BASE.add(step);
  }

  // 2. WALLS: Salmon-pink asymmetrical 2-story main chalet body + cream pilasters & stringcourses
  const mainBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(16.8, 11.6, 8.6)),
    pinkMat
  );
  mainBody.position.set(-0.6, 0, 6.3);
  WALLS.add(mainBody);

  // Slightly projecting central bay & left gable bay (matching 01_front_oblique.webp)
  const centerBay = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 1.4, 8.8)),
    pinkMat
  );
  centerBay.position.set(0.4, -6.1, 6.4);
  WALLS.add(centerBay);

  const leftBay = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.4, 0.8, 8.6)),
    pinkMat
  );
  leftBay.position.set(-6.8, -5.9, 6.3);
  WALLS.add(leftBay);

  // Cream vertical pilasters & horizontal floor stringcourses
  for (const px of [-9.0, -4.6, -2.4, 3.2, 5.8]) {
    const pil = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.48, 0.48, 8.9)),
      creamMat
    );
    pil.position.set(px, -6.25, 6.4);
    WALLS.add(pil);
  }
  const midCourse = new THREE.Mesh(
    track(new THREE.BoxGeometry(17.4, 12.2, 0.28)),
    creamMat
  );
  midCourse.position.set(-0.6, -0.2, 6.1);
  WALLS.add(midCourse);

  // 3. GABLES: Three unmistakable steep asymmetric front gables + side gable
  const makeGableWall = (w: number, h: number, depth: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w * 0.5, 0);
    shape.lineTo(w * 0.5, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const g = track(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
    g.rotateX(Math.PI / 2);
    return g;
  };

  // Tallest central front gable
  const mainGable = new THREE.Mesh(makeGableWall(5.7, 5.8, 1.6), pinkMat);
  mainGable.position.set(0.4, -5.2, 10.6);
  GABLES.add(mainGable);

  // Medium left front gable
  const leftGable = new THREE.Mesh(makeGableWall(4.6, 4.4, 1.4), pinkMat);
  leftGable.position.set(-6.8, -5.0, 10.5);
  GABLES.add(leftGable);

  // Smaller right dormer gable (between center bay and turret)
  const rightDormer = new THREE.Mesh(makeGableWall(3.1, 3.2, 1.4), pinkMat);
  rightDormer.position.set(4.9, -4.8, 10.5);
  GABLES.add(rightDormer);

  // Cream decorative gable bargeboard trims + finials
  const addGableVerge = (cx: number, cy: number, cz: number, w: number, h: number) => {
    const slopeLen = Math.hypot(w * 0.52, h);
    const angle = Math.atan2(h, w * 0.52);
    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(
        track(new THREE.BoxGeometry(slopeLen, 0.32, 0.34)),
        creamMat
      );
      board.position.set(cx + side * w * 0.26, cy, cz + h * 0.5 + 0.12);
      board.rotation.y = side * angle;
      GABLES.add(board);
    }
    const finial = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 6)),
      creamMat
    );
    finial.rotation.x = Math.PI / 2;
    finial.position.set(cx, cy, cz + h + 0.55);
    GABLES.add(finial);
  };
  addGableVerge(0.4, -6.85, 10.6, 5.9, 5.9);
  addGableVerge(-6.8, -6.45, 10.5, 4.8, 4.5);
  addGableVerge(4.9, -6.25, 10.5, 3.3, 3.3);

  // 4. TURRET: Iconic cylindrical right-side corner tower (3 stories)
  const turretWall = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.62, 2.68, 11.4, 20)),
    pinkMat
  );
  turretWall.rotation.x = Math.PI / 2;
  turretWall.position.set(8.2, -3.6, 7.65);
  TURRET.add(turretWall);

  // Cream turret horizontal moldings
  for (const tz of [6.1, 9.9, 13.2]) {
    const ring = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.74, 2.74, 0.26, 20)),
      creamMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(8.2, -3.6, tz);
    TURRET.add(ring);
  }

  // 5. ROOFS: Steep intersecting terracotta roofs (~52° pitch) + pink chimneys
  const makeSteepRoof = (span: number, ridgeH: number, length: number) => {
    const s = new THREE.Shape();
    s.moveTo(-span * 0.5, 0);
    s.lineTo(span * 0.5, 0);
    s.lineTo(0, ridgeH);
    s.closePath();
    const g = track(new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }));
    g.rotateX(Math.PI / 2);
    g.translate(0, length * 0.5, 0);
    return g;
  };

  // Main transverse chalet roof
  const mainRoof = new THREE.Mesh(makeSteepRoof(12.6, 6.2, 17.6), roofMat);
  mainRoof.rotation.z = Math.PI / 2;
  mainRoof.position.set(-0.6, 0, 10.45);
  ROOFS.add(mainRoof);

  // Intersecting front gable roofs
  const centerRoof = new THREE.Mesh(makeSteepRoof(6.2, 6.0, 8.2), roofMat);
  centerRoof.position.set(0.4, -2.57, 10.55);
  ROOFS.add(centerRoof);

  const leftRoof = new THREE.Mesh(makeSteepRoof(5.1, 4.6, 6.4), roofMat);
  leftRoof.position.set(-6.8, -3.04, 10.45);
  ROOFS.add(leftRoof);

  const rightRoof = new THREE.Mesh(makeSteepRoof(3.6, 3.4, 5.2), roofMat);
  rightRoof.position.set(4.9, -3.45, 10.45);
  ROOFS.add(rightRoof);

  // Slender pink chimneys seen in 02_tower_side.webp & 05_roof_aerial.webp
  for (const [cx, cy, cz] of [
    [-2.2, 1.5, 16.4],
    [4.4, 2.2, 15.8],
  ]) {
    const chim = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.95, 3.2)), pinkMat);
    chim.position.set(cx, cy, cz);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.18, 0.25)), creamMat);
    cap.position.set(cx, cy, cz + 1.7);
    ROOFS.add(chim, cap);
  }

  // 6. CONE_SPIRE: Flared conical terracotta turret roof + dormer oculus + tall metal spire
  const eaveSkirt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.75, 3.65, 1.1, 22)),
    roofMat
  );
  eaveSkirt.rotation.x = Math.PI / 2;
  eaveSkirt.position.set(8.2, -3.6, 13.75);
  CONE_SPIRE.add(eaveSkirt);

  const tallCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(2.75, 6.6, 22)),
    roofMat
  );
  tallCone.rotation.x = Math.PI / 2;
  tallCone.position.set(8.2, -3.6, 17.55);
  CONE_SPIRE.add(tallCone);

  const spireFinial = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.05, 0.22, 2.2, 8)),
    spireMat
  );
  spireFinial.rotation.x = Math.PI / 2;
  spireFinial.position.set(8.2, -3.6, 21.6);
  CONE_SPIRE.add(spireFinial);

  // Tiny turret roof oculus dormer
  const oculus = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.36, 0.36, 0.65, 10)),
    creamMat
  );
  oculus.position.set(7.1, -5.8, 15.6);
  CONE_SPIRE.add(oculus);

  // 7. DETAILS: Tall narrow cream-trimmed windows, entrance double doors & Juliet railings
  const addWindow = (
    x: number,
    y: number,
    z: number,
    w = 1.15,
    h = 2.35,
    rotZ = 0
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.z = rotZ;

    const frame = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.34, 0.22, h + 0.34)),
      creamMat
    );
    const glass = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, 0.28, h)),
      windowMat
    );
    const rail = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.16, 0.34, 0.55)),
      ironMat
    );
    rail.position.set(0, -0.08, -h * 0.32);
    const mullion=new THREE.Mesh(track(new THREE.BoxGeometry(.055,.04,h)),creamMat);
    mullion.position.y=-.16;
    const transom=new THREE.Mesh(track(new THREE.BoxGeometry(w,.04,.055)),creamMat);
    transom.position.set(0,-.16,h*.2);
    wg.add(frame,glass,rail,mullion,transom);
    DETAILS.add(wg);
  };

  // Front facade windows across 2 main floors + 3 gable attics
  for (const [wx, wy, wz, ww, wh] of [
    [-6.8, -6.32, 4.1, 1.15, 2.4],
    [-6.8, -6.32, 8.1, 1.15, 2.4],
    [-6.8, -6.51, 12.1, 1.0, 1.75],
    [-3.4, -5.88, 8.1, 1.15, 2.4],
    [-0.9, -6.82, 4.1, 1.15, 2.4],
    [1.7, -6.82, 4.1, 1.15, 2.4],
    [-0.9, -6.82, 8.1, 1.15, 2.4],
    [1.7, -6.82, 8.1, 1.15, 2.4],
    [0.4, -6.85, 12.5, 1.1, 1.9],
    [4.9, -5.88, 4.1, 1.4, 2.4],
    [4.9, -5.88, 8.1, 1.4, 2.4],
    [4.9, -6.27, 11.7, 0.95, 1.55],
  ]) {
    addWindow(wx, wy, wz, ww, wh);
  }

  // Front entrance recessed double door at top of stairs
  const doorFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.32, 3.1)),
    creamMat
  );
  doorFrame.position.set(-3.4, -5.86, 3.55);
  const doorLeaf = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.55, 0.38, 2.75)),
    doorMat
  );
  doorLeaf.position.set(-3.4, -5.9, 3.45);
  DETAILS.add(doorFrame, doorLeaf);

  // Turret stacked curved-front windows (3 levels facing front & right)
  for (const tz of [4.1, 8.0, 11.5]) {
    addWindow(8.2, -6.28, tz, 1.05, 2.25, 0);
    addWindow(10.85, -3.6, tz, 1.05, 2.25, Math.PI / 2);
  }

  // 7-stage assembly timeline (0 -> 1)
  const applyProgress = (rawT: number, reducedMotion = false) => {
    const t = Math.max(0, Math.min(1, rawT));
    if (t <= 0.001) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const allStages = [BASE, WALLS, GABLES, TURRET, ROOFS, CONE_SPIRE, DETAILS];
    if (reducedMotion) {
      for (const st of allStages) {
        st.visible = true;
        st.scale.setScalar(1);
        st.position.z = 0;
      }
      return;
    }

    const stage = (
      g: THREE.Group,
      start: number,
      dur: number,
      dropZ = 0,
      bouncy = false
    ) => {
      const u = Math.max(0, Math.min(1, (t - start) / dur));
      const e = bouncy ? easeOutBackSoft(u) : easeOutCubic(u);
      g.visible = u > 0.01;
      g.scale.set(1, 1, Math.max(0.02, e));
      g.position.z = (1 - Math.min(1, e)) * dropZ;
    };

    stage(BASE, 0.0, 0.16, 0, false);
    stage(WALLS, 0.1, 0.24, 0, true);
    stage(GABLES, 0.28, 0.22, 0, true);
    stage(TURRET, 0.38, 0.24, 0, true);
    stage(ROOFS, 0.56, 0.22, 5.5, false);
    stage(CONE_SPIRE, 0.72, 0.18, 6.5, false);
    stage(DETAILS, 0.84, 0.16, 0, false);
  };

  applyProgress(0);
  return { group, applyProgress };
}
