import {describe,it,expect} from 'vitest';
import {atPoint,keys,spots,Surprises} from '@/world/Surprises';
import {Groves} from '@/world/Groves';
import {buildingAtHit,fixedTargets,nearestHint,hintCollision,placeTargets,hasHintArrow} from '@/world/ObjectHints';
import {places} from '@/world/Places';
import {BoxGeometry,Float32BufferAttribute,Mesh,Raycaster,Vector3,InstancedMesh,Matrix4} from 'three';

describe('Environmental surprises',()=>{
  it('omits trees, folding houses and car horns from the arrow hints',()=>{
    expect(hasHintArrow('leaves')).toBe(false);
    expect(hasHintArrow('house')).toBe(false);
    for(const t of [...fixedTargets(),...placeTargets()])expect(hasHintArrow(t.kind)).toBe(true);
    expect(hasHintArrow('car')).toBe(false);
    expect(hasHintArrow('balloon')).toBe(true);
    expect(hasHintArrow('discovery')).toBe(true);
  });
  it('covers the place catalogue without duplicating live game and story entrances',()=>{
    const live=new Map([['abbey','bells'],['castle','castle'],['stadium','football'],['tennis','tennis'],['artur','cafe']]);
    const stops=placeTargets(),fixed=fixedTargets();
    for(const place of places){
      const action=live.get(place.key);
      if(action)expect(fixed.some(t=>t.kind===action)).toBe(true);
      const matches=stops.filter(t=>t.key==='poi:'+place.key);
      expect(matches).toHaveLength(action?0:1);
      if(!action)expect(matches[0]).toMatchObject({kind:'place',x:place.x,y:place.y});
    }
    expect(stops.some(t=>t.key==='poi:hall')).toBe(true);
  });
  it('groups projected hints within the active tap radius',()=>{
    const stop={u:30,v:25};
    expect(hintCollision([stop],60,50,42)).toBe(stop);
    expect(hintCollision([stop],72,25,42)).toBeUndefined();
    expect(hintCollision([stop],72,25,60)).toBe(stop);
  });
  it('picks the same building across its roof, sides and facade without capturing empty space',()=>{
    const geometry=new BoxGeometry(300,100,60);
    geometry.setAttribute('buildingIndex',new Float32BufferAttribute(new Array(24).fill(1),1));
    const mesh=new Mesh(geometry);
    const building={id:'large'};
    mesh.userData.simpleRecords=[{id:'other'},building];
    const pick=(x:number,y:number,z:number,dx:number,dy:number,dz:number)=>{
      const hit=new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz)).intersectObject(mesh)[0];
      return hit&&buildingAtHit(hit);
    };
    expect(pick(-149,0,100,0,0,-1)).toBe(building);
    expect(pick(149,-100,0,0,1,0)).toBe(building);
    expect(pick(200,0,0,-1,0,0)).toBe(building);
    expect(pick(151,0,100,0,0,-1)).toBeUndefined();
    geometry.dispose();
  });
  it('reveals only the closest touch hint and clears it beyond the proximity radius',()=>{
    const a={u:50,v:80},b={u:100,v:100};
    expect(nearestHint([a,b],85,98)).toBe(b);
    b.u=220;
    expect(nearestHint([a,b],85,98)).toBe(a);
    expect(nearestHint([a,b],155,190)).toBeUndefined();
  });
  it('gives each fixed location a unique target including all three fountains and all four club courts',()=>{
    const targets=fixedTargets();
    expect(new Set(targets.map(t=>t.key)).size).toBe(targets.length);
    expect(targets.filter(t=>t.kind==='tennis')).toHaveLength(4);
    expect(targets.filter(t=>t.kind==='water')).toHaveLength(3);
    for(const t of targets.filter(t=>t.key!=='garden'))expect(atPoint(t.x,t.y)).toBe(t.kind);
  });
  it('resolves all preview centres and leaves ordinary walks alone',()=>{
    for(const k of keys)expect(atPoint(spots[k][2],spots[k][3])).toBe(k);
    expect(atPoint(-150,-50)).toBeUndefined();
  });
  it.each(keys)('%s stays finite, bounded and expires',k=>{
    const fx=new Surprises();
    fx.play(k);
    for(let i=0;i<80;i++){
      if(!fx.tick(.1,()=>5,false))break;
      expect(fx.mesh.count).toBeGreaterThan(0);
      expect(fx.mesh.count).toBeLessThanOrEqual(fx.mesh.instanceMatrix.count);
      expect(fx.mesh.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    }
    expect(fx.tick(.2,()=>5,false)).toBe(false);
    expect(fx.mesh.visible).toBe(false);
    fx.dispose();
  });
  it('holds a static reduced-motion pose and replaces the previous scene on replay',()=>{
    const fx=new Surprises();
    fx.play('water');fx.tick(.1,()=>0,true);
    const first=fx.mesh.instanceMatrix.array.slice();
    fx.tick(.5,()=>0,true);
    expect(fx.mesh.instanceMatrix.array).toEqual(first);
    fx.play('car');fx.tick(.1,()=>0,true);
    expect(fx.mesh.count).toBe(6);
    fx.dispose();
  });
  it('keeps tree roots planted and restores the original matrix',()=>{
    const grove=new Groves([[-178,2,4]],()=>2);
    const tree=grove.root.children[0] as InstancedMesh;
    const before=new Matrix4(),after=new Matrix4();
    tree.getMatrixAt(0,before);
    grove.shake();grove.sway(.18);tree.getMatrixAt(0,after);
    expect(before.equals(after)).toBe(false);
    expect(before.elements.slice(12)).toEqual(after.elements.slice(12));
    grove.sway(0);tree.getMatrixAt(0,after);expect(before.equals(after)).toBe(true);
    grove.dispose();
  });
  it('uses the tapped court and tracks the horn on a moving car',()=>{
    const fx=new Surprises(),matrix=new Matrix4();
    const firstX=()=>{fx.tick(.1,()=>0,true);fx.mesh.getMatrixAt(0,matrix);return matrix.elements[12]};
    fx.play('tennis',75,378);
    const west=firstX();
    fx.play('tennis',124,383);
    expect(firstX()-west).toBeCloseTo(49.7,0);
    fx.play('car');fx.car={x:10,y:15};
    const start=firstX();fx.car.x+=4;
    expect(firstX()-start).toBeCloseTo(4);
    fx.dispose();
  });
});
