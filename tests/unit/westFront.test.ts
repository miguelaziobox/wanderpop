import {describe,expect,it} from 'vitest';
import {Ray,Vector3} from 'three';
import abbey from '@/world/abbey.json';
import {westStair} from '@/world/AbbeyEntrance';
import {WalkSpace} from '@/world/WalkSpace';

// Use the same triangle fans and winding as HouseChunkBuilder.
function depth(x:number,z:number){
  const ray=new Ray(new Vector3(x,-10,z),new Vector3(0,1,0));
  const hit=new Vector3();
  let d=-Infinity;
  for(const [, ...poly] of abbey){
    const points=poly as number[][];
    if(points.every(p=>p[2]<z)||points.every(p=>p[2]>z))continue;
    const v=points.map(p=>new Vector3().fromArray(p));
    for(let i=2;i<v.length;i++){
      if(ray.intersectTriangle(v[0],v[i-1],v[i],true,hit))d=Math.max(d,-hit.y);
    }
  }
  return d;
}

describe('Alcobaça west front',()=>{
  it('leaves daylight through both belfries above the bells',()=>{
    for(const s of [-1,1]){
      expect(depth(s*9.6,28)).toBe(-Infinity);
      expect(depth(s*9.15,25)).toBeGreaterThan(0);
      expect(depth(s*12,28)).toBeGreaterThan(3);
    }
  });
  it('recesses the door behind the stonework and keeps the central rose free of spokes',()=>{
    expect(depth(.3,3.8)).toBeGreaterThan(0);
    expect(depth(.3,3.8)).toBeLessThan(depth(4.7,3.8)-1.5);
    expect(depth(.6,16.23)).toBeCloseTo(2.82);
    expect(depth(1.5,16.23)).toBeGreaterThan(2.9);
  });
  it('keeps walkers on the landing and outside both terraces',()=>{
    const stairs=westStair(()=>0),space=new WalkSpace();
    stairs.blockReturns(space);
    const xy=(u:number,v:number):[number,number]=>[
      -118.73735-.085818*u+.996311*v,-41.9655-.996311*u-.085818*v
    ];
    for(const s of [-1,1]){
      expect(space.clear(...xy(s*14,-6),.3)).toBe(false);
      expect(space.clear(...xy(s*8.6,-5),.3)).toBe(false);
      expect(stairs.walk(...xy(s*9,-5))).toBe(-Infinity);
      expect(stairs.walk(...xy(s*9,-11))).toBeCloseTo(stairs.first-.17);
    }
    expect(space.freeLine(xy(0,-14),xy(0,-1),.5)).toBe(true);
    expect(stairs.walk(...xy(0,-1))+.17).toBeCloseTo(stairs.landing);
  });
});
