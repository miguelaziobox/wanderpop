import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import type {InstancedMesh} from 'three';
import {StreetLife} from '@/world/StreetLife';
import {Driver} from '@/world/Driver';
import {DriveGestures} from '@/components/driveGestures';
import {Traffic,overlap} from '@/world/Traffic';
import {WalkSpace} from '@/world/WalkSpace';
import type {PointerEvent} from 'react';

it('keeps the Alcobaça circuits moving for a minute and varies car paint',()=>{
 const life=new StreetLife(JSON.parse(readFileSync('public/city-data/alcobaca/realm.json','utf8')),()=>0);
 const t=life.traffic, waits=t.agents.map(()=>0);
 let high=0;
 for(let i=0;i<240;i++){
  t.advance(.25);
  t.agents.forEach((a,j)=>{waits[j]=a.v<.12?waits[j]+.25:0;high=Math.max(high,waits[j])});
 }
 expect(high).toBeLessThan(6);
 life.update(0,0,0,5000);
 const colors=new Set<string>();
 const paint=(life.root.children[0] as InstancedMesh).geometry.attributes.outfit;
 life.carSources.forEach((car,i)=>{
   if(car)colors.add([paint.getX(i),paint.getY(i),paint.getZ(i)].join(','));
 });
 expect(colors.size).toBe(7);
 life.dispose();
},30000);

const lane={pts:[[-20,0],[60,0],[60,2.1],[-20,2.1],[-20,0]] as [number,number][],
 lengths:[0,80,82.1,162.1,164.2],length:164.2,width:2.1,speed:5,count:1,seed:0};
const gas={gas:true,brake:false,left:false,right:false,reverse:false};
const parked={x:0,y:0,dx:1,dy:0,id:-2,v:0,car:true};

it('follows a slower car in lane, brakes early and resumes',()=>{
 const t=new Traffic([{...lane,seed:32/lane.length,speed:2}]);
 const d=new Driver(()=>0,new WalkSpace(),t,[]);
 t.driver=d;
 d.v=7;
 let gap=Infinity;
 for(let i=0;i<150;i++){
   d.advance(.05,gas);t.advance(.05);
   gap=Math.min(gap,t.agents[0].x-d.x);
 }
 expect(gap).toBeGreaterThan(5);
 expect(d.y).toBe(0);
 expect(d.v).toBeCloseTo(2,0);
 t.take(0);d.advance(.15,gas);
 expect(d.v).toBeGreaterThan(2.4);
});

for(const wide of [true,false])it('checks clearance before a return turn, wide = '+wide,()=>{
 const t=new Traffic([lane],()=>wide);
 t.driver=parked;
 const car=t.agents[0];
 let maxStep=0;
 for(let i=0;i<240;i++){
   const {x,y}=car;
   t.advance(.05);
   maxStep=Math.max(maxStep,Math.hypot(car.x-x,car.y-y));
   expect(overlap(car,parked)).toBe(false);
 }
 expect(maxStep).toBeLessThan(.27);
 expect(car.dx).toBe(wide?-1:1);
 expect(car.v>.5).toBe(wide);
});
it('walks back along the pavement when the path stays blocked',()=>{
 const t=new Traffic([{...lane,width:0,speed:1,seed:15/lane.length}]);
 t.driver=parked;
 for(let i=0;i<32;i++)t.advance(.25);
 expect(t.agents[0].dx).toBe(-1);
 expect(t.agents[0].v).toBeGreaterThan(.5);
});
it('handles steering across the angle seam, concurrent touch, orbit and pinch limits',()=>{
 const g=new DriveGestures(),d=new Driver(()=>0,new WalkSpace(),new Traffic([]),[]);
 const target={setPointerCapture:()=>{},clientWidth:500,getBoundingClientRect:()=>({left:0,top:0,width:200,height:200})};
 const pointer=(pointerId:number,clientX:number,clientY:number)=>({pointerId,clientX,clientY,currentTarget:target,target} as unknown as PointerEvent);
 g.startWheel(pointer(1,0,101));g.moveWheel(pointer(1,0,99));g.release(2);
 expect(g.steering).toBeCloseTo(-.01);
 g.moveWheel(pointer(1,100,0));expect(g.steering).toBeLessThan(-.8);
 g.release(1);expect(g.steering).toBeUndefined();
 g.startView(pointer(2,30,30));g.moveView(pointer(2,230,30),d);
 expect(d.orbit).toBeCloseTo(Math.PI);
 g.startView(pointer(3,240,30));g.moveView(pointer(3,350,30),d);
 expect(d.rangeFactor).toBe(.76);
 g.moveView(pointer(3,240,30),d);expect(d.rangeFactor).toBe(1.22);
 d.centerView();expect([d.rangeFactor,d.orbit]).toEqual([1,0]);
});

it('releases a queue behind a parked player without cutting across another car',()=>{
 const long={...lane,pts:[[-120,0],[60,0],[60,2.1],[-120,2.1],[-120,0]] as [number,number][],
   lengths:[0,180,182.1,362.1,364.2],length:364.2};
 const t=new Traffic([100,108,116].map(x=>({...long,seed:x/long.length})),()=>true);
 t.driver={...parked,x:8};
 for(let i=0;i<500;i++){
   t.advance(.05);
   for(const a of t.agents){
     expect(overlap(a,t.driver)).toBe(false);
     expect(t.agents.some(b=>a!==b&&overlap(a,b))).toBe(false);
   }
 }
 expect(t.agents.every(a=>a.dx<0&&a.v>0)).toBe(true);
});
