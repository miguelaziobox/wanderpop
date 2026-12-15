import {it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {Walk} from '@/components/Walk';
import {useWanderPopStore} from '@/camera/JourneyStateMachine';
import {LocalGeoProjection} from '@/geo/projections';
import {CityWorldLayer} from '@/world/CityWorld';
import {FootTour,paces,views,type WalkKeys} from '@/world/FootTour';
import {WalkSpace} from '@/world/WalkSpace';
import {CameraGuard} from '@/world/CameraGuard';
import {Traffic} from '@/world/Traffic';
import {RouteFollower} from '@/character/RouteFollower';
import {PedestrianRouteGraph} from '@/geo/routeGraph';

const bounds={minX:-30,maxX:30,minY:-30,maxY:30};
const idle={forward:false,back:false,left:false,right:false};
const ground=(x:number,y:number)=>.13*y+.03*x;
function fixture(space=new WalkSpace(),traffic=new Traffic([]),guard=new CameraGuard({},ground)){
  const tour=new FootTour(bounds,space,traffic,ground,guard);
  expect(tour.spawn(0,0,0)).toBe(true);
  return tour;
}
function advance(t:FootTour,seconds:number,keys:Partial<WalkKeys>={forward:true},fps=40){
  for(let i=0;i<seconds*fps;i++)t.advance(1/fps,{...idle,...keys});
}
it('crosses uncharted open ground at each pace, independently of frame rate',()=>{
  for(const fps of [10,60])for(const [i,speed] of paces.entries()){
    const t=fixture();
    t.pace=i;advance(t,3,undefined,fps);
    expect(t.y).toBeCloseTo(speed*3);
    expect(t.z).toBeCloseTo(ground(t.x,t.y));
    advance(t,1,{back:true},fps);
    expect(t.y).toBeCloseTo(speed*2.35);
    expect(t.distance).toBeCloseTo(speed*3.65);
    advance(t,.5,{right:true},fps);
    expect(t.bearing).toBeCloseTo(52);
    advance(t,1,{forward:true,left:true},fps);
    expect(t.bearing).toBeCloseTo(308);
  }
});
it('combines touch look with walking and resets eye tilt after a view change',()=>{
  const t=fixture();
  t.view='eyes';
  t.look(60,12);t.look(30,8);
  expect(t.advance(.1,{...idle,forward:true})).toBe(true);
  expect(t.x).toBeCloseTo(.15);
  expect(t.camera(.1,true).pitch).toBeGreaterThan(105);
  t.view='front';t.advance(.1,idle);
  t.view='eyes';
  expect(t.camera(.1,true).pitch).toBeLessThan(90);
});
it('keeps the explorer in frame from elevated rear and front, then looks ahead at eye level',()=>{
  const t=fixture();
  t.bearing=90;
  for(const portrait of [true,false]){
    for(const v of views){
      t.view=v;
      const c=t.camera(.05,portrait);
      if(v==='eyes'){
        expect(c.height).toBeCloseTo(1.61);
        expect(c.x).toBe(t.x);expect(c.y).toBe(t.y);
        expect(c.dx).toBeCloseTo(1);
      }else{
        expect(Math.sign(c.x)).toBe(v==='front'?1:-1);
        expect(c.dx).toBeCloseTo(v==='front'?-1:1);
        const angle=(z:number)=>90+Math.atan2(z-c.height,Math.abs(c.x))*180/Math.PI;
        expect(angle(0)).toBeGreaterThan(c.pitch-c.fov/2);
        expect(angle(2)).toBeLessThan(c.pitch+c.fov/2);
        if(v==='behind')expect(c.height).toBeGreaterThan(4);
      }
    }
  }
});
it('does not cut through a building behind the traveler or clip through thin walls at speed',()=>{
  const space=new WalkSpace();
  const data:Parameters<WalkSpace['buildings']>[0]={a:[[12,0,[[[-4,-3],[4,-3],[4,-1],[-4,-1]]]]]};
  space.buildings(data);space.add(-9,2,9,2,.02);
  const t=fixture(space,undefined,new CameraGuard(data,ground));
  const camera=t.camera(.05,false);
  expect(camera.y).toBeGreaterThan(-1);
  expect(camera.height).toBeGreaterThan(6);
  t.pace=2;advance(t,2,undefined,8);
  expect(t.y).toBeLessThan(1.58);expect(t.blocked).toBe(true);
  advance(t,1,{back:true});
  expect(t.y).toBeGreaterThan(-.36);
  expect(t.spawn(0,-2,90)).toBe(true);
  expect(space.clear(t.x,t.y,.41)).toBe(true);
});
it('respects the terrain boundary and lets the walker turn back',()=>{
  const t=fixture();t.pace=2;
  advance(t,11);
  expect(t.y).toBeLessThanOrEqual(30);expect(t.y).toBeGreaterThan(29.8);
  advance(t,1,{back:true});
  expect(t.y).toBeLessThan(28);
});
it('stays clear of people and stopped cars even with ambient motion off',()=>{
  for(const width of [0,5]){
    const traffic=new Traffic([{pts:[[-5,3],[5,3],[-5,3]],length:20,lengths:[0,10,20],seed:.25,speed:0,width,count:1}]);
    const t=fixture(undefined,traffic);
    for(let i=0;i<50;i++){
      t.advance(.05,{...idle,forward:true});
      if(width)expect(t.y).toBeLessThanOrEqual(1.64);
      else expect(Math.hypot(t.x,t.y-3)).toBeGreaterThan(.74);
    }
  }
});
it('keeps position and facing on exit, supports tap-to-walk and restores the original guided route',()=>{
  const graph=new PedestrianRouteGraph(JSON.parse(readFileSync('public/city-data/alcobaca/pedestrian_graph.json','utf8')));
  const route=new RouteFollower(graph);
  const start=route.getPose(),target=route.getWaypoints().at(2)!;
  const lon=start.lon+.000014;
  route.standAt(lon,start.lat,137);
  expect(route.step(.1,false)).toMatchObject({lon,bearingDeg:137,atEnd:true});
  expect(route.walkToLonLat(target.lon,target.lat)).toBe(true);
  expect(route.getPose().lon).toBeCloseTo(lon,8);
  route.setGuidedRoute();
  expect(route.getPose()).toEqual(start);
});
it('exposes the three cameras, three paces and touch controls in both languages',()=>{
  for(const en of [true,false]){
    const html=renderToStaticMarkup(createElement(Walk,{tour:fixture(),world:{} as CityWorldLayer,en,exit:()=>{}}));
    expect(html.match(/data-control=/g)).toHaveLength(4);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    for(const v of views)expect(html).toContain('walk-'+v);
    for(const i of [0,1,2])expect(html).toContain('pace-'+i);
    expect(html).toContain(en?'Eyes':'Olhos');
    expect(html).toContain(en?'Fast':'Rápido');
  }
});

it('centres map discovery on the walker, avoids idle jumps and hands the final location back to the map',()=>{
  const graph=new PedestrianRouteGraph(JSON.parse(readFileSync('public/city-data/alcobaca/pedestrian_graph.json','utf8')));
  const routeFollower=new RouteFollower(graph);
  const start=routeFollower.getPose();
  const projection=new LocalGeoProjection({lon:start.lon,lat:start.lat});
  let center={lng:start.lon,lat:start.lat},zoom=18,pitch=50,bearing=9,jumps=0;
  const map={
    getCenter:()=>center,getZoom:()=>zoom,getPitch:()=>pitch,getBearing:()=>bearing,triggerRepaint:()=>{},
    jumpTo:(v:{center:[number,number];zoom:number;pitch:number;bearing:number})=>{
      center={lng:v.center[0],lat:v.center[1]};zoom=v.zoom;pitch=v.pitch+1e-10;bearing=v.bearing;jumps++;
    }
  };
  const world:CityWorldLayer=Object.assign(Object.create(CityWorldLayer.prototype),{
    map,projection,routeFollower,realm:{walkingGround:ground},life:{traffic:new Traffic([])},
    terrain:{getInnerBounds:()=>bounds},space:new WalkSpace(),guard:new CameraGuard({},ground),
    traveler:{clearFootprints:()=>{}}
  });
  const state=useWanderPopStore.getState();
  try{
    const t=world.startTour()!;
    expect(t).toBeDefined();
    expect(world.startTour()).toBeUndefined();
    expect(world.startDrive()).toBeUndefined();
    world.tourFrame(.1,idle);
    world.tourFrame(.1,idle);
    expect(jumps).toBe(1);
    world.tourFrame(.1,{...idle,forward:true});
    const p=projection.lonLatToLocal(center.lng,center.lat);
    expect(Math.hypot(p.x,p.y)).toBeCloseTo(.15);
    t.view='front';world.tourFrame(.1,idle);
    expect(bearing).toBeCloseTo(t.bearing+180);
    t.view='eyes';world.tourFrame(.1,idle);
    expect(bearing).toBeCloseTo(t.bearing);
    world.endTour();
    expect(zoom).toBe(19);
    expect(routeFollower.getPose()).toMatchObject({lon:center.lng,lat:center.lat,bearingDeg:bearing});
    expect(useWanderPopStore.getState().travelerCoord).toEqual({lon:center.lng,lat:center.lat,bearingDeg:bearing});
    const resume=world.startTour()!;
    expect(resume.x).toBeCloseTo(p.x);expect(resume.y).toBeCloseTo(p.y);
  }finally{useWanderPopStore.setState(state,true)}
});
