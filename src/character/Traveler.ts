import * as THREE from 'three';
import type { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import {explorerGeometry,explorerRig} from './Explorer';

const miniatureScale=1.85;
export class MiniatureTraveler {
  readonly root = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  private readonly bones=explorerRig();
  private readonly distant=explorerGeometry(false);
  private detailed?:THREE.BufferGeometry;
  private readonly explorer:THREE.SkinnedMesh;
  private readonly shadow:THREE.Mesh<THREE.CircleGeometry,THREE.MeshBasicMaterial>;
  private stride=0;

  private walkCycle = 0;
  private footprintsMesh: THREE.InstancedMesh<THREE.CircleGeometry,THREE.MeshBasicMaterial>;
  private footprintCursor = 0;
  private footprintCount = 0;
  private maxFootprints = 48;
  private lastFootprintPos = new THREE.Vector2(Infinity, Infinity);
  private stepToggle = false;
  private dummy = new THREE.Object3D();

  constructor(materials: SharedMaterialLibrary) {
    this.root.name = 'TravelerRoot';
    this.root.add(this.bodyGroup);

    this.explorer=new THREE.SkinnedMesh(this.distant,materials.getTravelerMaterial());
    const explorer=this.explorer;
    explorer.name='Craft Paper Explorer';
    explorer.add(this.bones[0]);
    explorer.bind(new THREE.Skeleton(this.bones));
    // Include the longest stride without scanning skinned vertices each frame.
    explorer.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,1.02),1.27);
    this.bodyGroup.add(explorer);

    const shadowGeo = new THREE.CircleGeometry(0.45, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x3b2f23,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.position.z = 0.003;
    this.bodyGroup.add(this.shadow);

    this.bodyGroup.scale.setScalar(miniatureScale);

    // Single InstancedMesh for all footprints (1 draw call)
    const fpGeo = new THREE.CircleGeometry(0.24, 8);
    fpGeo.scale(0.65, 1.35, 1);
    const fpMat = new THREE.MeshBasicMaterial({
      color: 0x6b5a47,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.footprintsMesh = new THREE.InstancedMesh(fpGeo, fpMat, this.maxFootprints);
    this.footprintsMesh.count = 0;
    this.footprintsMesh.frustumCulled = false;
  }

  getFootprintsGroup(): THREE.Object3D {
    return this.footprintsMesh;
  }

  update(
    x: number,
    y: number,
    bearingDeg: number,
    isWalking: boolean,
    dtSec: number,
    visibleScale: number,
    speedMultiplier = 1,
    groundZ = 0,
    zoom = 20,
    reducedMotion = false,
    onFoot = false
  ): void {
    this.root.position.set(x, y, groundZ + 0.018);
    const targetRotZ = -(bearingDeg * Math.PI) / 180;
    this.root.rotation.z = targetRotZ;

    const clampedScale = Math.max(0, Math.min(1, visibleScale));
    this.root.visible = clampedScale > 0.02;
    this.root.scale.setScalar(clampedScale);
    this.bodyGroup.scale.setScalar(onFoot?1:miniatureScale);

    this.footprintsMesh.visible=this.root.visible;
    if(!this.root.visible)return;
    // Hysteresis prevents thrashing while zooming. Build intricate pieces only
    // on the first close approach and keep the skeleton across both levels.
    if(zoom>=19){
      this.detailed??=explorerGeometry(true);
      this.explorer.geometry=this.detailed;
    }else if(zoom<18.65)this.explorer.geometry=this.distant;

    const walking=isWalking&&clampedScale>.25;
    const dt=Math.max(0,Math.min(.1,dtSec));
    if(walking&&!reducedMotion)this.walkCycle+=dt*(onFoot?Math.sign(speedMultiplier)*Math.min(13,Math.abs(speedMultiplier)*7.6):5.8+Math.min(2.5,speedMultiplier*.9));
    const target=walking?1:0;
    this.stride=reducedMotion?0:this.stride+(target-this.stride)*(1-Math.exp(-dt*15));
    if(this.stride<.001)this.stride=0;
    const [body,head,la,ra,lt,rt,ls,rs,lf,rf]=this.bones;
    const swing=Math.sin(this.walkCycle)*this.stride;
    const lift=Math.cos(this.walkCycle)*this.stride;
    // Stance foot stays planted. Fold the other knee during the forward swing.
    lt.rotation.x=swing*.29+Math.max(0,lift)*.24;
    rt.rotation.x=-swing*.29+Math.max(0,-lift)*.24;
    ls.rotation.x=-Math.max(0,lift)*.57;
    rs.rotation.x=-Math.max(0,-lift)*.57;
    lf.rotation.x=-lt.rotation.x-ls.rotation.x;
    rf.rotation.x=-rt.rotation.x-rs.rotation.x;
    la.rotation.x=-swing*.33;
    ra.rotation.x=swing*.33;
    body.rotation.z=swing*.057;
    head.rotation.z=-swing*.087;
    head.rotation.x=(lift*lift-swing*swing)*.022;
    // Compensate for the support leg shortening between hip and ankle.
    body.position.z=.7-.57*(1-Math.cos(swing*.29));

    if(walking){
      const distSinceLast = Math.hypot(
        x - this.lastFootprintPos.x,
        y - this.lastFootprintPos.y
      );
      if (distSinceLast >= (onFoot?.85:1.7)) {
        this.spawnFootprint(x, y, targetRotZ, groundZ, onFoot?.52:1);
        this.lastFootprintPos.set(x, y);
      }
    }
  }

  dispose(){
    this.explorer.skeleton.dispose();
    this.distant.dispose();
    this.detailed?.dispose();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    this.footprintsMesh.geometry.dispose();
    this.footprintsMesh.material.dispose();
    this.footprintsMesh.dispose();
  }

  private spawnFootprint(
    x: number,
    y: number,
    rotZ: number,
    groundZ = 0,
    scale = 1
  ): void {
    this.stepToggle = !this.stepToggle;
    const sideOffset = (this.stepToggle ? 0.36 : -0.36)*scale;
    const ox = Math.cos(rotZ) * sideOffset;
    const oy = Math.sin(rotZ) * sideOffset;

    this.dummy.position.set(x + ox, y + oy, groundZ + 0.06);
    this.dummy.rotation.set(0, 0, rotZ);
    this.dummy.scale.setScalar(scale);
    this.dummy.updateMatrix();

    this.footprintsMesh.setMatrixAt(this.footprintCursor, this.dummy.matrix);
    this.footprintCursor = (this.footprintCursor + 1) % this.maxFootprints;
    this.footprintCount = Math.min(this.maxFootprints, this.footprintCount + 1);
    this.footprintsMesh.count = this.footprintCount;
    this.footprintsMesh.instanceMatrix.needsUpdate = true;
  }

  clearFootprints(): void {
    this.footprintCursor = 0;
    this.footprintCount = 0;
    this.footprintsMesh.count = 0;
    this.footprintsMesh.instanceMatrix.needsUpdate = true;
    this.lastFootprintPos.set(Infinity, Infinity);
  }
}
