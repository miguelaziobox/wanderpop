import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {designFor,type Profile} from '../../src/world/Architecture';
import {paperFootprint,type Rings} from '../../src/world/PaperFootprint';
import {squareDetails} from '../../src/world/HouseChunkBuilder';
import {MeshBasicMaterial} from 'three';

describe('paper architecture',()=>{
  it('uses the supplied roof orientation even on the short side',()=>{
    const roof=designFor('workshop',96,10,{form:'shed',axis:Math.PI,slope:.2});
    const heights:number[]=[];
    paperFootprint([[[0,0],[12,0],[12,8],[0,8]]],0,10,'wall','roof',(p,c)=>{
      if(c==='roof')for(const [x,,z] of p)if(x===0)heights.push(z);
    },-1,false,undefined,0,0,false,undefined,roof);
    expect(heights.length).toBeGreaterThan(0);
    expect(Math.max(...heights)).toBeCloseTo(12.4);
  });
  it.each(['gable','cross','shed'] as const)('keeps roof area and holes for %s',form=>{
    const rings:Rings=[[[0,0],[15,0],[15,8],[0,8]],[[3,2],[3,6],[9,6],[9,2]]];
    let area=0;
    paperFootprint(rings,0,9,'wall','roof',(p,c)=>{
      if(c!=='roof'||p.some(([x,y])=>x<0||x>15||y<0||y>8))return;
      for(let j=2;j<p.length;j++){
        const [a,b,d]=[p[0],p[j-1],p[j]];
        area+=Math.abs((b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1]))/2;
      }
    },-1,false,undefined,0,0,false,undefined,designFor('test',96,9,{form}));
    // Eaves on the internal courtyard project 18 cm on each of its four sides.
    expect(area).toBeCloseTo(96+20*.18);
  });
  it('preserves the roof evidence and distinguishes attached apartments',()=>{
    const profiles:Record<string,Profile>=JSON.parse(readFileSync('public/city-data/alcobaca/profiles.json','utf8'));
    const styles=new Set<number>();
    for(let i=240;i<=249;i++){
      const id='osm_way_603306'+i;
      const d=designFor(id,150,12,profiles[id]);
      styles.add(d.style);
      if(profiles[id].form)expect(d.form).toBe(profiles[id].form);
    }
    expect(styles.size).toBeGreaterThan(1);
    expect(Object.values(profiles).filter(p=>p.form==='shed').every(p=>Number.isFinite(p.axis))).toBe(true);
  });
  it('batches street furniture with matching animation attributes',()=>{
    const mesh=squareDetails(new MeshBasicMaterial(),()=>2.8);
    const a=mesh.geometry.attributes;
    for(const k of ['normal','color','uv','cls','hy','pop']){
      expect(a[k].count).toBe(a.position.count);
      expect(a[k].array.every(Number.isFinite)).toBe(true);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
});
