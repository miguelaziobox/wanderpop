import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {LocalGeoProjection} from '@/geo/projections';
import type {WalkGraph} from '@/schemas/citySchema';
import {StreetClearance} from '@/world/StreetClearance';
import {buildDrapedRoadVertices} from '@/world/RoadDraper';
import {squareLamps,squareBenches} from '@/world/squareLamps';
import {Cards} from '@/world/CardModel';
import {rinoGate} from '@/world/Palacete';
import {gardenCafe} from '@/world/GardenCafe';
import type {Point} from '@/world/PaperFootprint';

const projection=new LocalGeoProjection({lon:-8.978628,lat:39.548594});
const streets=new StreetClearance();
const graph:WalkGraph=JSON.parse(readFileSync('public/city-data/alcobaca/pedestrian_graph.json','utf8'));
buildDrapedRoadVertices(graph,projection,()=>0,{minX:-265,minY:-170,maxX:230,maxY:445},{},streets);

describe('Alcobaça street furniture',()=>{
  it('cuts the palace drive back to the roundabout edge',()=>{
    const edges=graph.edges.filter(e=>['way/119965825','way/863622273'].includes(e.osmId??''));
    const b=buildDrapedRoadVertices({nodes:graph.nodes,edges},projection,()=>0);
    const joint=edges.find(e=>e.osmId==='way/863622273'&&edges.some(s=>s.osmId==='way/119965825'&&(s.from===e.to||s.to===e.to)))!;
    const n=graph.nodes.find(n=>n.id===joint.to)!;
    const center=projection.lonLatToLocal(n.lon,n.lat,0);
    expect(b.surfaceVerts.length).toBe(b.pavement.length*3);
    const drive=b.pavement.flatMap((kind,i)=>kind===0?[Math.hypot(
      b.surfaceVerts[i*3]-center.x,b.surfaceVerts[i*3+1]-center.y
    )]:[]);
    expect(Math.min(...drive)).toBeGreaterThan(2.55);
    expect(Math.min(...drive)).toBeLessThan(3.6);
  });
  it('keeps the lamp foot and the entire bench outside road casings',()=>{
    expect(streets.clear(-143,52,.4)).toBe(false);
    expect(streets.clear(-151,44,1.42)).toBe(false);
    expect(squareLamps.filter(([x,y])=>!streets.clear(x,y,.4))).toEqual([]);
    expect(squareBenches.filter(([x,y])=>!streets.clear(x,y,1.42))).toEqual([]);
  });
  it('checks across grid cell boundaries and beyond segment ends',()=>{
    const index=new StreetClearance();
    index.add(-27,-24,-25,-24,.9);
    expect(index.clear(-23.8,-23.9,.5)).toBe(false);
    expect(index.clear(-23.2,-23.9,.5)).toBe(true);
  });
  it('places the two finials on opposite sides of the actual drive and closes the old gap',()=>{
    const pts:Point[]=[];
    rinoGate(new Cards(p=>pts.push(...p)),()=>0);
    const tips=[...new Set(pts.filter(p=>p[2]>4.74).map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)))];
    expect(tips).toHaveLength(2);
    expect(streets.clear(154.33,61.09,0)).toBe(false);
    expect(pts.filter(p=>p[2]>4.74).every(([x,y])=>streets.clear(x,y,.52))).toBe(true);
    expect(pts.some(([x,y,z])=>Math.hypot(x-140.9,y-55.32)<.5&&z>1.6)).toBe(true);
  });
  it('keeps the café and terrace off the park walks',()=>{
    const pts:Point[]=[];
    gardenCafe(new Cards(p=>pts.push(...p)),(x,y)=>.012*x+.001*y);
    expect(pts.length).toBeGreaterThan(500);
    expect(pts.every(p=>p.every(Number.isFinite))).toBe(true);
    expect(pts.every(([x,y])=>streets.clear(x,y,0))).toBe(true);
  });
});
