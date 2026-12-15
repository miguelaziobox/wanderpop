import {it,expect,vi} from 'vitest';
import * as THREE from 'three';
import {MiniatureTraveler} from '@/character/Traveler';
import type {SharedMaterialLibrary} from '@/materials/MaterialPalette';

function setup(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true});
  const traveler=new MiniatureTraveler({getTravelerMaterial:()=>mat} as SharedMaterialLibrary);
  const model=traveler.bodyGroup.children[0] as THREE.SkinnedMesh;
  const step=(zoom:number,walk=true,still=false,x=0)=>{
    traveler.update(x,3,93,walk,1/60,1,1,4,zoom,still);
    traveler.root.updateMatrixWorld(true);
  };
  return {traveler,model,mat,step};
}
it('uses one indexed mesh, a shared material and bounded geometry for the two explorer levels',()=>{
  const {traveler,model,mat,step}=setup();
  expect(model.isSkinnedMesh).toBe(true);
  expect(model.material).toBe(mat);
  expect(model.skeleton.bones.length).toBe(10);
  const far=model.geometry;
  step(19.2,false);
  const near=model.geometry;
  expect(far).not.toBe(near);
  for(const geo of [near,far]){
    const attrs=geo.attributes;
    expect(geo.groups).toHaveLength(0);
    expect(geo.index!.count/3).toBeLessThan(geo===far?650:4600);
    const size=Object.values(attrs).reduce((sum,a)=>sum+a.array.byteLength,geo.index!.array.byteLength);
    expect(size).toBeLessThan(geo===far?16000:145000);
    expect(attrs.position.array.every(Number.isFinite)).toBe(true);
    expect(Math.max(...geo.index!.array)).toBeLessThan(attrs.position.count);
    expect(attrs.skinWeight.normalized).toBe(true);
    expect(new Set(attrs.skinIndex.array).size).toBe(10);
    expect(attrs.color.normalized).toBe(true);
  }
  step(18.9);expect(model.geometry).toBe(near);
  step(18.5);expect(model.geometry).toBe(far);
  step(18.9);expect(model.geometry).toBe(far);
  step(21);expect(model.geometry).toBe(near);
  const freed=[far,near,model.skeleton,mat].map(g=>vi.spyOn(g,'dispose'));
  traveler.dispose();
  expect(freed.map(fn=>fn.mock.calls.length)).toEqual([1,1,1,0]);
});
it('keeps one sole grounded for the full stride, including switches between levels',()=>{
  const {model,step,traveler}=setup();
  const p=new THREE.Vector3();
  let lifted=0;
  for(let i=0;i<135;i++){
    step(i%36<18?16:21);
    const g=model.geometry;
    const floor=[Infinity,Infinity];
    for(let j=0;j<g.attributes.position.count;j++){
      const leg=g.attributes.skinIndex.getX(j)-8;
      if(leg<0)continue;
      model.getVertexPosition(j,p);
      floor[leg]=Math.min(floor[leg],p.z);
    }
    expect(Math.min(...floor)).toBeCloseTo(0,4);
    if(Math.max(...floor)>.01)lifted++;
  }
  expect(lifted).toBeGreaterThan(50);
  step(20,true,true);
  expect(model.skeleton.bones.every(b=>b.rotation.x===0&&b.rotation.z===0)).toBe(true);
  step(20,false);
  expect(traveler.root.rotation.z).toBeCloseTo(-93*Math.PI/180);
  traveler.dispose();
});
it('preserves the instanced footprint cap and hides the trail with the regional traveler',()=>{
  const {traveler,step}=setup();
  const trail=traveler.getFootprintsGroup() as THREE.InstancedMesh;
  for(let i=0;i<60;i++)step(18,true,false,i*2);
  expect(trail.count).toBe(48);
  traveler.update(0,0,0,false,.01,0);
  expect(trail.visible||traveler.root.visible).toBe(false);
  traveler.clearFootprints();expect(trail.count).toBe(0);
  traveler.dispose();
});
