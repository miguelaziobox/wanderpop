export type Point={x:number;z:number};
export type Obstacle=Point & {w:number;d:number};
export const rooms=[
  ['Nave central','Nave','⛪',11,39,20],
  ['Transepto e túmulos','Transept and tombs','♜',26,14,20],
  ['Sala dos Reis','Hall of Kings','♛',7,10,8],
  ['Claustro de D. Dinis','King Dinis’s cloister','🌿',22,22,12],
  ['Sala do Capítulo','Chapter house','📜',9,9,8],
  ['Sala dos Monges','Monks’ room','✒',10,14,7],
  ['Dormitório','Dormitory','☾',10,30,11],
  ['Refeitório','Refectory','🍞',11,15,12],
  ['Cozinha','Kitchen','🍲',5,15,17],
  ['Claustro do Cardeal','Cardinal’s cloister','💧',16,23,14],
] as const;
// Keep the crossing, choir and pews in place. The three extra bays extend towards the square.
export function roomDepth(id:number){
  const half=rooms[id][4],centre=id===0?9:0;
  return {front:centre-half,back:centre+half,centre,half};
}
export const dormStairs={landing:22,top:23,bottom:29,rise:3,steps:18};
// Two stops in one church. Positive X points south when facing the sanctuary.
export const churchSpan=roomDepth(1).back-roomDepth(0).front;
export const altarZ=-1.8;
export const tombX=15,tombZ=7;
export const bernard={x:15,z:1.04};
export const churchJoin=(a:number,b:number)=>(a===0&&b===1)||(a===1&&b===0);
export const churchOffset=(id:number)=>id===0?-churchSpan:churchSpan;
export const discoveryId=(id:number,i:number)=>id===1&&i===3?30:id*3+i;
export const discoveryCount=31;
// Local wall normals. A room can face a different compass direction from its neighbour.
export type Portal=Point & {to:number;dx:number;dz:number};
export function portals(id:number):Portal[]{
  const w=rooms[id][3],depth=roomDepth(id);
  const front=(to:number,x=0)=>({to,x,z:depth.front,dx:0,dz:-1});
  const back=(to:number,x=0)=>({to,x,z:depth.back,dx:0,dz:1});
  const left=(to:number,z=0)=>({to,x:-w,z,dx:-1,dz:0});
  const right=(to:number,z=0)=>({to,x:w,z,dx:1,dz:0});
  return [
    [front(1),left(2,depth.back-4),left(3,-26),back(-1)],
    [back(0),left(6,5)],
    [back(0),right(3,-6)],
    [back(2,-18),back(0,18),right(4,9),right(6,-6),right(5,-16),front(7,-6),front(8,10)],
    [back(3)],
    [back(3),left(8,-6),right(9,-6)],
    [back(3),left(8,0),right(1,10)],
    [back(3)],
    [back(3),right(5,-7),right(6,10)],
    [back(5)]
  ][id];
}
export const approach=(door:Portal,n=1)=>({x:door.x-n*door.dx,z:door.z-n*door.dz});
export const entrance=(id:number)=>({x:id===1?-11.6:0,z:id===3?10:id===1?11.2:roomDepth(id).back-4.7});
export function entryPath(id:number,from:number){
  const links=portals(id);
  const via=links.find(q=>q.to===from);
  // Leave enough space for the follow camera to clear the doorway too.
  const end=via?approach(via,4):entrance(id);
  // The plan opens on a tomb or the garden in rooms without a centred doorway.
  const door=via??links.find(q=>q.dz===1&&q.x===end.x);
  const yaw=door?Math.atan2(-door.dx,door.dz):id===3?-.24:id===1?-.68:0;
  // The crossing has an open arch and an altar just behind the threshold.
  const crossing=id===0&&from===1;
  const start=door?approach(door,crossing?0:-1.6):{x:end.x-1.6*Math.sin(yaw),z:end.z+1.6*Math.cos(yaw)};
  return {start,end,yaw,door,behind:crossing?1.2:door?3.2:2.7,duration:via?1.55:door?1.8:1.15};
}
export const stopAt=(id:number)=>({x:id===8?3:0,z:id===8?7:id===1?9:5});
export function nextDoor(id:number,goal:number){
  const queue=[goal],seen=new Set(queue);
  for(const room of queue)for(const {to} of portals(room)){
    if(to===id)return portals(id).find(p=>p.to===room)!;
    if(to>=0&&!seen.has(to)){queue.push(to);seen.add(to)}
  }
  throw Error('Disconnected abbey route');
}
export function bridgeHeight(x:number){
  return Math.max(0,.42-.096*(x+2)**2);
}
export function floor(id:number,z:number,x=0){
  if(id===9&&Math.abs(z)<1.32)return bridgeHeight(x);
  const {bottom,top,rise}=dormStairs;
  return id===6?rise*Math.max(0,Math.min(1,(bottom-z)/(bottom-top))):0;
}
export function free(p:Point,id:number,blocks:Obstacle[],radius=.39){
  const {front,back}=roomDepth(id);
  if(Math.abs(p.x)>rooms[id][3]-radius||p.z<front+radius||p.z>back-radius)return false;
  if(id===1&&p.z<radius){
    if(Math.abs(p.x)>11-radius||Math.hypot(p.x,Math.min(0,p.z+3))>10.9-radius)return false;
  }
  if(id===6&&p.z>dormStairs.landing&&Math.abs(p.x)>1.85-radius)return false;
  return !blocks.some(b=>Math.abs(p.x-b.x)<b.w/2+radius&&Math.abs(p.z-b.z)<b.d/2+radius);
}
// Walk the open centre aisle. Find a way back to it from either side of furniture.
export function route(start:Point,id:number,blocks:Obstacle[],end:Point){
  const snap=(n:number)=>Math.round(n*2)/2;
  const first={x:snap(start.x),z:snap(start.z)};
  const queue=[first],from=new Map<Point,Point>(),seen=new Set<number>();
  seen.add(first.x*1024+first.z);
  for(let i=0;i<queue.length;i++){
    const p=queue[i];
    if(Math.hypot(p.x-end.x,p.z-end.z)<.4){
      const path=[end];
      for(let q=p;from.has(q);q=from.get(q)!)path.push(q);
      return path.reverse();
    }
    for(const [x,z] of [[p.x,p.z-.5],[p.x-.5,p.z],[p.x+.5,p.z],[p.x,p.z+.5]]){
      const key=x*1024+z;
      if(seen.has(key)||!free({x,z},id,blocks,.43))continue;
      const next={x,z};
      seen.add(key);from.set(next,p);queue.push(next);
    }
  }
  return [];
}
export type Progress={visited:number[];finished:number[];finds:number[];last:number};
const key='wanderpop:alcobaca:abbey:v1';
export function readProgress():Progress{
  const empty={visited:[],finished:[],finds:[],last:0};
  try{
    const data=JSON.parse(localStorage.getItem(key)??'{}');
    const ids=(list:number[],max=10)=>[...new Set(list.filter(n=>Number.isInteger(n)&&n>=0&&n<max))];
    const visited=ids(data.visited);
    return {visited,finished:ids(data.finished),finds:ids(data.finds,discoveryCount),last:visited.includes(data.last)?data.last:0};
  }catch{return empty}
}
export function saveProgress(data:Progress){
  try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
}
