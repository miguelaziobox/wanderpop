import {it,expect} from 'vitest';
import {CameraGuard} from '@/world/CameraGuard';

function guard(){
  return new CameraGuard({tile:[[12,0,[
    [[-10,-10],[10,-10],[10,10],[-10,10]],
    [[-4,-4],[4,-4],[4,4],[-4,4]]
  ]]]},()=>2);
}

it('keeps a clearance from walls and terrain but allows courtyards and roofs',()=>{
  const g=guard();
  expect(g.clear({x:0,y:0,z:4})).toBe(true);
  expect(g.clear({x:8,y:0,z:10})).toBe(false);
  expect(g.clear({x:-11,y:0,z:10})).toBe(false);
  expect(g.clear({x:-12,y:0,z:10})).toBe(true);
  expect(g.clear({x:8,y:0,z:25})).toBe(true);
  expect(g.clear({x:32,y:0,z:2.4})).toBe(false);
});

it('stops a fast drag through a building and allows retreat',()=>{
  const g=guard();
  expect(g.constrain(-14,0,4,0,0,false)).toEqual({});
  expect(g.constrain(14,0,4,0,0,true)).toEqual({blocked:true});
  expect(g.constrain(-15,0,4,0,0,true)).toEqual({});
});

it('raises a tour camera over a wall or zooms out above a roof',()=>{
  const g=guard();
  const safe=g.constrain(0,0,9,75,90,false);
  expect(safe.pitch).toBeLessThan(75);
  expect(safe.zoomDelta).toBe(0);
  const roof=g.constrain(7,0,4,0,0,false);
  expect(roof.zoomDelta).toBeLessThan(0);
  expect(g.clear({x:7,y:0,z:2+4/2**roof.zoomDelta!})).toBe(true);
});
