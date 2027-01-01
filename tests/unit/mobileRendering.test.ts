import {expect,it,vi} from 'vitest';
import {StreetLife} from '@/world/StreetLife';
import {BufferGeometry,Float32BufferAttribute,Frustum,Matrix4} from 'three';
import {cullDrawRuns,fullIndices} from '@/world/DrawRuns';
import {Airspace} from '@/world/BalloonFlight';
import {CityOverview} from '@/world/PaperFootprint';

const view=(x:number)=>new Frustum().setFromProjectionMatrix(
  new Matrix4().makeOrthographic(x-10,x+10,10,-10,-100,100));

it.each([true,false])('keeps visible triangles in order and restores folds (indexed %s)',indexed=>{
  const g=new BufferGeometry(),positions:number[]=[];
  // Four alternating runs, followed by a single triangle in the last run.
  for(let i=0;i<385;i++){
    const x=Math.floor(i/96)%2===0?0:200;
    positions.push(x,0,45,x+1,0,45,x,1,45);
  }
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  const all=Array.from({length:positions.length/3},(_,i)=>i);
  if(indexed)g.setIndex(all);
  const drawn=()=>Array.from(g.index!.array.slice(0,g.drawRange.count));
  cullDrawRuns(g,view(250),50);
  expect(drawn()).toEqual(all.filter(i=>Math.floor(i/288)%2===1));
  expect(Array.from(fullIndices(g)!)).toEqual(all);
  const air=new Airspace({},()=>0,{minX:-500,maxX:500,minY:-500,maxY:500});
  air.include(g,50,0);
  expect(air.floor(50,0)).toBe(52);
  const version=g.index!.version;
  cullDrawRuns(g,view(500),50);
  expect(drawn()).toEqual([]);
  cullDrawRuns(g,view(250),50);
  expect(g.index!.version).toBe(version);
  expect(drawn()).toHaveLength(576);
  cullDrawRuns(g,view(50),50);
  expect(drawn()).toEqual(all.filter(i=>Math.floor(i/288)%2===0));
  cullDrawRuns(g,undefined,50);
  expect(drawn()).toEqual(all);
  g.dispose();
});

it('shows only uncovered overview buildings as the camera and loaded tiles change',()=>{
  const city=new CityOverview({
    west:[[6,0,[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]],
    east:[[6,0,[[[100,0],[104,0],[104,4],[100,4],[100,0]]]]],
  },()=>0);
  city.update(new Map());
  const g=city.mesh.geometry,total=g.drawRange.count;
  expect(total).toBeGreaterThan(0);
  city.cull(view(0));
  expect(g.drawRange.count).toBe(total/2);
  city.update(new Map([['west',true]]));
  expect(g.drawRange.count).toBe(0);
  city.cull(view(100));
  expect(g.drawRange.count).toBe(total/2);
  city.update(new Map());
  city.cull(view(0));
  expect(g.drawRange.count).toBe(total/2);
  city.dispose();
});

it('reuses the road height until the car moves',()=>{
  const road=vi.fn((x:number,y:number)=>x*.01+y*.02);
  const life=new StreetLife({
    crossings:[],courts:[],art:[],bridges:[],surfaces:{},field:[],
    routes:[[[[0,0],[24,0],[24,20],[0,20],[0,0]],2.1,true]]
  },()=>0,undefined,road);
  const car=life.traffic.agents.find(a=>a.car)!;
  const {x,y}=car;
  life.update(10,10,0,75);
  expect(road).toHaveBeenCalledWith(x,y);
  road.mockClear();
  life.update(10,10,0,75);
  expect(road).not.toHaveBeenCalledWith(x,y);
  life.update(10,10,.05,75);
  expect([car.x,car.y]).not.toEqual([x,y]);
  expect(road).toHaveBeenCalledWith(car.x,car.y);
  life.dispose();
});
