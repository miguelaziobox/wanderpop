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

it('meters approaching streets, keeps all cars visible and releases them after the player passes',()=>{
 const routes=[4,11,18,25].map(x=>({...lane,
   pts:lane.pts.map(([u,v]):[number,number]=>[x-v,u])}));
 const traffic=new Traffic(routes);
 const player={...parked,v:10};
 traffic.driver=player;
 const cars=[...traffic.agents];
 for(let i=0;i<80;i++){
   const before=cars.map(a=>a.y);
   traffic.advance(.05);
   expect(traffic.agents).toHaveLength(4);
   expect(cars.filter(a=>a.y>-12).length).toBeLessThanOrEqual(2);
   cars.forEach((car,j)=>{
     expect(traffic.agents[j]===car).toBe(true);
     expect(Math.abs(car.y-before[j])).toBeLessThan(.26);
     expect(overlap(player,car)).toBe(false);
   });
 }
 expect(cars.filter(a=>a.y>-12)).toHaveLength(2);
 for(let i=0;i<160;i++){
   player.x+=.5;
   traffic.advance(.05);
   for(const a of cars)expect(overlap(player,a)).toBe(false);
 }
 expect(cars.every(a=>a.y>0)).toBe(true);
});

it('moves excess cars out of an already crowded approach without teleporting',()=>{
 const routes=[4,11,18,25].map(x=>({...lane,seed:13/lane.length,
   pts:lane.pts.map(([u,v]):[number,number]=>[x-v,u])}));
 const traffic=new Traffic(routes);
 traffic.driver={...parked,v:10};
 for(const car of traffic.agents)car.v=0;
 for(let i=0;i<80;i++){
   const before=traffic.agents.map(a=>a.y);
   traffic.advance(.05);
   traffic.agents.forEach((car,j)=>expect(Math.abs(car.y-before[j])).toBeLessThan(.26));
 }
 expect(traffic.agents).toHaveLength(4);
 expect(traffic.agents.filter(a=>a.y>-12).length).toBeLessThanOrEqual(2);
});

it('holds crossing traffic for a predicted left turn and lets it proceed when the child straightens',()=>{
 const traffic=new Traffic([{...lane,pts:lane.pts.map(([x,y]):[number,number]=>[x,y+8]),seed:12/lane.length}]);
 const player={...parked,v:6,steer:.25};
 traffic.driver=player;
 const car=traffic.agents[0];
 for(let i=0;i<80;i++)traffic.advance(.05);
 expect(car.x).toBeLessThan(6);
 expect(car.v).toBeLessThan(.2);
 player.steer=0;
 for(let i=0;i<60;i++)traffic.advance(.05);
 expect(car.x).toBeGreaterThan(10);
});

it('backs a stopped queue away when the child needs reverse gear',()=>{
 const traffic=new Traffic([14,8].map(d=>({...lane,seed:d/lane.length})));
 traffic.driver={...parked,reversing:true};
 for(const a of traffic.agents)a.v=0;
 for(let i=0;i<100;i++){
   traffic.advance(.05);
   const [first,second]=traffic.agents;
   expect(overlap(first,second)).toBe(false);
   expect(overlap(first,traffic.driver)).toBe(false);
 }
 expect(traffic.agents[0].x).toBeLessThan(-9);
 expect(traffic.agents[1].x).toBeLessThan(-14);
});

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
it('clears a junction already occupied by a crossing queue while gas stays down',()=>{
 const routes=[-1.6,-7.2,-12.8].map(y=>({...lane,seed:(20+y)/lane.length,
   pts:lane.pts.map(([u,v]):[number,number]=>[5-v,u])}));
 const t=new Traffic(routes);
 const d=new Driver(()=>0,new WalkSpace(),t,[]);
 t.driver=d;
 for(const a of t.agents)a.v=0;
 for(let i=0;i<120;i++){
   d.advance(.05,gas);t.advance(.05);
   for(const a of t.agents){
     expect(overlap(a,d)).toBe(false);
     expect(t.agents.some(b=>a!==b&&overlap(a,b))).toBe(false);
   }
 }
 expect(t.agents[0].y).toBeGreaterThan(4);
 expect(d.x).toBeGreaterThan(12);
});

it('can steer away from the back corner of a stopped car without reversing first',()=>{
 const t=new Traffic([{...lane,seed:25.2/lane.length}]);
 const d=new Driver(()=>0,new WalkSpace(),t,[]);
 const car=t.agents[0];
 car.v=0;car.y=-1.52;
 for(let i=0;i<42;i++){
   d.advance(.05,{...gas,left:true});
   expect(overlap(car,d)).toBe(false);
 }
 expect(d.y).toBeGreaterThan(2);
});
