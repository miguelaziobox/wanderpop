import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {Traffic} from '@/world/Traffic';
import {WalkSpace} from '@/world/WalkSpace';
import {LocalGeoProjection} from '@/geo/projections';
import {PedestrianRouteGraph} from '@/geo/routeGraph';
import {gradeWestFront,westStair} from '@/world/AbbeyEntrance';
import {abbeySteps,Cards} from '@/world/CardModel';
import {buildDrapedRoadVertices} from '@/world/RoadDraper';
import {pavingHeight} from '@/world/PavingHeight';
import {observedFronts} from '@/world/ObservedFronts';
import type {XY} from '@/world/PublicRealm';
const read=(n:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+n+'.json','utf8'));
const proj=new LocalGeoProjection({lon:-8.978628,lat:39.548594});
function circuit(p:XY[],speed:number,width:number,seed=0){
  const lengths=[0];
  for(let i=1;i<p.length;i++)lengths.push(lengths[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  return {length:lengths.at(-1)!,lengths,pts:p,width,speed,count:1,seed};
}
describe('street-level miniature',()=>{
  it('stops for a pedestrian crossing and resumes after they clear the lane',()=>{
    const sim=new Traffic([circuit([[-10,0],[23,0],[23,10],[-10,10],[-10,0]],6,2),
      circuit([[0,-1.1],[0,16],[15,16],[15,-1.1],[0,-1.1]],1,0)]);
    const [car,person]=sim.agents;
    let slow=6,gap=Infinity;
    for(let i=0;i<120;i++){
      sim.advance(.05);
      slow=Math.min(slow,car.v);
      if(Math.abs(person.y)<1.17)gap=Math.min(gap,Math.abs(car.x));
    }
    expect(gap).toBeGreaterThan(2.3);
    expect(slow).toBeLessThan(1);
    expect(car.x).toBeGreaterThan(0);
    expect(car.v).toBeGreaterThan(4);
  });
  it('slows a faster following vehicle and holds its position while paused',()=>{
    const pts:XY[]=[[0,0],[55,0],[55,10],[0,10],[0,0]];
    const sim=new Traffic([circuit(pts,7,2),circuit(pts,2,2,.07)]);
    const [car,leader]=sim.agents;
    for(let j=0;j<90;j++){
      sim.advance(.05);
      expect(leader.x-car.x).toBeGreaterThan(4.35);
    }
    expect(car.v).toBeLessThan(3);
    const prev=car.x;
    sim.advance(0);expect(car.x).toBe(prev);
  });
  it('honours courtyards, detours around furniture and checks the full swept path',()=>{
    const space=new WalkSpace();
    space.buildings({a:[[8,0,[[[1,1],[9,1],[9,9],[1,9]],[[4,4],[6,4],[6,6],[4,6]]]]]});
    space.add(0,0,1,1,.48);
    expect(space.clear(3,3,.32)).toBe(false);
    expect(space.clear(5,5,.32)).toBe(true);
    let point:XY=[-5,0];
    const path=space.detour(point,[13,6]);
    expect(path.length).toBeGreaterThan(1);
    for(const next of path){expect(space.freeLine(point,next,.36)).toBe(true);point=next}
    const loops=space.circuits([[-12,0],[18,0]]);
    expect(loops.length).toBeGreaterThan(0);
    for(const loop of loops)for(let k=1;k<loop.length;k++)expect(space.freeLine(loop[k-1],loop[k],.33)).toBe(true);
  });
  it('retains the guided walk through the indexed centre of Alcobaça',()=>{
    const space=new WalkSpace();
    space.buildings(read('overview'));
    for(const [x,y] of read('groves'))space.add(x,y,x,y,.38);
    const route=new PedestrianRouteGraph(read('pedestrian_graph')).getGuidedWaypoints();
    const out=space.guide(route,proj);
    expect(out.at(-1)?.nodeId).toBe(route.at(-1)?.nodeId);
    expect(out.at(-1)!.cumDistM).toBeGreaterThan(100);
  });
  it('embeds the west steps and uses the same eight levels for walking',()=>{
    const grid=read('urban_grid');
    gradeWestFront(grid);
    expect(grid.elevationsM[215*393+195]).toBeLessThan(.3);
    const profile=westStair((x,y)=>.01*y+.005*x);
    let low=Infinity;
    abbeySteps(new Cards(points=>{for(const [, ,z] of points)low=Math.min(low,z)}),profile);
    expect(low).toBeLessThan(-1.3);
    for(let k=0;k<8;k++){
      const v=profile.toe+profile.run*(k+.5);
      const h=profile.walk(-118.73735+.996311*v,-41.9655-.085818*v);
      expect(h+.17).toBeCloseTo(profile.first+k*profile.rise);
    }
  });
  it('uses the rendered road height and confines ink to wider roads',()=>{
    const nodes=[-20,20].map((x,i)=>({id:String(i),degree:1,...proj.localToLonLat(x,0)}));
    for(const highway of ['secondary','residential']){
      const {surfaceVerts,laneCoords}=buildDrapedRoadVertices({nodes,edges:[{from:'0',to:'1',highway,distanceM:40}]},proj,x=>x*.08);
      expect(laneCoords.length).toBe(surfaceVerts.length);
      expect(laneCoords.some(v=>v!==0)).toBe(highway==='secondary');
      const height=pavingHeight(new Float32Array(surfaceVerts));
      expect(height(5,.25)).toBeCloseTo(.57);
      expect(height(5,8)).toBe(-Infinity);
    }
  });
  it('associates each observed treatment with a surveyed façade',()=>{
    const plans=read('frontages');
    for(const id of Object.keys(observedFronts))expect(plans[id].front).toBeGreaterThanOrEqual(0);
    expect(new Set(Object.values(observedFronts).map(p=>p.sash)).size).toBeGreaterThan(4);
  });
});
