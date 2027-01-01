import type {WalkGraph} from '@/schemas/citySchema';
import type {LocalGeoProjection} from '@/geo/projections';
import type {RoadGrade} from './RoadGrade';
import type {StreetClearance} from './StreetClearance';
import {RoadClip} from './RoadClip';
import {buildDrapedRoadVertices,roadHalfWidth} from './RoadDraper';

type Point={x:number;y:number};
type Node=Point & {links:Link[];width:number;kind:number};
type Sidewalk=(x:number,north:boolean)=>number;
type Link={a:Node;b:Node;width:number;kind:number;used:boolean;service:boolean;walk?:Sidewalk};
type XYZ=[number,number,number];
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const other=(e:Link,n:Node)=>e.a===n?e.b:e.a;
const paths=new Set(['footway','steps','path','pedestrian','cycleway']);
const pad=.42;

// Join only compatible degree-two sections. At a real intersection, sharp
// switchback or width change the mapped point stays fixed.
function through(n:Node){
  if(n.links.length!==2)return false;
  const [a,b]=n.links;
  if(a.width!==b.width||a.kind!==b.kind||a.service!==b.service)return false;
  const u=other(a,n),v=other(b,n);
  const l=distance(u,n),r=distance(v,n);
  const cos=-((u.x-n.x)*(v.x-n.x)+(u.y-n.y)*(v.y-n.y))/(l*r);
  const sin=Math.sqrt(Math.max(0,(1-cos)*.5));
  // The inside rail must retain positive length even at a tight turn.
  return cos>.45&&Math.min(10,l*.46,r*.46,.88/(sin||1e-8))*(1-sin*sin)>1.65*(n.width+pad)*sin;
}

export function roadStations(chain:Point[],loop=false){
  const points:Point[]=[];
  function line(b:Point){
    const a=points[points.length-1];
    if(a){
      const length=distance(a,b);
      if(length<.025)return;
      const count=Math.ceil(length/2);
      for(let j=1;j<count;j++)points.push(mix(a,b,j/count));
    }
    points.push(b);
  }
  for(let i=0;i<chain.length-(loop?1:0);i++){
    const p=chain[i];
    if(!loop&&(i===0||i===chain.length-1)){line(p);continue}
    const a=chain[i-1]??chain[chain.length-2],b=chain[i+1];
    const l=distance(a,p),r=distance(p,b);
    // Quadratic fillets deviate by d*sin(turn/2)/2 at the midpoint.
    const sin=Math.hypot((a.x-p.x)/l+(b.x-p.x)/r,(a.y-p.y)/l+(b.y-p.y)/r)*.5;
    if(sin<.002){line(p);continue}
    const d=Math.min(10,l*.46,r*.46,.88/sin);
    const u=mix(p,a,d/l),v=mix(p,b,d/r);
    line(u);
    // Include the fillet midpoint so the mesh keeps the deviation bound.
    const count=2*Math.max(1,Math.ceil(d*.55),Math.ceil(sin*4.5));
    for(let j=1;j<=count;j++){
      const t=j/count;
      line(mix(mix(u,p,t),mix(p,v,t),t));
    }
  }
  if(loop)line(points[0]);
  return points;
}

function layer(){
  return {surfaceVerts:[] as number[],casingVerts:[] as number[],pavement:[] as number[]};
}
// Construct the drivable mesh first. The caller then mounts the graded grid
// and adds the lower-priority pedestrian ribbons against its new elevation.
export function makeRoadNetwork(graph:Pick<WalkGraph,'nodes'|'edges'>,proj:LocalGeoProjection,
  grade:RoadGrade,surfaces:Record<string,string>,clearance:StreetClearance,
  sidewalks:Readonly<Record<string,Sidewalk>>={}){
  const nodes=new Map<string,Node>(),links:Link[]=[],walks:WalkGraph['edges']=[];
  const {minX,maxX,minY,maxY}=grade.bounds;
  for(const n of graph.nodes){
    const {x,y}=proj.lonLatToLocal(n.lon,n.lat);
    if(x>=minX&&x<=maxX&&y>=minY&&y<=maxY)nodes.set(n.id,{x,y,links:[],width:0,kind:0});
  }
  const seen=new Set<string>();
  for(const e of graph.edges){
    const h=e.highway;
    if(paths.has(h)){walks.push(e);continue}
    const a=nodes.get(e.from),b=nodes.get(e.to);
    if(!a||!b||distance(a,b)<.025)continue;
    const key=e.from<e.to?e.from+':'+e.to:e.to+':'+e.from;
    if(seen.has(key))continue;
    seen.add(key);
    const width=roadHalfWidth(e);
    const type=surfaces[e.osmId??''];
    const kind=type==='asphalt'||(!type&&width>=2.1)?1:type==='wood'?2:
      ['ground','unpaved','compacted','gravel'].includes(type)?3:0;
    const link={a,b,width,kind,used:false,service:h==='service',walk:sidewalks[e.osmId??'']};
    links.push(link);
    for(const n of [a,b]){
      n.links.push(link);
      if(width>n.width){n.width=width;n.kind=kind}
    }
  }
  grade.constrain(links);
  const roads=layer(),drives=layer(),main=new RoadClip(),all=new RoadClip();
  const lanes:number[]=[];
  const kerbs:[XYZ,XYZ,XYZ,XYZ][]=[];
  const sides:XYZ[]=[];
  function support(a:XYZ,b:XYZ){
    sides.push(a,b);
  }
  const height=grade.height;
  function chain(start:Node,edge:Link){
    const run=[start];
    let node=start,link=edge;
    do{
      link.used=true;
      node=other(link,node);run.push(node);
      if(!through(node))break;
      link=node.links[0]===link?node.links[1]:node.links[0];
    }while(!link.used);
    const loop=node===start&&through(start);
    const points=roadStations(run,loop);
    if(points.length<2)return;
    const {kind,width:r,service}=edge,target=service?drives:roads;
    // Widths describe complete junction-to-junction runs. Never split the
    // smoothed driving surface to insert a change of pedestrian finish.
    const walk=edge.walk;
    const lengths=[0];
    for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
    const total=lengths[lengths.length-1],stripe=kind===1&&r>=2.7&&total>15;
    const stations=points.map((p,i)=>{
      const a=points[i-1]??(loop?points[points.length-2]:p),b=points[i+1]??(loop?points[1]:p);
      const l=distance(a,p)||1,m=distance(p,b)||1;
      const vx=(p.x-a.x)/l+(b.x-p.x)/m,vy=(p.y-a.y)/l+(b.y-p.y)/m;
      const len=Math.hypot(vx,vy)||1,dx=vx/len,dy=vy/len;
      const s=lengths[i];
      const center=height(p.x,p.y);
      function vertex(d:number,lift:number):XYZ{
        const x=p.x-d*dy,y=p.y+d*dx;
        return [x,y,height(x,y)+lift];
      }
      return {p,s,dx,dy,center,l:vertex(r,.17),r:vertex(-r,.17),cl:vertex(r+pad,.10),cr:vertex(-r-pad,.10)};
    });
    // Remove crossfall on the open road. Taper the correction towards the
    // common junction surface and limit its slope on the inside of bends.
    const delta=stations.map(({l,r,s})=>Math.min(s,total-s)<6?0:(l[2]-r[2])*.5);
    delta[0]=delta[delta.length-1]=0;
    for(const dir of [1,-1]){
      for(let j=1;j<stations.length;j++){
        const i=dir===1?j:stations.length-1-j,prev=i-dir;
        const a=stations[i],b=stations[prev];
        const span=Math.min(Math.hypot(a.l[0]-b.l[0],a.l[1]-b.l[1]),Math.hypot(a.r[0]-b.r[0],a.r[1]-b.r[1]));
        const limit=.017*span;
        const cap=Math.sign(delta[i])*Math.max(0,Math.sign(delta[i])*delta[prev]+limit);
        if(Math.abs(delta[i])>Math.abs(cap))delta[i]=cap;
      }
    }
    for(const [i,s] of stations.entries()){
      s.l[2]-=delta[i];s.r[2]+=delta[i];
      s.cl[2]-=delta[i];s.cr[2]+=delta[i];
    }
    for(let i=0;i<stations.length;i++){
      const a=stations[i],b=stations[i+1];
      const prev=stations[i-1]??a,end=b??a;
      grade.fit(a.p.x,a.p.y,a.center,a.dx,a.dy,(end.center-prev.center)/(end.s-prev.s||1),r);
      if(!b)break;
      clearance.add(a.p.x,a.p.y,b.p.x,b.p.y,r+pad);
      support(a.cl,b.cl);support(b.cr,a.cr);
      const quad=[a.r,b.r,b.l,a.l];
      if(walk&&a.s>=3&&total-b.s>=3){
        const outer=(t:typeof a,side:number):XYZ=>{
          const d=side*(r+walk(t.p.x,side*t.dx>0));
          return [t.p.x-t.dy*d,t.p.y+t.dx*d,t.center];
        };
        kerbs.push([a.l,b.l,outer(a,1),outer(b,1)],[b.r,a.r,outer(b,-1),outer(a,-1)]);
      }
      if(walks.length)all.add(quad);
      if(!service)main.add(quad);
      target.surfaceVerts.push(...a.r,...b.r,...b.l,...a.r,...b.l,...a.l);
      target.casingVerts.push(...a.cr,...b.cr,...b.cl,...a.cr,...b.cl,...a.cl);
      target.pavement.push(kind,kind,kind,kind,kind,kind);
      if(!service){
        const d=stripe?r:0,l=stripe?(r>3?-total:total):0;
        lanes.push(-d,a.s,l,-d,b.s,l,d,b.s,l,-d,a.s,l,d,b.s,l,d,a.s,l);
      }
    }
  }
  for(const n of nodes.values())if(n.links.length&&!through(n)){
    for(const link of n.links)if(!link.used)chain(n,link);
    const {x,y,width:r,kind}=n;
    const service=n.links.every(l=>l.service),target=service?drives:roads;
    const z=height(x,y);
    if(!service)main.joint(x,y,r,16);
    all.joint(x,y,r,16);
    for(let i=0;i<16;i++){
      const at=(k:number,radius:number,h:number):XYZ=>{
        const u=x+radius*Math.cos(k*Math.PI/8),v=y+radius*Math.sin(k*Math.PI/8);
        return [u,v,height(u,v)+h];
      };
      target.surfaceVerts.push(x,y,z+.17,...at(i,r,.17),...at(i+1,r,.17));
      support(at(i,r+pad,.10),at(i+1,r+pad,.10));
      target.casingVerts.push(x,y,z+.10,...at(i,r+pad,.10),...at(i+1,r+pad,.10));
      target.pavement.push(kind,kind,kind);
      if(!service)lanes.push(0,0,0,0,0,0,0,0,0);
    }
  }
  for(const link of links)if(!link.used)chain(link.a,link);
  main.trim(drives.surfaceVerts,roads.surfaceVerts,drives.pavement,roads.pavement);
  main.trim(drives.casingVerts,roads.casingVerts);
  grade.finish(roads.surfaceVerts);
  const vehicleEnd=roads.surfaceVerts.length;
  return (ground:RoadGrade['height'])=>{
    // Close exposed embankments down to the actual triangulated ground.
    // These vertical cardboard faces never enter the driving height index.
    for(let i=0;i<sides.length;i+=2){
      const a=sides[i],b=sides[i+1];
      const u=ground(a[0],a[1]),v=ground(b[0],b[1]);
      if(a[2]-u<.14&&b[2]-v<.14)continue;
      const p=[a[0],a[1],Math.min(u,a[2])-.15],q=[b[0],b[1],Math.min(v,b[2])-.15];
      roads.casingVerts.push(...a,...p,...q,...a,...q,...b);
    }
    const foot=buildDrapedRoadVertices({nodes:graph.nodes,edges:walks},proj,ground,grade.bounds,surfaces,clearance);
    all.trim(foot.surfaceVerts,roads.surfaceVerts,foot.pavement,roads.pavement);
    all.trim(foot.casingVerts,roads.casingVerts);
    // Add calcada after vehicleEnd so only walkers follow the raised kerb.
    // Use the existing stone shader and casing batch for the vertical faces.
    const rim=([x,y,z]:XYZ):XYZ=>[x,y,z+.095];
    const across=(a:XYZ,b:XYZ,t:number):XYZ=>{
      const x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]);
      return [x,y,ground(x,y)+.26];
    };
    for(const [a,b,c,d] of kerbs){
      let u=rim(a),v=rim(b);
      roads.casingVerts.push(...a,...b,...v,...a,...v,...u);
      // Sample across broad setbacks as well as along the sloping street.
      for(const t of [.5,1]){
        const l=across(a,c,t),r=across(b,d,t);
        roads.surfaceVerts.push(...u,...v,...r,...u,...r,...l);
        roads.pavement.push(0,0,0,0,0,0);
        u=l;v=r;
      }
    }
    const laneCoords=new Float32Array(roads.surfaceVerts.length);
    laneCoords.set(lanes);
    return {...roads,laneCoords,vehicleEnd};
  };
}
