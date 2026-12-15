import * as THREE from 'three';
import type { TreeRecord } from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';

export interface AnimatedTreeActor {
  id: string;
  chunkId: string;
  x: number;
  y: number;
  root: THREE.Group;
  baseDisc: THREE.Mesh;
  baseRadius: number;
  applyProgress: (t: number) => void;
}

function easeOutBack(t: number): number {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Generates handcrafted crossed-blade cut-paper / slotted thin-wood trees
 * matching reference_images/04_street_wood_assembly.png (no gears, pure slot-in blades).
 */
export function buildCutPaperTree(
  tree: TreeRecord,
  projection: LocalGeoProjection,
  materials: SharedMaterialLibrary,
  groundZ = 0
): AnimatedTreeActor {
  const local = projection.lonLatToLocal(tree.position[0], tree.position[1], 0);
  const root = new THREE.Group();
  root.position.set(local.x, local.y, groundZ + 0.04);

  // Slotted circular wooden base disc
  const baseGeo = new THREE.CylinderGeometry(
    tree.canopyRadiusM * 0.45,
    tree.canopyRadiusM * 0.48,
    0.16,
    12
  );
  baseGeo.rotateX(Math.PI / 2);
  const baseMat = materials.getFlatMaterial('wood_ply_edge', 0.9);
  const baseDisc = new THREE.Mesh(baseGeo, baseMat);
  baseDisc.position.z = 0.08;
  root.add(baseDisc);

  const foliageColorKey =
    tree.species === 'cypress'
      ? 'foliage_cypress'
      : tree.species === 'olive'
        ? 'foliage_sage'
        : tree.species === 'pine'
          ? 'foliage_olive'
          : 'foliage_bright';

  const foliageMat = materials.getFlatMaterial(foliageColorKey, 0.92, true);
  const trunkMat = materials.getFlatMaterial('trunk_wood', 0.9, true);

  // Create 2 or 3 intersecting paper/wood silhouette blades that fan open from flat
  const bladeCount = tree.species === 'cypress' ? 3 : 2;
  const blades: THREE.Group[] = [];

  const h = tree.heightM;
  const r = tree.canopyRadiusM;

  for (let i = 0; i < bladeCount; i++) {
    const blade = new THREE.Group();
    const targetYaw = (i * Math.PI) / bladeCount;

    // Trunk strip
    const trunkH = tree.species === 'cypress' ? h * 0.25 : h * 0.42;
    const trunkGeo = new THREE.BoxGeometry(r * 0.22, 0.14, trunkH);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.z = trunkH * 0.5;
    trunk.castShadow = true;
    blade.add(trunk);

    // Cut-paper canopy silhouette (multi-lobed organic shape)
    const canopyShape = new THREE.Shape();
    if (tree.species === 'cypress') {
      canopyShape.moveTo(0, trunkH * 0.8);
      canopyShape.quadraticCurveTo(r * 0.62, h * 0.45, 0, h);
      canopyShape.quadraticCurveTo(-r * 0.62, h * 0.45, 0, trunkH * 0.8);
    } else {
      const cy = trunkH + (h - trunkH) * 0.45;
      const rx = r * (i === 0 ? 1.0 : 0.92);
      const ry = (h - trunkH) * 0.55;
      for(let j=0;j<40;j++) {
        const a=j*Math.PI/20;
        const lobe=1+.088*Math.cos(8*a+i)+.046*Math.sin(5*a);
        const x=rx*lobe*Math.cos(a),y=cy+ry*lobe*Math.sin(a);
        if(j===0) canopyShape.moveTo(x,y);
        else canopyShape.lineTo(x,y);
      }
      canopyShape.closePath();
    }

    const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
      depth: 0.16,
      bevelEnabled: false,
      curveSegments: 10,
    });
    // Rotate so X is width, Z is height, Y is thin wood sheet thickness
    canopyGeo.rotateX(Math.PI / 2);
    canopyGeo.translate(0, 0.08, 0);

    const canopyMesh = new THREE.Mesh(canopyGeo, foliageMat);
    canopyMesh.castShadow = true;
    blade.add(canopyMesh);

    blade.userData.targetYaw = targetYaw;
    root.add(blade);
    blades.push(blade);
  }

  const applyProgress = (rawT: number) => {
    const t = Math.max(0, Math.min(1, rawT));
    if (t <= 0.001) {
      root.visible = false;
      return;
    }
    root.visible = true;
    const baseScale = Math.min(1, t * 2.5);
    baseDisc.scale.setScalar(baseScale);

    // Blades hinge up from flat on the ground, then fan apart into crossed slot position
    const liftT = Math.min(1, t / 0.65);
    const fanT = Math.max(0, Math.min(1, (t - 0.35) / 0.65));
    const liftAngle = (1 - easeOutBack(liftT)) * (Math.PI * 0.5);

    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      const targetYaw = b.userData.targetYaw as number;
      b.rotation.z = targetYaw * easeOutBack(fanT);
      b.rotation.x = Math.max(0, liftAngle);
    }
  };

  applyProgress(0);

  return {
    id: tree.id,
    chunkId: tree.chunkId,
    x: local.x,
    y: local.y,
    baseDisc,
    baseRadius: tree.canopyRadiusM*.48,
    root,
    applyProgress,
  };
}
