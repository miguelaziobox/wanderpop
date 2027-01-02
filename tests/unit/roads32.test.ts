import {groundInlays} from '@/world/GroundInlays';
import {streetObstacles} from '@/world/streetObstacles';
import {Driver,driveSegments,streetAt,streetLabel} from '@/world/Driver';
import {WalkSpace} from '@/world/WalkSpace';
import {FootTour,views as cameras} from '@/world/FootTour';
import {views as cityViews} from '@/components/Views';
import {CameraGuard} from '@/world/CameraGuard';
import {Traffic} from '@/world/Traffic';
import {PublicRealm,reserveGardenWalks} from '@/world/PublicRealm';
import {StreetLife} from '@/world/StreetLife';
import {fitStreetLot,streetLot,fitOverview} from '@/world/StreetLots';
import {blocks,districtBuildings} from '@/world/MarketDistrict';
import {panoramaParking,panoramaPoint,panoramaCars,panoramaDeck,oldPanoramaLot} from '@/world/Panorama';
import {pedroCars} from '@/world/PedroQuarter';
import {venues} from '@/world/Venues';
import {HouseLibrary} from '@/world/houseLibrary';
import {buildHouseChunk} from '@/world/HouseChunkBuilder';
import {mkdirSync,readdirSync} from 'node:fs';
import {it,expect} from 'vitest';
import {writeFileSync,readFileSync} from 'node:fs';
import {LocalGeoProjection} from '@/geo/projections';
import {makeRoadNetwork,roadStations} from '@/world/RoadNetwork';
import {alcobacaSidewalks,hillsideStreets} from '@/world/AlcobacaStreets';
import {Cards} from '@/world/CardModel';
import {roadGrade} from '@/world/RoadGrade';
import {pavingHeight} from '@/world/PavingHeight';
import {StreetClearance} from '@/world/StreetClearance';
import {LayeredPaperTerrain} from '@/world/TerrainMesh';
import {gradeArcade} from '@/world/Frontage';
import {gradeWestFront} from '@/world/AbbeyEntrance';
import {gradeCourts} from '@/world/SchoolGrounds';
import {MeshBasicMaterial} from 'three';
import type {WalkGraph,TerrainGrid,BuildingRecord} from '@/schemas/citySchema';
import type {SharedMaterialLibrary} from '@/materials/MaterialPalette';
const read=(name:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+name+'.json','utf8'));
const proj=new LocalGeoProjection(read('manifest').mapOrigin);

it('rounds bends while pinning endpoints and sampling at most every two metres',()=>{
  const start={x:0,y:0},corner={x:20,y:0},end={x:39,y:6};
  const points=roadStations([start,corner,end]);
  expect(points[0]).toEqual(start);
  expect(points.at(-1)).toEqual(end);
  expect(Math.min(...points.map(p=>Math.hypot(p.x-20,p.y)))).toBeLessThan(.5);
  for(let i=1;i<points.length;i++){
    expect(Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y)).toBeLessThanOrEqual(2.001);
  }
});

it('excludes raised walkways from the wheel height query',()=>{
  const surface=pavingHeight(new Float32Array([0,0,1,1,0,1,0,1,1,0,0,2,1,0,2,0,1,2]),9);
  expect(surface(.2,.2)).toBeCloseTo(2);
  expect(surface(.2,.2,true)).toBeCloseTo(1);
});

it('joins both EN 8 roundabout slips to the IC9 approach without routing walkers there',()=>{
  const extra:WalkGraph=read('extra_roads'),walk:WalkGraph=read('pedestrian_graph');
  const links=extra.edges.filter(e=>e.name==='Acesso ao IC9');
  const ring=extra.edges.filter(e=>e.osmId==='way/119965828');
  const slips=links.filter(e=>e.lanes===1);
  expect(slips.map(e=>[e.from,e.to])).toEqual([
    [ring[0].from,'n_5322579562'],
    ['n_5322579562','n_7921646117'],
    ['n_7921646117',ring.at(-1)!.to],
  ]);
  expect(walk.edges.some(e=>e.highway==='trunk_link')).toBe(false);
  const shared=links.filter(e=>e.lanes===2);
  let node='n_5322579562';
  for(const edge of shared){
    expect(edge.from).toBe(node);
    node=edge.to;
  }
  expect(node).toBe('ic9_east');
  const roads=driveSegments(extra,proj);
  for(const [x,y] of [[944,77],[1070,284],[1448,604]]){
    const street=streetAt(roads,x,y);
    expect(streetLabel(street,false)).toBe('Acesso ao IC9');
    expect(streetLabel(street,true)).toBe('IC9 access road');
  }
});

it('moves the Panorama cars out of the garden and keeps the rear lane open',()=>{
  const hall=read('chunks/c_-1_10').buildings.find((b:BuildingRecord)=>b.id==='osm_way_280914529');
  const ring=fitStreetLot(hall,proj).footprint[0];
  const front=venues[hall.id].front;
  const a=proj.lonLatToLocal(...ring[front]),b=proj.lonLatToLocal(...ring[front+1]);
  // The main entrance faces the west garden, opposite the car park.
  expect(a.y-b.y).toBeGreaterThan(40);
  expect(Math.max(a.x,b.x)).toBeLessThan(-88);
  const before=read('ground34').cars as [number,number,number][];
  const after=panoramaParking(before);
  expect(before.filter(([x,y])=>oldPanoramaLot(x,y))).toHaveLength(34);
  expect(after.some(([x,y])=>oldPanoramaLot(x,y))).toBe(false);
  expect(panoramaCars.length).toBeGreaterThan(24);
  for(const [x,y] of panoramaCars){
    expect(panoramaDeck(x,y)).toBe(true);
    expect(x).toBeGreaterThan(-5); // Continente side, east of the building
  }
  for(let v=-16;v<=69;v++)expect(panoramaDeck(...panoramaPoint(67,v))).toBe(true);
  for(const v of [8,62])for(let u=43;u<=56;u++)expect(panoramaDeck(...panoramaPoint(u,v))).toBe(true);
  expect(panoramaDeck(...panoramaPoint(0,86))).toBe(false);
  expect(panoramaDeck(...panoramaPoint(0,-12))).toBe(false);
});

it('checks the full Alcobaca driving network',()=>{
  const graph:WalkGraph=read('pedestrian_graph'),extra=read('extra_roads'),realm=read('realm');
  realm.groundDetails=read('ground34');
  realm.groundDetails.pedro=true;
  realm.groundDetails.cars=[...panoramaParking(realm.groundDetails.cars),...pedroCars];
  graph.nodes.push(...extra.nodes);graph.edges.push(...extra.edges);
  const grid:TerrainGrid=read('urban_grid');
  gradeArcade(grid);gradeWestFront(grid);gradeCourts(grid);
  const terrain=new LayeredPaperTerrain({getTerrainPaperMaterial:()=>new MeshBasicMaterial(),getCardboardEdgeMaterial:()=>new MeshBasicMaterial()} as unknown as SharedMaterialLibrary);
  const ground=(x:number,y:number)=>terrain.sampleElevationAtLocal(x,y,true);
  const grade=roadGrade(grid,proj);
  const clearance=new StreetClearance();
  reserveGardenWalks(clearance);
  const build=makeRoadNetwork(graph,proj,grade,realm.surfaces,clearance,alcobacaSidewalks);
  terrain.loadGrid(grid,proj);
  for(const coords of [
    [[-212,-56],[-192,-82],[-165,-101],[-164,-30],[-144,22],[-130,-42]],
    [[-153,1018],[-154,1062],[-123,1022],[-119,1066],[-60,1030],[-46,1019]]
  ]){
    for(const [x,y] of coords)expect(Math.abs(grade.height(x,y)-ground(x,y))).toBeLessThan(.08);
    const heights=coords.map(([x,y])=>ground(x,y));
    expect(Math.max(...heights)-Math.min(...heights),JSON.stringify(heights)).toBeLessThan(.08);
  }
  const {surfaceVerts:v,vehicleEnd,laneCoords,pavement}=build(ground);
  if(process.env.ROAD_EXPORT==='1'){
    mkdirSync('output',{recursive:true});
    writeFileSync('output/deck32.bin',Buffer.from(new Float64Array(v.slice(0,vehicleEnd)).buffer));
  }
  const surface=pavingHeight(new Float32Array(v),vehicleEnd);
  const deck=(x:number,y:number)=>surface(x,y,true);
  let paint=0;
  hillsideStreets(new Cards((points,color)=>{
    for(const [x,y,z] of points){
      if(color==='#e7aa3c'){
        paint++;
        expect(z-deck(x,y)).toBeCloseTo(.024,4);
      }else if(Number.isFinite(deck(x,y)))throw Error('Wall on driving surface at '+x+','+y);
    }
  }),ground,deck);
  expect(paint).toBeGreaterThan(0);
  // Both sidewalks remain walkable across the bridge, the workshops and
  // the Castelo bend. A car must still see the original edge of the tar.
  const bend=roadStations([{x:-344.16,y:265.96},{x:-330.51,y:271.21},{x:-315.42,y:273.5}])
    .reduce((a,b)=>Math.abs(a.x+330.51)<Math.abs(b.x+330.51)?a:b);
  for(const [x,y,angle] of [[-48.845,367.55,.204],[-104,356.16,.204],[bend.x,bend.y,.26]]){
    for(const side of [-2.46,2.46]){
      const u=x-side*Math.sin(angle),v=y+side*Math.cos(angle);
      expect(deck(u,v),[x,y,side].join(',')).toBe(-Infinity);
      expect(surface(u,v),[x,y,side].join(',')).toBeGreaterThan(ground(u,v)+.1);
    }
  }
  // Check the shipped ground mesh against the current driving geometry,
  // even when a city rebake was accidentally skipped.
  const bytes=readFileSync('public/city-data/alcobaca/ground34.bin');
  const terrainLayers=groundInlays(new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2),ground);
  const position=terrainLayers.getAttribute('position'),finish=terrainLayers.getAttribute('finish');
  const finishes=new Set<number>();
  let conflicts=0;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    finishes.add(finish.getX(i));
    if(Number.isFinite(deck(x,y))||!(Math.abs(z-ground(x,y))<.07))conflicts++;
  }
  expect(conflicts).toBe(0);
  expect(finishes.size).toBe(10);
  expect(terrainLayers.index!.count).toBeGreaterThan(position.count);
  terrainLayers.dispose();
  let neg=0,under=0,maxSlope=0;
  for(let i=0;i<vehicleEnd;i+=9){
    const x=v[i],y=v[i+1],z=v[i+2];
    const a=v[i+3]-x,b=v[i+4]-y,c=v[i+5]-z,d=v[i+6]-x,e=v[i+7]-y,f=v[i+8]-z;
    const det=a*e-b*d;
    if(det<=0)neg++;
    const slope=Math.hypot(c*e-f*b,a*f-c*d)/Math.abs(det);
    if(slope>maxSlope)maxSlope=slope;
    for(let j=0;j<=4;j++)for(let k=0;k<=4-j;k++){
      const dz=z+(c*j+f*k)/4-ground(x+(a*j+d*k)/4,y+(b*j+e*k)/4);
      if(!(dz>=0))under++;
    }
  }
  expect(neg).toBe(0);
  expect(under).toBe(0);

  const node=new Map(graph.nodes.map(n=>[n.id,proj.lonLatToLocal(n.lon,n.lat)]));
  const {minX,maxX,minY,maxY}=grade.bounds;
  let gaps=0,maxStep=0,samples=0;
  for(const e of graph.edges){
    if(['footway','steps','path','pedestrian','cycleway'].includes(e.highway))continue;
    const a=node.get(e.from),b=node.get(e.to);
    if(!a||!b||[a,b].some(p=>p.x<minX||p.x>maxX||p.y<minY||p.y>maxY))continue;
    const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*2);
    let z=NaN;
    for(let i=0;i<=n;i++){
      const x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n;
      const h=deck(x,y),delta=Math.abs(h-z);
      if(!Number.isFinite(h))gaps++;
      if(Number.isFinite(delta)&&delta>maxStep)maxStep=delta;
      z=h;samples++;
    }
  }
  expect(samples).toBeGreaterThan(220000);
  expect(gaps).toBe(0);
  // Cross-sections of paired road triangles (exclude junction fans).
  const tilt:number[]=[];
  for(let i=0;i+17<vehicleEnd;i+=9){
    if(v[i]!==v[i+9]||v[i+1]!==v[i+10]||v[i+6]!==v[i+12]||v[i+7]!==v[i+13])continue;
    const w=Math.hypot(v[i+15]-v[i],v[i+16]-v[i+1]);
    if(w>2.8)tilt.push(Math.abs(v[i+17]-v[i+2])/w);
  }
  tilt.sort((a,b)=>a-b);
  expect(tilt.length).toBeGreaterThan(60000);
  expect(tilt[Math.floor(tilt.length*.9)]).toBeLessThan(.008);
  expect(maxStep).toBeLessThan(.1);
  expect(maxSlope).toBeLessThan(.23);
  const overview=read('overview');
  fitOverview(overview);
  // Run the real integrator along each mapped stretch in isolation.
  const space=new WalkSpace();
  space.buildings(overview);
  streetObstacles(space,clearance,proj,read("groves"));
  const props=new PublicRealm(realm,ground,clearance,undefined,space,surface);
  const life=new StreetLife(realm,ground,space,deck);
  expect(panoramaCars.filter(([x,y])=>!space.clear(x,y,.4)).length).toBeGreaterThan(28);
  expect(space.freeLine(panoramaPoint(67,-16),panoramaPoint(67,69),1.25)).toBe(true);
  expect(space.freeLine(panoramaPoint(44,8),panoramaPoint(56,8),1.25)).toBe(true);
  expect(space.freeLine(panoramaPoint(-118,34.5),panoramaPoint(-46,34.5),.6)).toBe(true);
  // Reuse the full terrain, road surfaces, trees, street furniture and traffic.
  const guard=new CameraGuard(overview,ground);
  for(const [name,,lon,lat,,,bearing] of cityViews.slice(2)){
    const p=proj.lonLatToLocal(lon,lat);
    const t=new FootTour(terrain.getInnerBounds(3)!,space,life.traffic,(x,y)=>props.walkingGround(x,y)+.17,guard);
    expect(t.spawn(p.x,p.y,bearing),name).toBe(true);
    t.pace=2;
    for(let i=0;i<60;i++){
      t.view=cameras[Math.floor(i/20)];
      t.advance(.08,{forward:true,back:false,left:false,right:i%20<9});
      const c=t.camera(.08,i%2===0);
      expect(space.clear(t.x,t.y,.41),name).toBe(true);
      expect(guard.clear({x:c.x,y:c.y,z:t.z+c.height},.17),name+' '+t.view).toBe(true);
      expect(t.z).toBeCloseTo(props.walkingGround(t.x,t.y)+.17);
    }
    expect(t.distance,name).toBeGreaterThan(.1);
  }
  const roads=driveSegments(graph,proj).filter(r=>[0,r.length].every(t=>{
    const x=r.x+r.dx*t,y=r.y+r.dy*t;
    return x>=minX&&x<=maxX&&y>=minY&&y<=maxY;
  }));
  const idle=new Traffic([]);
  const gas={gas:true,brake:false,left:false,right:false,reverse:false};
  const failures=[];let steep=0,total=0,peak=0;
  for(const r of roads){
    for(const sign of [1,-1]){
      const car=new Driver((x,y)=>{const z=deck(x,y);return Number.isFinite(z)?z:undefined},space,idle,[r]);
      const margin=Math.min(1.3,r.length*.45),start=sign>0?margin:r.length-margin;
      car.x=r.x+r.dx*start;car.y=r.y+r.dy*start;car.heading=Math.atan2(r.dy*sign,r.dx*sign);
      car.dx=r.dx*sign;car.dy=r.dy*sign;car.v=6;
      const goal=r.length-2*margin;
      const x0=car.x,y0=car.y;
      const progress=()=>Math.hypot(car.x-x0,car.y-y0);
      total++;
      for(let j=0;j<10000&&progress()<goal-.001;j++){
        car.advance(Math.min(.05,(goal-progress())/Math.max(1,car.v)),gas);
        if(car.contact||!Number.isFinite(car.z))break;
        peak=Math.max(peak,Math.abs(car.pitch));
        if(Math.abs(car.pitch)>.1)steep++;
      }
      if(car.contact||!Number.isFinite(car.z)||progress()+.01<goal){
        failures.push([car.contact,car.x,car.y,r.name,r.length,car.distance]);
      }
    }
  }
  expect(total).toBe(9686);
  expect(peak).toBeGreaterThan(.15);
  expect(peak).toBeLessThan(.2);
  expect(steep).toBeGreaterThan(0);
  expect(failures).toEqual([]);
  life.dispose();props.dispose();
  const kit={library:new HouseLibrary(),material:new MeshBasicMaterial(),excludeIds:new Set<string>(),roofs:read('roof_planes'),fronts:read('frontages'),profiles:read('profiles'),sampleGround:ground};
  let checked=0;
  const overlaps=new Map<string,number>();
  for(const file of readdirSync('public/city-data/alcobaca/chunks')){
    if(!file.endsWith('.json'))continue;
    const lots=read('chunks/'+file.slice(0,-5)).buildings.map((b:BuildingRecord)=>fitStreetLot(b,proj));
    const buildings=districtBuildings(lots,proj).filter(b=>streetLot(b)||blocks[b.id]);
    if(!buildings.length)continue;
    checked+=buildings.length;
    for(const b of buildings){
      const cut=streetLot(b);
      if(cut&&cut!==true)expect(overview[cut.chunk][cut.slot][2]).toEqual(cut.shapes[0]);
    }
    for(const lod of [0,1]){
      const hb=buildHouseChunk(buildings,proj,{x:0,y:0},kit,lod);
      const geo=hb.houses!.geometry,pos=geo.getAttribute('position'),id=geo.getAttribute('buildingIndex');
      for(let i=0;i<pos.count;i++){
        if(Number.isFinite(deck(pos.getX(i),pos.getY(i)))){
          const key=hb.records[id.getX(i)].id;
          overlaps.set(key,(overlaps.get(key)??0)+1);
        }
      }
      geo.dispose();
    }
  }
  expect(checked).toBeGreaterThan(500);
  expect([...overlaps]).toEqual([]);
  kit.material.dispose();
  terrain.dispose();
  expect(pavement.length*3).toBe(v.length);
  expect(laneCoords.length).toBe(v.length);
},30000)
