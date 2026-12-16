import {it,expect} from 'vitest';
import {Driver} from '@/world/Driver';
import {Traffic,overlap} from '@/world/Traffic';
import {WalkSpace} from '@/world/WalkSpace';

function meet(queue=false){
  const pts:[number,number][]=[[50,0],[-50,0],[-50,-10],[50,-10],[50,0]];
  const traffic=new Traffic((queue?[6,11.3,16.6]:[6]).map(x=>({
    pts,lengths:[0,100,110,210,220],length:220,width:2,speed:5,count:1,seed:(50-x)/220
  })));
  const player=new Driver(()=>0,new WalkSpace(),traffic,[]);
  traffic.driver=player;
  for(const a of traffic.agents)a.v=0;
  const tick=(gas=false)=>{
    player.advance(.05,{gas,reverse:false,brake:false,left:false,right:false});
    traffic.advance(.05);
    for(const a of traffic.agents){
      expect(overlap(player,a)).toBe(false);
      expect(traffic.agents.some(b=>a!==b&&overlap(a,b))).toBe(false);
    }
  };
  return {player,traffic,car:traffic.agents[0],tick};
}

it('backs away from a head-on standoff and holds the gap until the player turns',()=>{
  const {player,car,tick}=meet();
  for(let i=0;i<100;i++)tick();
  expect(car.x).toBeGreaterThan(9);
  expect(car.dx).toBe(-1);
  expect(player.x).toBe(0);
  for(let i=0;i<40;i++)tick(true);
  expect(player.x).toBeGreaterThan(3);
  const x=car.x;
  player.y=4;
  for(let i=0;i<30;i++)tick();
  expect(car.x).toBeLessThan(x);
});
it('propagates reversing through a stopped queue',()=>{
  const {traffic,tick}=meet(true);
  for(let i=0;i<140;i++)tick();
  expect(traffic.agents.every((a,i)=>a.x>9+i*5.3)).toBe(true);
});
it('stays clear of a pedestrian behind the car, then reverses when clear',()=>{
  const {traffic,car,tick}=meet();
  traffic.traveler={x:9.1,y:0,dx:0,dy:1,v:0,car:false,id:-1};
  for(let i=0;i<60;i++){
    tick();
    expect(overlap(car,traffic.traveler)).toBe(false);
  }
  expect(car.x).toBeLessThan(6.5);
  traffic.traveler=undefined;
  for(let i=0;i<60;i++)tick();
  expect(car.x).toBeGreaterThan(9);
});

it('opens a way out while the child keeps pressing the accelerator',()=>{
  const {player,car,tick}=meet();
  car.d=32;car.x=18;car.v=5;
  player.v=6;
  let reversed=false;
  for(let i=0;i<120;i++){
    const before=car.x;
    tick(true);
    expect(Math.abs(car.x-before)).toBeLessThan(.26);
    if(car.v<0)reversed=true;
  }
  expect(reversed).toBe(true);
  expect(player.x).toBeGreaterThan(10);
  expect(player.y).toBe(0);
});

it('does not back away from a player passing in the neighbouring lane',()=>{
  const {player,car,tick}=meet();
  player.y=2.1;
  for(let i=0;i<60;i++)tick();
  expect(car.x).toBeLessThan(0);
});

it('takes a mapped return lane when the player keeps advancing',()=>{
  const pts:[number,number][]=[[50,0],[-50,0],[-50,-2.1],[50,-2.1],[50,0]];
  const traffic=new Traffic([{pts,lengths:[0,100,102.1,202.1,204.2],length:204.2,
    width:2.1,speed:5,count:1,seed:44/204.2}],()=>true);
  const player=new Driver(()=>0,new WalkSpace(),traffic,[]);
  traffic.driver=player;
  const car=traffic.agents[0];
  car.v=0;
  for(let i=0;i<180;i++){
    player.advance(.05,{gas:true,reverse:false,brake:false,left:false,right:false});
    traffic.advance(.05);
    expect(overlap(player,car)).toBe(false);
  }
  expect(car.dx).toBeCloseTo(1);
  expect(car.y).toBeCloseTo(-2.1);
  expect(player.x).toBeGreaterThan(12);
});
