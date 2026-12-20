import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {InstancedMesh,Raycaster,Vector3} from 'three';
import {buildRoom} from '@/abbey/architecture';
import {altarZ,churchSpan,discoveryId,discoveryCount} from '@/abbey/layout';
import {Paper} from '@/abbey/paper';
import {bakeContacts} from '@/abbey/cardStock';
import {archStrip} from '@/abbey/mouldings';
import {rooms,roomDepth,entryPath,readProgress,saveProgress,free,route,floor,portals,nextDoor,stopAt,approach,entrance} from '@/abbey/layout';
import stories from '@/abbey/stories.json';
import clues from '@/abbey/details.json';

afterEach(()=>vi.unstubAllGlobals());

function paperCanvas(){
  const ctx={fillRect(){},beginPath(){},ellipse(){},moveTo(){},lineTo(){},stroke(){},fill(){}};
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>ctx})});
}

it('sweeps the nave moulding symmetrically with continuous faces and coloured layers',()=>{
  const arch=archStrip(4.5,7.6,.64,false,false);
  const {position,normal,color}=arch.attributes;
  expect(normal.array.every(Number.isFinite)).toBe(true);
  expect(position.count).toBe(color.count);
  expect(arch.attributes.uv.count).toBe(position.count);
  expect(arch.attributes.uv.array.every(Number.isFinite)).toBe(true);
  expect(new Set(color.array).size).toBeGreaterThan(3);
  arch.computeBoundingBox();
  const {min,max}=arch.boundingBox!;
  expect(max.x).toBeCloseTo(-min.x,4);
  expect(max.y).toBeGreaterThan(7.6);
  expect(min.y).toBeCloseTo(0,4);
  expect(Math.max(...arch.index!.array)).toBeLessThan(position.count);
  arch.dispose();
});

it('bakes a soft contact shadow only around a room obstacle',()=>{
  const map=bakeContacts(0,[{x:0,z:roomDepth(0).centre,w:1,d:1}]);
  const at=(i:number)=>Number(map.image.data[128*256+128+i]);
  expect(at(0)).toBeGreaterThan(at(8));
  expect(at(8)).toBeGreaterThan(at(40));
  expect(at(40)).toBe(0);
  map.dispose();
});

it('provides a solid landing across the full walking width at the last dormitory step',()=>{
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})});
  const paper=new Paper(),room=buildRoom(paper,6);
  room.root.updateMatrixWorld(true);
  for(const x of [-1.45,0,1.45])for(const z of [21.97,22.01,22.4,22.82,22.84,23]){
    const ray=new Raycaster(new Vector3(x,5,z),new Vector3(0,-1,0));
    const hit=ray.intersectObject(room.root,true)[0];
    // At x=0 the tile joint exposes the mortar 2 cm below the upper floor.
    const surface=z<22&&x===0?2.98:floor(6,z);
    expect(hit?.point.y,JSON.stringify({x,z})).toBeCloseTo(surface,2);
  }
  room.dispose();paper.dispose();
});

it('extends only the entrance end of the nave and leaves both side aisles open',()=>{
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})});
  const paper=new Paper(),room=buildRoom(paper,0);
  expect(portals(0).map(p=>p.z)).toEqual([-30,44,-26,48]);
  expect(room.details[0].target.z).toBeCloseTo(47.6);
  expect(room.details[2].target.z+churchSpan).toBeCloseTo(altarZ);
  for(const s of [-1,1]){
    for(let z=-29;z<=47;z+=.5)expect(free({x:s*7.85,z},0,room.blocks)).toBe(true);
    for(let z=-12;z<=16;z+=2)expect(free({x:s*2.48,z},0,room.blocks)).toBe(false);
    for(let z=17;z<=47;z++)expect(free({x:s*2.48,z},0,room.blocks)).toBe(true);
  }
  room.dispose();paper.dispose();
});

it('joins the three aisles to the transept without a wall, duplicate altar or change of floor',()=>{
  paperCanvas();
  const paper=new Paper(),nave=buildRoom(paper,0),cross=buildRoom(paper,1);
  expect(roomDepth(0).back+churchSpan-roomDepth(1).front).toBe(106);
  expect(rooms[0][3]*2).toBe(22);
  expect(rooms[1][3]*2).toBe(52);
  nave.root.position.z=churchSpan;
  nave.root.updateMatrixWorld(true);cross.root.updateMatrixWorld(true);
  const shells=[nave.root.children[0],cross.root.children[0]];
  for(const x of [-7,0,7]){
    const ray=new Raycaster(new Vector3(x,1.56,20),new Vector3(0,0,-1),0,17);
    expect(ray.intersectObjects(shells,true)).toHaveLength(0);
    for(const z of [13.95,14,14.05]){
      const down=new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0));
      expect(Math.abs(down.intersectObjects(shells,true)[0].point.y)).toBeLessThan(.035);
    }
  }
  const [ines,pedro,,bernard]=cross.details;
  for(const x of [-20,-7,0,7,20])for(const dx of [-.35,0,.35]){
    const up=new Raycaster(new Vector3(x,1.6,6),new Vector3(dx,1,-.8).normalize());
    expect(up.intersectObjects(shells,true).length).toBeGreaterThan(0);
  }
  expect(ines.target.x).toBe(-pedro.target.x);
  expect(ines.target.z).toBe(pedro.target.z);
  expect(bernard.target.x).toBeGreaterThan(0);
  for(const x of [-11,0,11])expect(free({x,z:7},1,cross.blocks)).toBe(true);
  for(let i=0;i<=36;i++){
    const a=i*Math.PI/36;
    expect(free({x:6.42*Math.cos(a),z:-3-6.42*Math.sin(a)},1,cross.blocks)).toBe(true);
  }
  for(const x of [-6.42,6.42])for(let z=-3;z<=7;z+=.25)expect(free({x,z},1,cross.blocks)).toBe(true);
  expect(free({x:15,z:-5},1,cross.blocks)).toBe(false);
  nave.dispose();cross.dispose();paper.dispose();
});

it('matches the walkable arch over the Cardinal cloister channel to the bridge stones',()=>{
  paperCanvas();
  const paper=new Paper(),room=buildRoom(paper,9);
  room.root.updateMatrixWorld(true);
  for(let i=-8;i<=8;i++){
    const x=-2+i*.25;
    expect(free({x,z:0},9,room.blocks)).toBe(true);
    const ray=new Raycaster(new Vector3(x,1,0),new Vector3(0,-1,0));
    // Exclude the historical cast, which shares the scene during playback.
    const surface=ray.intersectObject(room.root.children[0],true)[0].point.y;
    expect(Math.abs(surface-floor(9,0,x))).toBeLessThan(.015);
  }
  expect(free({x:-2,z:3},9,room.blocks)).toBe(false);
  room.dispose();paper.dispose();
});

it('frames all ten map arrivals and walks inward from each connecting doorway',()=>{
  for(const id of rooms.keys()){
    const jump=entryPath(id,-2);
    expect(jump.end).toEqual(entrance(id));
    expect(jump.start.z).toBeGreaterThan(jump.end.z);
    for(const door of portals(id)){
      const path=entryPath(id,door.to);
      expect(path.door).toEqual(door);
      expect(path.end).toEqual(approach(door,4));
      expect(Math.sin(path.yaw)).toBeCloseTo(-door.dx);
      expect(Math.cos(path.yaw)).toBeCloseTo(door.dz);
    }
  }
});

it('connects each entrance, guided stop and exit without crossing furniture or a stair edge',()=>{
  paperCanvas();
  const paper=new Paper();
  for(const id of rooms.keys()){
    const scene=buildRoom(paper,id);
    const stop=stopAt(id);
    const start=entrance(id);
    const ends=portals(id).flatMap(q=>{
      const {end}=entryPath(id,q.to);
      for(let n=2;n<=16;n++){
        expect(free(approach(q,n/4),id,scene.blocks),JSON.stringify({id,from:q.to,step:n})).toBe(true);
      }
      return [approach(q),end];
    });
    expect(scene.details).toHaveLength(id===1?4:3);
    expect(scene.doors.map(d=>d.link)).toEqual(portals(id));
    expect(scene.cast.length).toBeGreaterThan(1);
    for(const from of [start,...ends]){
      const to=stop;
      expect(free(from,id,scene.blocks),JSON.stringify({id,from})).toBe(true);
      const path=route(from,id,scene.blocks,to);
      expect(path.at(-1),JSON.stringify({id,from})).toEqual(to);
      expect(path.every(p=>free(p,id,scene.blocks))).toBe(true);
      expect(path.every((p,i)=>!i||Math.abs(floor(id,p.z,p.x)-floor(id,path[i-1].z,path[i-1].x))<=.3)).toBe(true);
    }
    for(const obstacle of scene.blocks)expect(free(obstacle,id,scene.blocks)).toBe(false);
    const disposed=vi.fn();
    scene.contacts.addEventListener('dispose',disposed);
    scene.dispose();
    expect(disposed).toHaveBeenCalledOnce();
  }
  paper.dispose();
});

it('unfolds all ten rooms, restoring the exact interactive poses and instanced furniture on repeat visits',()=>{
  paperCanvas();
  const paper=new Paper();
  for(const id of rooms.keys()){
    const room=buildRoom(paper,id);
    const {reveal,details}=room;
    const batches:InstancedMesh[]=[];
    room.root.traverse(o=>{if(o instanceof InstancedMesh)batches.push(o)});
    const saved=batches.map(b=>b.instanceMatrix.array.slice());
    const changed=()=>batches.some((b,i)=>b.instanceMatrix.array.some((v,j)=>v!==saved[i][j]));
    const folded=()=>details.some(d=>!d.node.visible);
    reveal.start(entrance(id),false);
    // Nave hotspots point at the architecture. Its pews unfold as instances.
    expect(folded()).toBe(id!==0);
    expect(changed()).toBe(true);
    reveal.advance(1.25);
    expect(reveal.active).toBe(true);
    reveal.advance(1.4);
    expect(reveal.active).toBe(false);
    expect(folded()).toBe(false);
    expect(changed()).toBe(false);
    const versions=batches.map(b=>b.instanceMatrix.version);
    reveal.advance(.02);
    expect(batches.map(b=>b.instanceMatrix.version)).toEqual(versions);
    reveal.start(approach(portals(id)[0]),false);
    expect(changed()).toBe(true);
    reveal.advance(.78);
    reveal.start(entrance(id),true);
    expect(reveal.active).toBe(false);
    expect(changed()).toBe(false);
    expect(details.every(d=>d.node.visible&&d.node.matrixAutoUpdate)).toBe(true);
    room.dispose();
  }
  paper.dispose();
});

it('starts the nearest pew first from either end of the nave and lets inspection end the reveal immediately',()=>{
  paperCanvas();
  const paper=new Paper(),room=buildRoom(paper,0);
  const pews=room.root.children[0].children.flatMap(o=>o instanceof InstancedMesh&&o.geometry.name==='pew'
    ?Array.from({length:o.count},(_,i)=>o.instanceMatrix.array.subarray(i*16,i*16+16)):[]);
  pews.sort((a,b)=>b[14]-a[14]);
  const ends=()=>[pews[0][5],pews.at(-1)![5]];
  const rest=ends();
  for(const [from,near] of [[-2,0],[1,1]]){
    room.reveal.start(entryPath(0,from).start,false);
    room.reveal.advance(1.32);
    const heights=ends();
    expect(heights[near]).toBeGreaterThan(heights[1-near]);
    room.reveal.finish();
    expect(ends()).toEqual(rest);
  }
  room.dispose();paper.dispose();
});

it('ships six bilingual scenes per room with matching MP3 narration',()=>{
  expect(stories).toHaveLength(10);
  stories.forEach((s,id)=>{
    expect(s.name).toEqual(rooms[id].slice(0,2));
    expect(s.lines).toHaveLength(6);
    expect(s.items).toHaveLength(id===1?4:3);
    expect(clues[id]).toHaveLength(s.items.length);
    expect(clues[id].every(pair=>pair.length===2&&pair.every(Boolean))).toBe(true);
    s.lines.forEach((line,i)=>['pt','en'].forEach((lang,j)=>{
      expect(line[j].length).toBeGreaterThan(40);
      const data=readFileSync('public/stories/abbey/'+id+'-'+lang+'-'+i+'.mp3');
      expect(data.length).toBeGreaterThan(8000);
      expect(data.length).toBeLessThan(12*8000);
      expect(data[0]).toBe(255);
    }));
  });
});

it('keeps indoor progress separate, validates saved rooms and tolerates unavailable storage',()=>{
  const storage=new Map([['wanderpop:alcobaca:passport:v2','city']]);
  vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)});
  expect(saveProgress({last:8,visited:[0,8,8,11],finished:[8,99],finds:[25,-1]})).toBe(true);
  expect(readProgress()).toEqual({last:8,visited:[0,8],finished:[8],finds:[25]});
  const keys=stories.flatMap((story,id)=>story.items.map((_,i)=>discoveryId(id,i)));
  expect(new Set(keys).size).toBe(discoveryCount);
  expect(discoveryId(2,0)).toBe(6);
  expect(saveProgress({visited:[1],finished:[],finds:[5,6,discoveryId(1,3)],last:1})).toBe(true);
  expect(readProgress().finds).toEqual([5,6,30]);
  expect(storage.get('wanderpop:alcobaca:passport:v2')).toBe('city');
  vi.stubGlobal('localStorage',null);
  expect(saveProgress(readProgress())).toBe(false);
});

it('connects every pair via reciprocal doors, with the cloister as the distribution hub',()=>{
  expect(portals(3).map(p=>p.to).sort()).toEqual([0,2,4,5,6,7,8]);
  expect(portals(7).map(p=>p.to)).toEqual([3]);
  for(const id of rooms.keys()){
    for(const door of portals(id))if(door.to>=0)
      expect(portals(door.to).some(p=>p.to===id)).toBe(true);
    for(const destination of rooms.keys()){
      let at=id;
      for(let step=0;step<rooms.length&&at!==destination;step++)at=nextDoor(at,destination).to;
      expect(at).toBe(destination);
    }
  }
});
