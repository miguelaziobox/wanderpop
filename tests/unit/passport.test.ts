import {describe,expect,it} from 'vitest';
import {keys,restore,visitStamp,streetGuide} from '@/components/passportData';
import {LocalGeoProjection} from '@/geo/projections';
import {WalkGraphSchema} from '@/schemas/citySchema';
import {readFileSync} from 'node:fs';

describe('Alcobaça passport',()=>{
  it('restores a full collection',()=>expect(restore(JSON.stringify({stamps:keys})).stamps).toEqual(keys));
  it('counts valid discoveries once',()=>expect(restore('{"stamps":["photo","photo","obsolete",null],"streets":["Rua A","Rua A"]}')).toEqual({stamps:['photo'],streets:['Rua A']}));
  it('migrates only matching stamps',()=>expect(restore(null,'["bells","leaves","castle"]').stamps).toEqual(['castle','bells']));
  it('recovers from missing or damaged storage',()=>{
    for(const raw of [null,'{','{}','false'])expect(restore(raw).stamps).toEqual([]);
  });
  it('requires city detail for visits',()=>{
    expect(visitStamp(-126,-41,15)).toBeUndefined();
    expect(visitStamp(-126,-41,20)).toBe('monastery');
    expect(visitStamp(-328,215,19)).toBe('castle');
    expect(visitStamp(150,430,18)).toBe('garden');
  });
  it('can guide visitors to ten distinct named streets',()=>{
    const graph=WalkGraphSchema.parse(JSON.parse(readFileSync('public/city-data/alcobaca/pedestrian_graph.json','utf8')));
    const guide=streetGuide(graph,new LocalGeoProjection({lon:-8.978628,lat:39.548594}));
    const visited:string[]=[];
    for(let i=0;i<10;i++){
      const point=guide.next(visited)!;
      const street=guide.at(point.x,point.y)!;
      expect(street).toBeTruthy();
      expect(visited).not.toContain(street);
      visited.push(street);
    }
  });
});
