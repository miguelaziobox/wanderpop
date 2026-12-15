import {it,expect} from 'vitest';
import {Driver,type Controls} from '@/world/Driver';
import {Traffic,overlap} from '@/world/Traffic';
import {WalkSpace} from '@/world/WalkSpace';

const idle={gas:false,reverse:false,brake:false,left:false,right:false};
const run=(d:Driver,input:Partial<Controls>,n=20)=>{
  for(let i=0;i<n;i++)d.advance(.05,{...idle,...input});
};
function fixture(slope=0,width=20){
  const traffic=new Traffic([]),space=new WalkSpace();
  const driver=new Driver((x,y)=>Math.abs(y)<width?slope*x:undefined,space,traffic,[
    {x:-100,y:0,dx:1,dy:0,length:200,lane:0,name:'Rua'}]);
  expect(driver.spawn(0,0,0)).toBe(true);
  traffic.driver=driver;
  return {driver,space,traffic};
}
it('accelerates more slowly uphill and brakes before reverse',()=>{
  const up=fixture(.18).driver,down=fixture(-.18).driver;
  run(up,{gas:true});run(down,{gas:true});
  expect(up.v).toBeGreaterThan(1);
  expect(up.v).toBeLessThan(down.v);
  expect(up.z).toBeCloseTo(up.x*.18);
  run(up,{reverse:true},7);
  expect(up.v).toBe(0);
  run(up,{reverse:true},24);
  expect(up.v).toBeLessThan(0);
  run(up,{brake:true});
  expect(up.v).toBe(0);
});
for(const reverse of [false,true])it('slides along the shoulder '+(reverse?'backwards':'forwards'),()=>{
  const {driver:d}=fixture(0,3);
  const input={gas:!reverse,reverse,left:true};
  let touch:number|undefined;
  for(let i=0;i<90;i++){
    run(d,input,1);
    if(d.contact==='edge')touch??=d.x;
    expect(Math.abs(d.y)+1.23*Math.abs(d.dy)+.86*Math.abs(d.dx)).toBeLessThan(3);
  }
  expect(touch).toBeDefined();
  expect(Math.abs(d.x-touch!)).toBeGreaterThan(5);
  expect(Math.abs(d.v)).toBeGreaterThan(2);
  run(d,{brake:true},40);
  expect(d.v).toBe(0);
});
it('stops before thin obstacles at full speed and can back out',()=>{
  const {driver,space}=fixture();
  space.add(3,-2,3,2,.08);
  driver.v=13.8;
  driver.advance(.15,{...idle,gas:true});
  expect(driver.contact).toBe('wall');
  expect(driver.x).toBeLessThan(1);
  run(driver,{reverse:true});
  expect(driver.x).toBeLessThan(0);
});
it('protects the pedestrian and blocks unsafe spawns',()=>{
  const {driver,traffic}=fixture();
  traffic.traveler={x:7,y:0,dx:0,dy:1,car:false,v:1,id:-1};
  run(driver,{gas:true},60);
  expect(driver.contact).toBe('person');
  expect(overlap(driver,traffic.traveler)).toBe(false);
  expect(driver.spawn(7,0,0)).toBe(true);
  expect(overlap(driver,traffic.traveler)).toBe(false);
});
it('traffic approaching a stopped driver yields without clipping',()=>{
  const t=new Traffic([{pts:[[-15,0],[45,0]],lengths:[0,60],length:60,width:2,speed:8,seed:0,count:1}]);
  const car=fixture().driver;
  t.driver=car;
  for(let i=0;i<80;i++){
    t.advance(.05);
    expect(overlap(car,t.agents[0])).toBe(false);
  }
  expect(t.agents[0].v).toBeLessThan(.2);
  expect(t.agents[0].x).toBeLessThan(-4);
  t.driver=undefined;
  t.advance(.25);
  expect(t.agents[0].v).toBeGreaterThan(.4);
});

it('cannot drive through a slower traffic car and can recover by reversing',()=>{
  const t=new Traffic([{pts:[[12,0],[45,0]],lengths:[0,33],length:33,width:2,speed:2,seed:0,count:1}]);
  const car=new Driver(()=>0,new WalkSpace(),t,[]);
  car.v=13;
  run(car,{gas:true},24);
  expect(car.contact).toBe('traffic');
  expect(overlap(car,t.agents[0])).toBe(false);
  const x=car.x;
  run(car,{reverse:true});
  expect(car.x).toBeLessThan(x);
});

it('takes over the selected car in its own lane and restores traffic once',()=>{
  const t=new Traffic([{pts:[[-15,1],[45,1]],lengths:[0,60],length:60,width:2,speed:8,seed:.3,count:1}]);
  const {id,x,y}=t.agents[0];
  const choice={agent:id,x,y,heading:0,shape:1,color:'#234567'};
  t.take(id);
  expect(t.agents).toHaveLength(0);
  const d=new Driver(()=>0,new WalkSpace(),t,[{x:-15,y:0,dx:1,dy:0,length:60,lane:0,name:'Rua'}],choice);
  expect(d.spawn(x,y,0)).toBe(true);
  expect([d.x,d.y,d.choice]).toEqual([x,y,choice]);
  t.driver=d;t.advance(.1);
  expect(t.agents).toHaveLength(0);
  t.driver=undefined;
  t.traveler={x,y,dx:0,dy:1,car:false,v:1,id:-1};
  t.release();t.release();
  expect(t.agents.map(a=>a.id)).toEqual([id]);
  expect(overlap(t.agents[0],t.traveler)).toBe(false);
});

it('still yields to a pedestrian while sliding against the kerb',()=>{
  const {driver:d,traffic}=fixture(0,3);
  d.y=2.139;
  d.v=8;
  traffic.traveler={x:11,y:2,dx:0,dy:1,car:false,v:0,id:-1};
  let sliding=false;
  for(let i=0;i<60;i++){
    run(d,{gas:true,left:true},1);
    if(d.contact==='edge')sliding=true;
    expect(overlap(d,traffic.traveler)).toBe(false);
    if(d.contact==='person')break;
  }
  expect(sliding).toBe(true);
  expect(d.contact).toBe('person');
  expect(d.v).toBe(0);
});
