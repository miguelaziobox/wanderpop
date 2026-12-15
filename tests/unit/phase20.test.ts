import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {Cards} from '@/world/CardModel';
import {arcadeStairs,arcadeProfile,gradeArcade} from '@/world/Frontage';
import {paperFootprint,type Point} from '@/world/PaperFootprint';
import {gardenDetails} from '@/world/GardenDetails';
import {birch} from '@/world/Plywood';
import {ChunkDataSchema,ChunkIndexSchema} from '@/schemas/citySchema';

describe('north arcade, plywood parts and eastern streets',()=>{
  it('keeps the first tread above the actual forecourt across all five arches',()=>{
    const grid=JSON.parse(readFileSync('public/city-data/alcobaca/urban_grid.json','utf8'));
    const original=grid.elevationsM.slice();
    gradeArcade(grid);
    expect(original.filter((z:number,i:number)=>z!==grid.elevationsM[i])).toHaveLength(12);
    const sample=(u:number,v:number)=>{
      const col=(1680-113.51-.0847*u+.9964*v)/8,row=(1760+57.41-.9964*u-.0847*v)/8;
      const i=Math.floor(row)*grid.cols+Math.floor(col),x=col%1,y=row%1;
      const z=grid.elevationsM;
      return (1-x)*(1-y)*z[i]+x*(1-y)*z[i+1]+(1-x)*y*z[i+grid.cols]+x*y*z[i+grid.cols+1];
    };
    const p=arcadeProfile(21.49,sample);
    for(let i=0;i<42;i++){
      const h=p.first-sample(i*.52,p.toe);
      expect(h).toBeGreaterThan(.18);
      expect(h).toBeLessThan(.45);
    }
  });
  it('buries the foot and returns of every north stair on a sloping square',()=>{
    const ground=(x:number,y:number)=>-3+.085*x+.13*(y+9);
    const profile=arcadeProfile(21.49,ground);
    let bases=0;
    arcadeStairs(new Cards((ps,c)=>{
      if(c!=='#ead2ad'||ps[0][2]!==ps[2][2]||ps[0][0]>ps[1][0])return;
      if(ps[0][1]>ps[2][1]){
        for(const [x,y,z] of ps)expect(z).toBeLessThan(ground(x,y));
        bases++;
      }
    }),21.49,ground);
    expect(bases).toBe(profile.count+1);
    expect(profile.first).toBeCloseTo(ground(0,profile.toe)+.31);
    expect(profile.first+profile.count*profile.rise).toBeGreaterThan(ground(21.49,0));
  });
  it('keeps the light wood returns attached to their own moving component',()=>{
    const parts=new Map<string,Set<string>>();
    paperFootprint([[[0,0],[12,0],[12,8],[0,8]]],0,9,'wall','tile',(_,c,t)=>{
      if(!t||t.some(v=>!Number.isFinite(v)))throw Error('Missing travel');
      const key=t.join('/');
      if(!parts.has(key))parts.set(key,new Set());
      parts.get(key)!.add(c);
    },1,false,undefined,0,0,false,()=>0,{form:'gable',style:1,trim:'#456',slope:.36},
    {front:0,floors:3,bays:[3,3],balconies:[0,1]});
    expect(parts.size).toBeGreaterThan(15);
    expect([...parts.values()].filter(s=>s.has(birch)).length).toBeGreaterThan(12);
    expect(parts.get('0/0/6.6/0.32')).toContain('tile');
    expect([...parts.values()].some(s=>s.has('#e4b780')&&s.has(birch))).toBe(true);
  });
  it('builds the planted roundabout, tall column, pool jet and play structures',()=>{
    const pts:Point[]=[];
    gardenDetails(new Cards(p=>pts.push(...p)),()=>0);
    for(const [x,y,h] of [[181,43,6],[197,368,14],[474,183,4],[124,433,3],[628,-286,3]]){
      expect(pts.some(([u,v,z])=>Math.hypot(u-x,v-y)<6&&z>=h)).toBe(true);
    }
    expect(pts.every(p=>p.every(Number.isFinite))).toBe(true);
  });
  it('loads the supplementary street links and the corresponding urban chunks',()=>{
    const read=(name:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+name+'.json','utf8'));
    const index=ChunkIndexSchema.parse(read('chunk_index'));
    const overview=read('overview');
    expect(index.chunks.reduce((sum,c)=>sum+c.buildingCount,0)).toBe(read('manifest').stats.buildingCount);
    let added=0;
    for(const c of index.chunks.filter(c=>/^c_1[234]_/.test(c.chunkId))){
      const data=ChunkDataSchema.parse(read('chunks/'+c.chunkId));
      expect(data.buildings).toHaveLength(c.buildingCount);
      expect(overview[c.chunkId]).toHaveLength(c.buildingCount);
      added+=data.buildings.filter(b=>b.heightMethod==='outer_residential_estimate').length;
    }
    expect(added).toBeGreaterThan(45);
    const edges=read('extra_roads').edges.map((e:{osmId:string})=>e.osmId);
    for(const id of [151545262,280914547,283882798,981868024,981868025])expect(edges).toContain('way/'+id);
  });
});
