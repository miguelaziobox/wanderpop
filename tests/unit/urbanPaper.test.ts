import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { CityOverview, paperFootprint, type Rings } from '../../src/world/PaperFootprint';

const read = (file:string) => JSON.parse(readFileSync('public/city-data/alcobaca/'+file,'utf8'));
describe('Alcobaça web assets',()=>{
  it('covers the entire urban area and preserves a finite elevation at every sample',()=>{
    const grid=read('urban_grid.json');
    const [west,south,east,north]=read('manifest.json').bounds;
    const [w,s,e,n]=grid.boundsWgs84;
    expect(w<west && s<south && e>east && n>north).toBe(true);
    expect(grid.elevationsM.length).toBe(grid.rows*grid.cols);
    expect(grid.elevationsM.every(Number.isFinite)).toBe(true);
    expect(Math.abs(grid.elevationsM[220*grid.cols+210])).toBeLessThan(1);
  });
  it('replaces distant triangles when the matching detailed chunks arrive',()=>{
    const data=read('overview.json');
    expect(Object.values(data).flat().length).toBe(read('manifest.json').stats.buildingCount);
    const city=new CityOverview(data,()=>0);
    city.update(new Map());
    const total=city.mesh.geometry.drawRange.count;
    expect(total).toBeGreaterThan(2190*12);
    city.update(new Map(Object.entries(data)));
    expect(city.mesh.geometry.drawRange.count).toBe(0);
    city.update(new Map());
    expect(city.mesh.geometry.drawRange.count).toBe(total);
    city.dispose();
  });
  it('preserves cut-out courtyards',()=>{
    const rings:Rings=[[[0,0],[10,0],[10,10],[0,10]],[[2,2],[2,8],[8,8],[8,2]]];
    let area=0;
    paperFootprint(rings,0,9,'wall','roof',([a,b,c],hex)=>{
      if(hex==='roof') area+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
    });
    expect(area).toBe(64);
  });
  it('includes primary roads without adding them to pedestrian routing',()=>{
    const visual=read('extra_roads.json'),walk=read('pedestrian_graph.json');
    const ids=new Set(visual.nodes.map((n:{id:string})=>n.id));
    expect(visual.edges.every((e:{from:string;to:string})=>ids.has(e.from)&&ids.has(e.to))).toBe(true);
    expect(visual.edges.some((e:{highway:string})=>e.highway==='primary')).toBe(true);
    expect(walk.edges.length).toBe(read('manifest.json').stats.walkEdgeCount);
  });
  it('matches the source GLBs byte for byte after decompression',()=>{
    for(const level of [0,1]){
      const file='public/models/houses/house_library_lod'+level+'.glb';
      expect(gunzipSync(readFileSync(file+'.gzip')).equals(readFileSync(file))).toBe(true);
    }
  });
});
