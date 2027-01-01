import {it,expect} from 'vitest';
import {Match} from '@/components/match';
import {openSpace,placeByKey} from '@/world/Places';
import {Surprises} from '@/world/Surprises';
import {Driver,driveSegments,streetAt,streetLabel} from '@/world/Driver';
import {LocalGeoProjection} from '@/geo/projections';
import {Traffic} from '@/world/Traffic';
import {WalkSpace} from '@/world/WalkSpace';
import {readFileSync} from 'node:fs';
import {bridgeReturn,fitOverview,fitStreetLot,streetLot} from '@/world/StreetLots';
const read=(name:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+name+'.json','utf8'));
const proj=new LocalGeoProjection(read('manifest').mapOrigin);
const step=(m:Match,n:number,hit=false,x=0,y=0)=>{
  for(let i=0;i<n;i++)m.advance(1/60,{hit,x,y});
};
it('lets the visitor serve, rally, lose a point, finish and restart tennis',()=>{
  const m=new Match('tennis');
  step(m,30);expect(m.serve).toBe(true);
  step(m,1,true);step(m,26);expect(m.ball.z).toBeGreaterThan(.1);
  step(m,40);expect(m.ball.vy).toBeGreaterThan(0);
  step(m,90);expect(m.scores).toEqual([0,1]);
  step(m,90);expect(m.serve).toBe(true);
  for(let i=0;i<4;i++){step(m,1,true);step(m,240)}
  expect(m.finished).toBe(true);expect(m.scores).toEqual([0,5]);
  expect(new Match('tennis').scores).toEqual([0,0]);
});
it('rewards movement and aimed tennis returns',()=>{
  const m=new Match('tennis');
  let returned=false;
  for(let j=0;j<3000&&!m.finished;j++){
    const towards=m.ball.x-m.you.x;
    const aim=m.ball.vy>0&&m.ball.y>.58?(m.cpu.x>0?-1:1):Math.abs(towards)>.02?Math.sign(towards):0;
    step(m,1,true,aim);
    if(m.swings[0]>0&&m.clock>1&&m.swings[1]<0&&m.ball.vy<0)returned=true;
  }
  expect(returned).toBe(true);
  expect(m.scores[0]).toBeGreaterThan(0);
});
it('allows dribbling and shooting in football and counts goals between the posts',()=>{
  const m=new Match('football');step(m,30,false,1);
  expect(m.ball.x).toBeGreaterThan(.35);step(m,1,true);
  expect(m.ball.vy).toBeLessThan(0);
  Object.assign(m.ball,{x:.54,y:-.99,vy:-2});step(m,2);
  expect(m.scores).toEqual([0,0]);
  for(let j=0;j<3;j++){
    m.serve=false;
    Object.assign(m.ball,{x:.27,y:-.99,vy:-2,vx:0});m.keepers[0].x=-.18;
    step(m,85);
  }
  expect(m.finished).toBe(true);expect(m.scores).toEqual([3,0]);
});
it('scores from a dribble and a shot to the opposite post using only player controls',()=>{
  const m=new Match('football');
  step(m,30,false,1);step(m,1,true,-1);step(m,60);
  expect(m.scores).toEqual([1,0]);
});
it('uses a spherical mesh for both 3D previews and clears it on a new animation',()=>{
  const s=new Surprises();
  for(const key of ['tennis','football'] as const){
    s.play(key);s.tick(.05,()=>0,false);
    expect(s.ball.visible).toBe(true);
    expect(s.ball.geometry.type).toBe('SphereGeometry');
  }
  s.play('castle');s.tick(.1,()=>1,true);
  expect(s.ball.visible).toBe(false);expect(s.mesh.count).toBeGreaterThan(200);
  s.dispose();
});
it('locates the green park, removes false bridge buildings and joins the moved house into one lot',()=>{
  expect(openSpace(placeByKey('verde')!)).toBe('verde');
  expect(openSpace(placeByKey('court')!)).toBeUndefined();
  const o=read('overview'),count=()=>Object.values(o).flat().length;
  const before=count();fitOverview(o);
  // Two bridge decks removed, one split campus wing, one villa, four market
  // volumes and four additions beside D. Pedro I (the fifth replaces a stub).
  // Two Vieira parcels now have five distinct roof levels, plus four Combatentes lots.
  expect(count()).toBe(before-2+1+1+4+4+3+4);
  expect(bridgeReturn('lid_208')&&bridgeReturn('lid_112')).toBe(true);
  const rec=read('chunks/c_3_-4').buildings.find((b:{id:string})=>b.id==='lid_185');
  const lot=streetLot(fitStreetLot(rec,proj));
  expect(lot&&lot!==true&&lot.shapes.length).toBe(1);
  expect(o['c_3_-4'][12][2][0].every(([x]:number[])=>x<381)).toBe(true);
});
it('gives every drivable segment a map and dashboard label without inventing street names',()=>{
  const graph=read('pedestrian_graph'),extra=read('extra_roads');
  graph.nodes.push(...extra.nodes);graph.edges.push(...extra.edges);
  const roads=driveSegments(graph,proj);
  const mapped=driveSegments(graph,proj,true).filter(s=>!s.pedestrian);
  expect(mapped.map(s=>s.name||s.code)).toEqual(roads.map(s=>s.name||s.code));
  expect(roads.every(s=>s.name||s.code)).toBe(true);
  const unnamed=roads.find(s=>!s.name)!;
  const match=streetAt([unnamed],unnamed.x,unnamed.y);
  expect(match.roadName).toBe('');
  expect(streetLabel(match,false)).toMatch(/^Via WP-\d+$/);
  expect(streetLabel(match,true)).toBe('Road '+match.roadCode);
});

it('distinguishes Rua Luís de Camões from Vieira Natividade on the map and dashboard',()=>{
  const roads=driveSegments(read('pedestrian_graph'),proj);
  const driver=new Driver(()=>0,new WalkSpace(),new Traffic([]),roads);
  for(const [lon,lat,name] of [
    [-8.9783582,39.55411515,'Rua Luís de Camões'],
    [-8.9765115,39.55466435,'Rua Luís de Camões'],
    [-8.977547,39.551612,'Rua Professor Engenheiro Joaquim Vieira Natividade'],
  ] as const){
    const {x,y}=proj.lonLatToLocal(lon,lat);
    expect(streetLabel(streetAt(roads,x,y),false)).toBe(name);
    expect(driver.spawn(x,y,0)).toBe(true);
    expect(streetLabel(driver,false)).toBe(name);
  }
});

it('shows mapped road names and distinguishes unnamed approaches from nearby streets',()=>{
  const graph=read('pedestrian_graph'),extra=read('extra_roads');
  graph.nodes.push(...extra.nodes);graph.edges.push(...extra.edges);
  const streets=driveSegments(graph,proj);
  expect(streets.filter(s=>s.name).length).toBeGreaterThan(2300);
  const lane={x:0,y:0,dx:1,dy:0,length:100,lane:0,name:'Rua do Teste'};
  const d=new Driver(()=>0,new WalkSpace(),new Traffic([]),[lane,{...lane,y:10,name:'',code:'WP-123'}]);
  d.spawn(10,0,0);expect(d.roadName).toBe(lane.name);
  d.spawn(10,10,0);expect(d.roadName).toBe('');expect(streetLabel(d,false)).toBe('Via WP-123');
});
