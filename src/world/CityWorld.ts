import {CameraGuard} from './CameraGuard';
import {touchDisplay} from '@/app/display';
import {panoramaDeck,panoramaParking} from './Panorama';
import {pedroCars} from './PedroQuarter';
import {placeForBuilding,placeByKey,openSpace} from './Places';
import {groundInlays} from './GroundInlays';
import {Driver,driveSegments,streetAt,streetLabel,type CarChoice,type Controls,type Segment} from './Driver';
import {Airspace,BalloonFlight,square,type FlightKey} from './BalloonFlight';
import {Balloon} from './Balloon';
import {fitOverview} from './StreetLots';
import {roadGrade} from './RoadGrade';
import {makeRoadNetwork} from './RoadNetwork';
import {alcobacaSidewalks} from './AlcobacaStreets';
import type {TerrainGrid} from '@/schemas/citySchema';
import {makeStoryNave} from './StoryNave';
import {PublicRealm,reserveGardenWalks,type RealmData} from './PublicRealm';
import {gradeArcade} from './Frontage';
import {gradeWestFront} from './AbbeyEntrance';
import {gradeCourts} from './SchoolGrounds';
import {PaperSky} from './PaperSky';
import {Surprises,atPoint,type Surprise} from './Surprises';
import {ObjectHints,buildingAtHit} from './ObjectHints';
import {streetObstacles} from './streetObstacles';
import {pavingHeight} from './PavingHeight';
import {WalkSpace} from './WalkSpace';

import {StreetLife} from './StreetLife';
import {StreetClearance} from './StreetClearance';
import { squareDetails } from './HouseChunkBuilder';
import { Groves } from './Groves';
import {cullDrawRuns} from './DrawRuns';
import { cullSurfaceTiles, surfaceTiles } from './terrainTiles';
import { hash01 } from './houseFit';
import * as THREE from 'three';
import maplibregl, {
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type Map as MapLibreMap,
} from 'maplibre-gl';
import {
  TerrainGridSchema,
  type BuildingOverride,
  type BuildingRecord,
  type ChunkIndex,
  type CityManifest,
  type LandmarkRecord,
  type WalkGraph,
} from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';
import { PedestrianRouteGraph } from '@/geo/routeGraph';
import { TerrainLodCoordinator } from '@/geo/terrainLod';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { FoldScheduler } from '@/world/FoldScheduler';
import { ChunkManager, HOUSE_REVEAL_ZOOM } from '@/world/ChunkManager';
import { LayeredPaperTerrain } from '@/world/TerrainMesh';
import {
  createLandmarkActor,
  type AnimatedLandmarkActor,
} from '@/world/MosteiroModel';
import {FootTour,type WalkKeys} from './FootTour';
import { MiniatureTraveler } from '@/character/Traveler';
import { RouteFollower } from '@/character/RouteFollower';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';
import { computeTravelerVisibility } from '@/camera/travelerVisibility';
import { buildDrapedRoadVertices } from '@/world/RoadDraper';
import { ARTISAN_PROTOTYPE_OSM_ID } from '@/world/ArtisanHousePrototype';
import { HouseLibrary } from '@/world/houseLibrary';
import { createHouseMaterial, loadHouseMasks, type HouseMaterialsJson } from '@/world/houseMaterial';
import { StreetIndex } from '@/world/streetIndex';
import { StyleIndex } from '@/world/houseStyles';

export interface CityWorldCallbacks {
  onBalloon?:()=>void;
  onDiscovery?: (id:'love'|'apple')=>void;
  onPlace?:(key:string)=>void;
  onSurprise?: (key?:Surprise)=>void;
  onBuildingPicked?: (building: BuildingRecord) => void;
}

/** 'houses' (default): Houdini house library fitted to real footprints; 'simple': exact blocks; 'styled': old paper models */
export type BuildingMode = 'houses' | 'simple' | 'styled';

export interface CityWorldOptions {
  buildingMode?: BuildingMode;
}

/**
 * MapLibre GL JS CustomLayerInterface hosting the Three.js miniature paper-and-wood world
 * in the SAME WebGL context — guaranteeing zero-cut 2D-to-3D geographic registration.
 */
export class CityWorldLayer implements CustomLayerInterface {
  private readonly touch=touchDisplay();
  private readonly surfaceTileSize=this.touch?224:512;
  private deferredHouses?:LandmarkRecord[];
  private deferredInlays=false;
  readonly id = 'wanderpop-3d-world';
  readonly type = 'custom' as const;
  readonly renderingMode = '3d' as const;

  private map: MapLibreMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera = new THREE.Camera();
  private square?:THREE.Mesh;
  private paving?:ReturnType<typeof pavingHeight>;
  private space=new WalkSpace();
  private clearance=new StreetClearance();
  private groves?:Groves;
  private keyLight=new THREE.DirectionalLight();
  private sky=new THREE.HemisphereLight();
  private rim=new THREE.DirectionalLight();
  private backdrop=new PaperSky(this.touch);
  readonly surprises=new Surprises();
  private hints?:ObjectHints;
  private showHints=false;
  setHintsVisible(visible:boolean){
    this.showHints=visible;
    this.map?.triggerRepaint();
  }
  private hintTrees:number[][]=[];
  private showing=false;
  played=false;
  play(k:Surprise,x?:number,y?:number){
    if(this.manifest.cityId!=='alcobaca')return;
    this.surprises.play(k,x,y);
    this.showing=true;
    this.callbacks.onSurprise?.(k);
    if(k==='leaves')this.groves?.shake(x,y);
    this.map?.triggerRepaint();
  }
  setClouds(percent:number){
    percent=THREE.MathUtils.clamp(percent,0,100);
    this.backdrop.uniforms.cover.value=percent/100;
    this.map?.triggerRepaint();
  }
  // Find an open patch for the eye before tilting down into a dense block.
  // The target stays fixed where possible, and the camera may turn to clear a wall.
  streetCamera(){
    const map=this.map!;
    const {lng,lat}=map.getCenter(),center=this.projection.lonLatToLocal(lng,lat,0);
    const rad=Math.PI/180,zoom=Math.min(22.35,21.3+Math.log2(Math.max(320,map.getCanvas().clientHeight)/660)),pitch=84;
    const distance=map.getCanvas().clientHeight*.5/Math.tan(map.getVerticalFieldOfView()*rad/2)*60350/2**zoom;
    const reach=distance*Math.sin(pitch*rad);
    const floor=this.terrain.sampleElevationAtLocal(center.x,center.y);
    for(let i=0;i<24;i++){
      const bearing=map.getBearing()+Math.ceil(i*.5)*(i%2?15:-15);
      const dx=Math.sin(bearing*rad),dy=Math.cos(bearing*rad);
      const x=center.x-reach*dx,y=center.y-reach*dy;
      if(this.terrain.sampleElevationAtLocal(x,y)>floor+distance*Math.cos(pitch*rad)-1.2)continue;
      if(this.space.clear(x,y,1.35)&&this.space.freeLine([x,y],[x+dx*10,y+dy*10],.75))return {zoom,pitch,bearing};
    }
    const [x,y]=this.space.nearest(center.x,center.y,1.4);
    const angle=map.getBearing()*rad;
    const goal=this.projection.localToLonLat(x+reach*Math.sin(angle),y+reach*Math.cos(angle));
    return {zoom,pitch,center:[goal.lon,goal.lat] as [number,number]};
  }
  private hour=14;
  private desiredHour=14;
  private realmData?:RealmData;
  private realm?:PublicRealm;
  private life?:StreetLife;
  private ambient=true;
  private storyNave?:ReturnType<typeof makeStoryNave>;
  private charterNave=false;
  setStoryFold(fraction:number,founding=false){
    if(this.disposed)return;
    if(fraction>0&&(!this.storyNave||this.charterNave!==founding)){
      this.storyNave?.removeFromParent();
      this.storyNave?.geometry.dispose();
      this.storyNave?.material.dispose();
      this.charterNave=founding;
      this.storyNave=makeStoryNave(founding);
      this.worldContentGroup.add(this.storyNave);
    }
    if(this.storyNave)this.storyNave.visible=fraction>0;
    if(this.houseMaterial)this.houseMaterial.userData.storyFold.value=fraction;
    this.map?.triggerRepaint();
  }
  setHour(value:number){
    this.desiredHour=THREE.MathUtils.clamp(value,6,22);
    this.map?.triggerRepaint();
  }
  setAmbient(on:boolean){
    this.ambient=on;
    this.map?.triggerRepaint();
  }
  private revealCenter?:{lon:number;lat:number};
  queueReveal(lon?:number,lat?:number){
    this.introRevealTriggered=false;
    this.revealCenter=lon!==undefined&&lat!==undefined?{lon,lat}:undefined;
    this.map?.triggerRepaint();
  }
  private scene = new THREE.Scene();
  private worldContentGroup = new THREE.Group();
  private drapedRoadsGroup = new THREE.Group();
  private streetSegments:Segment[]=[];
  private drivingSegments:Segment[]=[];
  private streetTiles:THREE.Mesh[]=[];
  private walkGraphDebugGroup = new THREE.Group();
  private drapedRoadGeos: THREE.BufferGeometry[] = [];

  readonly projection: LocalGeoProjection;
  readonly materials: SharedMaterialLibrary;
  readonly unfoldStore: UnfoldStateStore;
  readonly scheduler: FoldScheduler;
  readonly chunkManager: ChunkManager;
  readonly routeGraph: PedestrianRouteGraph;
  readonly routeFollower: RouteFollower;
  readonly traveler: MiniatureTraveler;
  readonly terrainLod = new TerrainLodCoordinator();
  readonly terrain: LayeredPaperTerrain;
  private landmarkActors: AnimatedLandmarkActor[] = [];

  private manifest: CityManifest;
  private walkGraphData: WalkGraph;
  private modelOrigin: maplibregl.MercatorCoordinate;
  private modelScale: number;
  private lastFrameMs = performance.now();
  private fpsSamples: number[] = [];
  private cpuSamplesMs: number[] = [];
  private metricsTimer = 0;
  private lastPublishedRouteStatus = '';
  private lastPublishedFollow = true;
  private gpuRenderer = 'WebGL';
  private introRevealTriggered = false;
  private raycaster = new THREE.Raycaster();
  private lastProjMatrix = new THREE.Matrix4();
  // Reused per frame to avoid GC churn in render()
  private readonly tmpModelMatrix = new THREE.Matrix4();
  private readonly localFrustum = new THREE.Frustum();
  private readonly tmpMainMatrix = new THREE.Matrix4();
  private readonly tmpRotationX = new THREE.Matrix4().makeRotationAxis(
    new THREE.Vector3(1, 0, 0),
    Math.PI / 2
  );
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpViewVec = new THREE.Vector4();
  private hasProjMatrix = false;
  private callbacks: CityWorldCallbacks;
  readonly buildingMode: BuildingMode;
  private disposed=false;
  private extraRoads: Pick<WalkGraph,'nodes'|'edges'> = {nodes:[],edges:[]};
  private houseMaterial: THREE.Material | null = null;

  constructor(
    manifest: CityManifest,
    chunkIndex: ChunkIndex,
    walkGraphData: WalkGraph,
    landmarks: LandmarkRecord[],
    overrides: Record<string, BuildingOverride>,
    callbacks: CityWorldCallbacks = {},
    options: CityWorldOptions = {}
  ) {
    this.buildingMode = options.buildingMode ?? 'houses';
    this.manifest = manifest;
    this.walkGraphData = walkGraphData;
    this.callbacks = callbacks;
    this.projection = new LocalGeoProjection(manifest.mapOrigin);
    this.modelOrigin = maplibregl.MercatorCoordinate.fromLngLat(
      [manifest.mapOrigin.lon, manifest.mapOrigin.lat],
      0
    );
    this.modelScale = this.modelOrigin.meterInMercatorCoordinateUnits();

    this.materials = new SharedMaterialLibrary();
    this.unfoldStore = new UnfoldStateStore();
    this.scheduler = new FoldScheduler(this.unfoldStore, 10);
    this.routeGraph = new PedestrianRouteGraph(walkGraphData);
    this.routeFollower = new RouteFollower(this.routeGraph);
    this.traveler = new MiniatureTraveler(this.materials);
    this.terrain = new LayeredPaperTerrain(this.materials);

    this.chunkManager = new ChunkManager(
      chunkIndex,
      this.projection,
      this.materials,
      this.scheduler,
      overrides,
      (count) => { useWanderPopStore.getState().setLoadingChunksCount(count); this.map?.triggerRepaint(); },
      (x, y) => this.terrain.sampleElevationAtLocal(x, y),
      this.buildingMode === 'styled' ? 'styled' : 'simple',
      this.touch && this.buildingMode==='houses'
    );
    if (this.buildingMode === 'houses') {
      if(this.touch)this.deferredHouses=landmarks;
      else void this.initHouses(landmarks);
    }

    // Rotate local Z-up (East=+X, North=+Y, Up=+Z) into Three.js Y-up for MapLibre Mercator alignment
    this.worldContentGroup.rotation.x = -Math.PI / 2;
    this.scene.add(this.worldContentGroup);

    // Soft warm handcrafted paper lighting (matches reference images 03–06)
    const sunLight=this.keyLight;
    sunLight.castShadow=!this.touch;
    const size=Math.min(window.innerWidth,window.innerHeight)<600?768:window.matchMedia('(pointer: coarse)').matches?1024:1536;
    sunLight.shadow.mapSize.set(size,size);
    Object.assign(sunLight.shadow.camera,{left:-118,right:118,top:118,bottom:-118,near:1,far:720});
    sunLight.shadow.camera.updateProjectionMatrix();
    sunLight.shadow.bias=-.00023;
    sunLight.shadow.normalBias=.12;
    sunLight.shadow.intensity=.74;
    this.sky.groundColor.set(0xdac6af);
    this.scene.add(this.backdrop.mesh,this.sky,sunLight,sunLight.target);

    this.rim.position.set(-140, 100, -180);
    this.scene.add(this.rim);

    // Mount world content
    this.worldContentGroup.add(this.terrain.root);
    this.drapedRoadsGroup.visible = false;
    this.worldContentGroup.add(this.drapedRoadsGroup);
    this.worldContentGroup.add(this.chunkManager.root);
    this.worldContentGroup.add(this.traveler.getFootprintsGroup());
    this.worldContentGroup.add(this.traveler.root);
    this.worldContentGroup.add(this.surprises.mesh);

    // Load real DGT elevation grid if available in manifest (never invents synthetic elevation)
    if (manifest.terrainGridUrl) {
      void this.loadMeasuredTerrain(manifest.terrainGridUrl);
    }

    // Mount procedural landmark models (styled mode only). In simple mode the landmarks are
    // their real footprints in the chunks; markers/info panels still work from `position`.
    for (const lm of this.buildingMode === 'styled' ? landmarks.filter(l=>l.buildingIds?.length) : []) {
      const actor = createLandmarkActor(lm, this.projection, this.materials);
      this.worldContentGroup.add(actor.root);
      this.landmarkActors.push(actor);
      this.scheduler.registerActor({
        id: `landmark:${lm.id}`,
        x: actor.x,
        y: actor.y,
        isLandmark: true,
        applyProgress: actor.applyProgress,
      });
    }

    // Build optional debug overlay for walkable pedestrian graph
    if(useWanderPopStore.getState().debugMode)this.buildWalkGraphDebug(walkGraphData);
    this.walkGraphDebugGroup.visible = false;
    this.worldContentGroup.add(this.walkGraphDebugGroup);

    const initialPose = this.routeFollower.getPose();
    useWanderPopStore.getState().setTravelerCoord({
      lon: initialPose.lon,
      lat: initialPose.lat,
      bearingDeg: initialPose.bearingDeg,
    });
  }

  private buildWalkGraphDebug(walkGraph: WalkGraph): void {
    const nodeMap = new Map(walkGraph.nodes.map((n) => [n.id, n]));
    const positions: number[] = [];
    for (const e of walkGraph.edges) {
      const a = nodeMap.get(e.from);
      const b = nodeMap.get(e.to);
      if (!a || !b) continue;
      const pa = this.projection.lonLatToLocal(a.lon, a.lat, 0.45);
      const pb = this.projection.lonLatToLocal(b.lon, b.lat, 0.45);
      positions.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0x2b6cb0 });
    this.walkGraphDebugGroup.add(new THREE.LineSegments(geo, mat));

    const guidedPts: THREE.Vector3[] = [];
    for (const nid of walkGraph.guidedRouteNodeIds) {
      const n = nodeMap.get(nid);
      if (!n) continue;
      const p = this.projection.lonLatToLocal(n.lon, n.lat, 0.7);
      guidedPts.push(new THREE.Vector3(p.x, p.y, p.z));
    }
    if (guidedPts.length > 1) {
      const gGeo = new THREE.BufferGeometry().setFromPoints(guidedPts);
      const gMat = new THREE.LineBasicMaterial({ color: 0xc34a27 });
      this.walkGraphDebugGroup.add(new THREE.Line(gGeo, gMat));
    }
  }

  private tour?:FootTour;
  private renderedView?:FootTour['view'];
  private settleTour=0;
  private driver?:Driver;
  private flight?:BalloonFlight;
  private balloon?:Balloon;
  private airspace?:Airspace;
  private chasePitch=61;
  private guard?:CameraGuard;
  private interior=new THREE.PerspectiveCamera(60,1,.09,4500);
  private flightLens=new THREE.PerspectiveCamera(40,1,2,6000);
  private eyeTarget=new THREE.Vector3();
  private cameraRange(zoom:number){
    const map=this.map!;
    return map.getCanvas().clientHeight*.5/Math.tan(map.getVerticalFieldOfView()*Math.PI/360)/(512*this.modelScale*2**zoom);
  }
  // City data may resolve before MapLibre calls onAdd, or vice versa.
  // Never gate the remaining terrain and tree setup on the map handle.
  private protectCamera(){
    const map=this.map,guard=this.guard;
    if(!map||!guard)return;
    map.transformCameraUpdate=({zoom,pitch,bearing,center})=>{
      if(this.driver||this.tour||this.flight||zoom<16.25){guard.reset();return {}}
      const {x,y}=this.projection.lonLatToLocal(center.lng,center.lat);
      const safe=guard.constrain(x,y,this.cameraRange(zoom),pitch,bearing,map.isMoving()&&!map.isEasing());
      if(safe.blocked)return {center:map.getCenter(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()};
      return safe.pitch===undefined?{}:{pitch:safe.pitch,zoom:zoom+(safe.zoomDelta??0)};
    };
  }
  carAt(clientX:number,clientY:number):CarChoice|undefined{
    if(!this.life||!this.map)return;
    const hit=this.traceScreen(clientX,clientY,true).surprise;
    if(hit?.kind!=='car'||hit.instance===undefined)return;
    const mesh=this.life.root.children[0] as THREE.InstancedMesh;
    const a=mesh.geometry.attributes.outfit,i=hit.instance;
    const matrix=new THREE.Matrix4();
    mesh.getMatrixAt(i,matrix);
    return {x:hit.x,y:hit.y,agent:hit.car?.id,heading:Math.atan2(matrix.elements[1],matrix.elements[0]),
      shape:a.getW(i)-2,color:'#'+new THREE.Color().fromBufferAttribute(a,i).getHexString()};
  }
  startTour(){
    const map=this.map,realm=this.realm,bounds=this.terrain.getInnerBounds(3);
    if(!map||!realm||!bounds||!this.life||!this.guard||this.driver||this.tour||this.flight)return;
    const tour=new FootTour(bounds,this.space,this.life.traffic,
      (x,y)=>realm.walkingGround(x,y)+.17,this.guard);
    const center=map.getCenter(),p=this.projection.lonLatToLocal(center.lng,center.lat);
    const pose=this.routeFollower.getPose(),hero=this.projection.lonLatToLocal(pose.lon,pose.lat);
    const nearby=Math.hypot(hero.x-p.x,hero.y-p.y)<12;
    if(!(nearby&&tour.spawn(hero.x,hero.y,pose.bearingDeg))&&
      !tour.spawn(p.x,p.y,map.getBearing())&&!tour.spawn(hero.x,hero.y,pose.bearingDeg))return;
    this.guard.reset();
    this.traveler.clearFootprints();
    this.tour=tour;
    this.renderedView=undefined;
    return tour;
  }
  tourFrame(dt:number,keys:WalkKeys){
    const t=this.tour,map=this.map;
    if(!t||!map||this.disposed)return;
    const wasMoving=t.velocity!==0;
    const looked=t.advance(dt,keys);
    const {lon,lat}=this.projection.localToLonLat(t.x,t.y);
    const c=map.getCenter(),bearing=t.cameraBearing;
    // Keep streaming, discovery stamps and sun shadows anchored on the walker.
    if(Math.abs(map.getZoom()-20.8)>.001||Math.abs(map.getPitch()-76)>.001||Math.abs(c.lng-lon)+Math.abs(c.lat-lat)>1e-9||
      Math.abs(Math.sin((map.getBearing()-bearing)*Math.PI/360))>.00001)
      map.jumpTo({center:[lon,lat],bearing,pitch:76,zoom:20.8});
    if(looked||wasMoving||t.velocity||keys.left||keys.right||this.renderedView!==t.view)this.settleTour=1;
    this.renderedView=t.view;
    if(this.settleTour>0){
      this.settleTour-=dt;
      map.triggerRepaint();
    }
  }
  endTour(){
    const t=this.tour;
    if(!t)return;
    const {lon,lat}=this.projection.localToLonLat(t.x,t.y);
    this.routeFollower.standAt(lon,lat,t.bearing);
    this.tour=undefined;
    this.guard?.reset();
    const st=useWanderPopStore.getState();
    st.setTravelerCoord({lon,lat,bearingDeg:t.bearing});
    st.completeWalk();
    this.map?.jumpTo({center:[lon,lat],bearing:t.bearing,pitch:52,zoom:19});
    this.map?.triggerRepaint();
  }
  private launchHeight(){
    return (this.realm?.walkingGround(square.x,square.y)??this.terrain.sampleElevationAtLocal(square.x,square.y,true))+.2;
  }
  startFlight(){
    const area=this.airspace;
    if(!area||!this.map||!this.balloon||this.tour||this.driver||this.flight||!area.contains(square.x,square.y))return;
    this.guard?.reset();
    this.flight=new BalloonFlight(area,this.launchHeight(),useWanderPopStore.getState().prefersReducedMotion);
    this.flightFrame(0,()=>false);
    return this.flight;
  }
  flightFrame(dt:number,held:(action:FlightKey)=>boolean){
    const f=this.flight,map=this.map;
    if(!f||!map||this.disposed)return;
    this.chunkManager.visitDetailedGeometry((g,x,y)=>f.area.include(g,x,y));
    const previous=f.z;
    f.advance(dt,held);
    const {lon,lat}=this.projection.localToLonLat(f.x,f.y);
    const center=map.getCenter(),zoom=Math.min(22.35,Math.log2(this.cameraRange(0)/(61*f.rangeFactor)));
    if(Math.abs(center.lng-lon)+Math.abs(center.lat-lat)>1e-9||Math.abs(map.getZoom()-zoom)>.001||
      Math.abs(map.getPitch()-f.pitch)>.01||Math.abs(Math.sin((map.getBearing()-f.cameraBearing)*Math.PI/360))>.00001)
      map.jumpTo({center:[lon,lat],bearing:f.cameraBearing,zoom,pitch:f.pitch});
    // Re-linking after a free orbit can turn just the model while hovering.
    if(previous!==f.z||!dt||this.balloon?.mesh.rotation.z!==-f.bearing*Math.PI/180)map.triggerRepaint();
  }
  endFlight(){
    this.flight=undefined;
    this.guard?.reset();
    const map=this.map;
    if(!map)return;
    // Leave room above the canopy for the two sliders on short screens.
    const {clientHeight:h,clientWidth:w}=map.getCanvas();
    const offset=h<680?(w>h?6:11):0;
    const {lon,lat}=this.projection.localToLonLat(square.x+offset,square.y+.32*offset);
    map.jumpTo({center:[lon,lat],zoom:18.9,pitch:53,bearing:72});
    map.triggerRepaint();
  }
  startDrive(choice?:CarChoice){
    if(this.tour||this.flight)return;
    if(!this.map||!this.life||!this.paving)return;
    const {lng,lat}=this.map.getCenter(),p=this.projection.lonLatToLocal(lng,lat);
    const roads=this.drivingSegments;
    const traffic=this.life.traffic;
    if(choice?.agent!==undefined)traffic.take(choice.agent);
    const driver=new Driver((x,y)=>this.sampleDrivingSurface(x,y),this.space,traffic,roads,choice);
    if(!driver.spawn(choice?.x??p.x,choice?.y??p.y,choice?.heading??(90-this.map.getBearing())*Math.PI/180)){
      traffic.release();return;
    }
    this.guard?.reset();
    this.driver=driver;
    this.chasePitch=61;
    this.life.setDriver(driver);
    return driver;
  }
  endDrive(){
    this.driver=undefined;
    this.life?.setDriver();
    this.life?.traffic.release();
    this.map?.triggerRepaint();
  }
  driveFrame(dt:number,keys:Controls){
    const d=this.driver,map=this.map;
    if(!d||!map||this.disposed)return;
    d.advance(dt,keys);
    this.life?.setDriver(d);
    if(d.cockpit){
      const target=this.projection.localToLonLat(d.x,d.y);
      const bearing=90-d.heading*180/Math.PI;
      if(d.v||map.getZoom()!==20.8||map.getPitch()!==76||Math.abs(Math.sin((map.getBearing()-bearing)*Math.PI/360))>.0001)
        map.jumpTo({center:[target.lon,target.lat],bearing,pitch:76,zoom:20.8});
      map.triggerRepaint();
      return;
    }
    const view=d.camera+d.orbit,dx=Math.cos(view),dy=Math.sin(view);
    const lead=(4.4+Math.max(0,d.v)*.12)*Math.max(0,Math.cos(d.orbit))*d.rangeFactor;
    const target=this.projection.localToLonLat(d.x+dx*lead,d.y+dy*lead);
    const scale=this.cameraRange(0);
    const zoom=Math.min(22.35,Math.log2(scale/((22+Math.abs(d.v)*.23)*d.rangeFactor)));
    const range=scale/2**zoom;
    // Lift above nearby walls when reversing or turning around a blind corner.
    let pitch=72-d.pitch*46*Math.cos(d.orbit);
    for(let i=.75;i<range;i+=.48){
      const x=d.x-dx*i,y=d.y-dy*i;
      if((this.guard&&!this.guard.clear({x,y,z:d.z+1.6}))||this.terrain.sampleElevationAtLocal(x,y,true)>d.z+2.6){
        pitch=Math.min(pitch,Math.asin(Math.min(1,(lead+i-1.6)/range))*180/Math.PI);break;
      }
    }
    pitch=Math.max(Math.asin(lead/range)*180/Math.PI,Math.min(78,pitch));
    this.chasePitch=pitch<this.chasePitch?pitch:this.chasePitch+(pitch-this.chasePitch)*(1-Math.exp(-dt*4));
    const center=map.getCenter(),bearing=90-view*180/Math.PI;
    if(Math.abs(center.lng-target.lon)+Math.abs(center.lat-target.lat)>1e-9||
       Math.abs(map.getZoom()-zoom)>.001||Math.abs(map.getPitch()-this.chasePitch)>.03||
       Math.abs(Math.sin((map.getBearing()-bearing)*Math.PI/360))>.0001)
      map.jumpTo({center:[target.lon,target.lat],bearing,pitch:this.chasePitch,zoom});
  }

  /** Absolute road height in local metres. Paths and off-road points return undefined. */
  sampleDrivingSurface(x:number,y:number){
    const z=this.paving?.(x,y,true);
    if(Number.isFinite(z))return z;
    if(this.realmData?.groundDetails&&panoramaDeck(x,y))return this.terrain.sampleElevationAtLocal(x,y,true)+.068;
    return undefined;
  }

  private buildDrapedRoads(grid:TerrainGrid,grade:boolean): void {
    for (const g of this.drapedRoadGeos) g.dispose();
    this.drapedRoadGeos = [];
    while (this.drapedRoadsGroup.children.length > 0) {
      this.drapedRoadsGroup.remove(this.drapedRoadsGroup.children[0]);
    }

    // The eastern residential streets continue almost to the grid boundary.
    this.clearance=new StreetClearance();
    if(this.realmData)reserveGardenWalks(this.clearance);
    const graph={nodes:[...this.walkGraphData.nodes,...this.extraRoads.nodes],edges:[...this.walkGraphData.edges,...this.extraRoads.edges]};
    this.streetSegments=driveSegments(graph,this.projection,true);
    this.drivingSegments=this.streetSegments.filter(segment=>!segment.pedestrian);
    this.streetTiles=[];
    const connect=grade?makeRoadNetwork(graph,this.projection,roadGrade(grid,this.projection),
      this.realmData?.surfaces??{},this.clearance,alcobacaSidewalks):null;
    this.terrain.loadGrid(grid,this.projection,this.surfaceTileSize);
    const ground=(x:number,y:number)=>this.terrain.sampleElevationAtLocal(x,y,true);
    const {casingVerts,surfaceVerts,pavement,laneCoords,vehicleEnd}=connect?connect(ground):buildDrapedRoadVertices(
      graph,this.projection,(x,y)=>this.terrain.sampleElevationAtLocal(x,y),this.terrain.getInnerBounds(6),
      this.realmData?.surfaces,this.clearance
    );

    if (casingVerts.length > 0) {
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(casingVerts, 3));
      cGeo.computeVertexNormals();

      const cMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#c5a781'),
        roughness: 0.94,
        metalness: 0.0,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: grade?0:-3,
        polygonOffsetUnits: -3,
      });
      for(const tile of surfaceTiles(cGeo,this.surfaceTileSize)) {
        this.drapedRoadGeos.push(tile);
        this.drapedRoadsGroup.add(new THREE.Mesh(tile, cMat));
      }
    }

    if (surfaceVerts.length > 0) {
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(surfaceVerts, 3));
      sGeo.setAttribute('laneCoords',new THREE.BufferAttribute(laneCoords,3));
      this.paving=vehicleEnd?pavingHeight(sGeo.getAttribute('position').array as Float32Array,vehicleEnd):undefined;
      sGeo.setAttribute('paving',new THREE.Float32BufferAttribute(pavement,1));
      sGeo.computeVertexNormals();

      const sMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f6dfbc'),
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      if(this.manifest.terrainGridUrl?.endsWith('/urban_grid.json')) this.materials.shadeRoad(sMat);
      for(const tile of surfaceTiles(sGeo,this.surfaceTileSize)) {
        this.drapedRoadGeos.push(tile);
        const surface=new THREE.Mesh(tile,sMat);
        this.streetTiles.push(surface);
        surface.receiveShadow=true;
        this.drapedRoadsGroup.add(surface);
      }
    }
  }

  private async loadInlays(){
    try{
      const response=await fetch('/city-data/alcobaca/ground34.bin');
      if(!response.ok)throw new Error(response.statusText);
      const data=new Uint16Array(await response.arrayBuffer());
      if(this.disposed)return;
      const geo=groundInlays(data,(x,y)=>this.terrain.sampleElevationAtLocal(x,y,true));
      const mat=this.materials.groundInlayMaterial();
      for(const tile of surfaceTiles(geo,this.touch?this.surfaceTileSize:384)){
        this.drapedRoadGeos.push(tile);
        const mesh=new THREE.Mesh(tile,mat);
        mesh.receiveShadow=true;
        this.drapedRoadsGroup.add(mesh);
      }
      this.map?.triggerRepaint();
    }catch(error){console.warn('Terrain inlays unavailable',error)}
  }

  private async loadMeasuredTerrain(url: string): Promise<void> {
    try {
      const urban=url.endsWith('/urban_grid.json');
      const [res,extra,overview,realm,data,details] = await Promise.all([
        fetch(url),
        urban ? fetch('/city-data/alcobaca/extra_roads.json').then(r=>r.json()).catch(()=>null) : null,
        urban && this.buildingMode==='houses' ? fetch('/city-data/alcobaca/overview.json').then(r=>r.json()).catch(()=>null) : null,
        urban ? fetch('/city-data/alcobaca/realm.json').then(r=>r.json()).catch(()=>null) : null,
        urban ? fetch('/city-data/alcobaca/groves.json').then(r=>r.json()).catch(()=>[]) : [],
        urban && this.manifest.cityId==='alcobaca' ? fetch('/city-data/alcobaca/ground34.json').then(r=>r.json()).catch(()=>null) : null,
      ]);
      if(extra) this.extraRoads=extra;
      if (!res.ok) return;
      const grid = TerrainGridSchema.parse(await res.json());
      if(this.disposed) return;
      if(urban&&this.manifest.cityId==='alcobaca'){
        gradeArcade(grid);
        gradeWestFront(grid);
        gradeCourts(grid);
      }

      if(urban) this.materials.addGroundShade();
      if(realm&&details)realm.groundDetails={...details,pedro:true,cars:[...panoramaParking(details.cars),...pedroCars]};
      this.realmData=realm;
      this.terrainLod.setHasMeasuredDgtTerrain(true);
      this.buildDrapedRoads(grid,urban&&this.manifest.cityId==='alcobaca');
      if(overview) {
        if(this.manifest.cityId==='alcobaca')fitOverview(overview);
        this.space.buildings(overview);
        if(this.manifest.cityId==='alcobaca'){
          const ground=(x:number,y:number)=>this.terrain.sampleElevationAtLocal(x,y,true);
          this.guard=new CameraGuard(overview,ground);
          const bounds=this.terrain.getInnerBounds(0);
          if(bounds){
            this.airspace=new Airspace(overview,ground,bounds);
            this.balloon=new Balloon(this.materials.getTravelerMaterial(),()=>{if(!this.disposed)this.map?.triggerRepaint()});
            this.worldContentGroup.add(this.balloon.mesh);
          }
          this.protectCamera();
        }
        this.chunkManager.setOverview(overview);
        {
          const trees=streetObstacles(this.space,this.clearance,this.projection,data);
          this.groves=new Groves(trees,(x,y)=>this.terrain.sampleElevationAtLocal(x,y),this.touch?150:300);
          this.hintTrees=trees;
          this.hints?.setTrees(trees,(x,y)=>this.terrain.sampleElevationAtLocal(x,y));
          this.chunkManager.root.add(this.groves.root);
          this.map?.triggerRepaint();
        }
      }
      if(details){
        if(this.touch)this.deferredInlays=true;
        else void this.loadInlays();
      }
      this.chunkManager.regroundTrees((x,y)=>this.terrain.sampleElevationAtLocal(x,y),this.clearance);
      for (const lm of this.landmarkActors) {
        lm.root.position.z = this.terrain.sampleElevationAtLocal(lm.x, lm.y);
      }
      this.map?.triggerRepaint();
    } catch (err) {
      console.warn('[CityWorld] Optional DGT terrain grid unavailable:', err);
    }
  }

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext): void {
    this.map = map;
    this.protectCamera();
    if(this.manifest.cityId==='alcobaca'&&this.buildingMode==='houses'){
      this.hints=new ObjectHints(map.getContainer(),t=>{
        if(t.kind==='balloon')this.callbacks.onBalloon?.();
        else if(t.kind==='place')this.callbacks.onPlace?.(t.key.slice(4));
        else if(t.kind==='house'){
          this.houseMaterial?.userData.motion.set(0,0,0,hash01(t.key));
          this.surprises.cue('house');
          map.triggerRepaint();
        }else{
          this.play(t.kind,t.x,t.y);
          this.surprises.car=t.car;
        }
      },(x,y)=>this.hintAt(x,y),this.callbacks.onDiscovery);
      this.hints.setTrees(this.hintTrees,(x,y)=>this.terrain.sampleElevationAtLocal(x,y));
    }
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: !this.touch,
    });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled=!this.touch;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure=1.08;

    // Detect actual GPU / ANGLE renderer string for profiling reports
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const raw = ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
      if (typeof raw === 'string' && raw.length > 0) {
        this.gpuRenderer = raw;
      }
    } catch {
      // Non-fatal fallback
    }
    useWanderPopStore.getState().updateMetrics({ gpuRenderer: this.gpuRenderer });

    // Expose reproducible benchmark controls in ?debug=true
    if (useWanderPopStore.getState().debugMode) {
      (window as unknown as Record<string, unknown>).__wanderpopBench = {
        trafficStats:()=>({...this.life?.traffic.stats(),waypoints:this.routeFollower.getWaypoints().length}),
        houseStats: () => this.chunkManager.getHouseStats(),
        detailStats: () => this.chunkManager.getDetailStats(),
        setPose: (
          lon: number,
          lat: number,
          zoom: number,
          pitch: number,
          bearing: number
        ) => {
          map.jumpTo({ center: [lon, lat], zoom, pitch, bearing });
          map.triggerRepaint();
        },
        setFlags: (opts: {
          masks?: boolean;
          terrain?: boolean;
          bench?: boolean;
        }) => {
          const st = useWanderPopStore.getState();
          if (opts.masks !== undefined) st.setSharedMasksEnabled(opts.masks);
          if (opts.terrain !== undefined) st.setTerrainEnabled(opts.terrain);
          if (opts.bench !== undefined) st.setContinuousBenchmark(opts.bench);
          map.triggerRepaint();
        },
        openLandmark: (landmarkId: string) => {
          const lm = useWanderPopStore
            .getState()
            .landmarks.find((l) => l.id === landmarkId);
          if (!lm) return false;
          this.openLandmarkImmediate(lm.id);
          if (lm.cameraFocus) {
            map.jumpTo({
              center: [lm.cameraFocus.center.lon, lm.cameraFocus.center.lat],
              zoom: lm.cameraFocus.zoom,
              pitch: lm.cameraFocus.pitch,
              bearing: lm.cameraFocus.bearing,
            });
          }
          useWanderPopStore.getState().openLandmarkPanel(lm.id);
          map.triggerRepaint();
          return true;
        },
        demoStreet: () => {
          useWanderPopStore.getState().setWalkSpeedMultiplier(1);
          const pose = this.startDemoStreet();
          map.jumpTo({
            center: [pose.lon, pose.lat],
            zoom: 19.25,
            pitch: 65,
            bearing: pose.bearingDeg - 24,
          });
          useWanderPopStore.getState().setCameraFollowsTraveler(true);
          useWanderPopStore.getState().startWalk('demo');
          map.triggerRepaint();
          return pose;
        },
        inspectPrototypeHouse: async (progress?: number) => {
          const coord = await this.inspectPrototypeHouse(progress);
          if (coord) {
            const st = useWanderPopStore.getState();
            st.setJourneyState('CITY_WALK');
            st.setCameraFollowsTraveler(false);
            st.pauseWalk('inspect');
            map.jumpTo({
              center: [coord.lon, coord.lat],
              zoom: 19.85,
              pitch: 62,
              bearing: -38,
            });
            map.triggerRepaint();
          }
          return coord;
        },
        getMetrics: () => useWanderPopStore.getState().metrics,
      };
    }
  }

  onRemove(): void {
    const w = window as unknown as Record<string, unknown>;
    if (w.__wanderpopBench) delete w.__wanderpopBench;
    if(this.map&&this.guard)this.map.transformCameraUpdate=null;
    this.disposed=true;
    this.balloon?.dispose();
    this.storyNave?.geometry.dispose();
    this.storyNave?.material.dispose();
    this.terrain.dispose();
    const roadMats=new Set(this.drapedRoadsGroup.children.map(obj=>(obj as THREE.Mesh<THREE.BufferGeometry,THREE.Material>).material));
    for(const material of roadMats) material.dispose();
    if(this.houseMaterial) for(const t of Object.values(this.houseMaterial.userData.masks) as THREE.Texture[]) t.dispose();
    for (const g of this.drapedRoadGeos) g.dispose();
    this.drapedRoadGeos = [];
    this.chunkManager.disposeAll();
    this.realm?.dispose();
    this.life?.dispose();
    this.traveler.dispose();
    this.backdrop.dispose();
    this.surprises.dispose();
    this.hints?.dispose();
    this.square?.geometry.dispose();
    this.groves?.dispose();
    this.keyLight.shadow.dispose();
    this.houseMaterial?.userData.depth?.dispose();
    this.houseMaterial?.dispose();
    for (const lm of this.landmarkActors) lm.dispose();
    for(const obj of this.walkGraphDebugGroup.children) {
      if(obj instanceof THREE.Line) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    }
    this.renderer?.dispose();
    this.materials.dispose();
    this.renderer = null;
    this.map = null;
  }

  /**
   * Reliable Replay: unbakes all static chunks, resets logical unfold state,
   * resets traveler to entry street, and re-triggers the introductory reveal wave.
   */
  replayUnfold(): void {
    this.chunkManager.unbakeAllChunks();
    this.unfoldStore.resetAllForReplay();
    this.queueReveal();
    this.traveler.clearFootprints();
    this.routeFollower.setGuidedRoute();
    for (const lm of this.landmarkActors) {
      lm.applyProgress(0, false);
    }
    for (const b of this.chunkManager.getAllLoadedBuildings()) {
      const actor = this.chunkManager.findBuildingActor(b.id);
      actor?.applyProgress(0, false);
    }
    const pose = this.routeFollower.getPose();
    useWanderPopStore.getState().setTravelerCoord({
      lon: pose.lon,
      lat: pose.lat,
      bearingDeg: pose.bearingDeg,
    });
    useWanderPopStore.getState().setRouteProgress(pose.progress);
    this.map?.triggerRepaint();
  }

  /**
   * Restarts only the pedestrian walk from waypoint 1 (preserving all already unfolded buildings).
   */
  restartWalkOnly(): { lon: number; lat: number; bearingDeg: number } {
    this.traveler.clearFootprints();
    this.routeFollower.setGuidedRoute();
    const pose = this.routeFollower.getPose();
    useWanderPopStore.getState().setTravelerCoord({
      lon: pose.lon,
      lat: pose.lat,
      bearingDeg: pose.bearingDeg,
    });
    useWanderPopStore.getState().setRouteProgress(0);
    this.map?.triggerRepaint();
    return {
      lon: pose.lon,
      lat: pose.lat,
      bearingDeg: pose.bearingDeg,
    };
  }

  /**
   * Repeatable Phase 10.2 street demonstration: resets unfold state, places traveler at
   * entry street, pre-opens buildings behind, and queues visible buildings ahead.
   */
  startDemoStreet(): { lon: number; lat: number; bearingDeg: number } {
    this.replayUnfold();
    const pose = this.routeFollower.getPose();
    const travLocal = this.projection.lonLatToLocal(pose.lon, pose.lat, 0);
    this.chunkManager.updateStreaming(pose.lon, pose.lat);
    this.scheduler.preOpenBehindStart(
      travLocal.x,
      travLocal.y,
      pose.bearingDeg,
      34
    );
    this.scheduler.triggerIntroReveal(
      travLocal.x,
      travLocal.y,
      pose.bearingDeg,
      8
    );
    this.introRevealTriggered = true;
    return {
      lon: pose.lon,
      lat: pose.lat,
      bearingDeg: pose.bearingDeg,
    };
  }

  private isLocalPointInView(x: number, y: number): boolean {
    if (!this.hasProjMatrix) return true;
    const z = this.terrain.sampleElevationAtLocal(x, y);
    // worldContentGroup applies rotation.x = -PI/2 -> Three.js (x, z, -y)
    const v = this.tmpViewVec.set(x, z, -y, 1).applyMatrix4(this.lastProjMatrix);
    if (v.w <= 0.001) return false;
    const ndcX = v.x / v.w;
    const ndcY = v.y / v.w;
    return Math.abs(ndcX) <= 0.92 && Math.abs(ndcY) <= 0.92;
  }

  async inspectPrototypeHouse(
    stageProgress?: number
  ): Promise<{ lon: number; lat: number } | null> {
    await this.chunkManager.ensureChunkLoaded('c_-3_-1');
    this.chunkManager.unbakeChunkById('c_-3_-1');
    const actor = this.chunkManager.findBuildingActor(ARTISAN_PROTOTYPE_OSM_ID);
    if (!actor) {
      const rec=this.chunkManager.getAllLoadedBuildings().find(b=>b.id===ARTISAN_PROTOTYPE_OSM_ID);
      if(!rec || !this.houseMaterial) return null;
      this.houseMaterial.userData.motion.set(stageProgress??0,0,0,hash01(rec.id));
      return {lon:rec.centroid[0],lat:rec.centroid[1]};
    }

    if (typeof stageProgress === 'number') {
      this.scheduler.setActorProgressStatic(ARTISAN_PROTOTYPE_OSM_ID, stageProgress);
    } else {
      this.scheduler.restartSingleActorUnfold(ARTISAN_PROTOTYPE_OSM_ID);
    }
    this.map?.triggerRepaint();
    return {
      lon: actor.record.centroid[0],
      lat: actor.record.centroid[1],
    };
  }

  /**
   * Immediately unfold a landmark (and its immediate nearby context) when inspected directly.
   */
  openLandmarkImmediate(landmarkId: string): void {
    const key = `landmark:${landmarkId}`;
    this.unfoldStore.markOpenImmediate(key);
    const actor = this.landmarkActors.find((a) => a.record.id === landmarkId);
    if (actor) {
      actor.applyProgress(1, true);
      this.chunkManager.updateStreaming(
        actor.record.position.lon,
        actor.record.position.lat
      );
      this.scheduler.triggerIntroReveal(actor.x, actor.y, 0, 8);
    }
    this.map?.triggerRepaint();
  }

  walkToLonLat(lon: number, lat: number): boolean {
    const ok = this.routeFollower.walkToLonLat(lon, lat);
    if (ok) {
      useWanderPopStore.getState().setWalkMode('free');
      useWanderPopStore.getState().startWalk('free');
      this.map?.triggerRepaint();
    }
    return ok;
  }

  /** Loads the Houdini house library + shared masks, then rebuilds loaded chunks with houses. */
  private async initHouses(landmarks: LandmarkRecord[]): Promise<void> {
    try {
      const [cfgRes, roofs, profiles, fronts, library] = await Promise.all([
        fetch('/models/houses/wanderpop_materials.json').then((r) => r.json() as Promise<HouseMaterialsJson>),
        this.manifest.cityId==='alcobaca' ? fetch('/city-data/alcobaca/roof_planes.json').then(r=>r.json()).catch(()=>undefined) : undefined,
        this.manifest.cityId==='alcobaca' ? fetch('/city-data/alcobaca/profiles.json').then(r=>r.json()).catch(()=>undefined) : undefined,
        this.manifest.cityId==='alcobaca' ? fetch('/city-data/alcobaca/frontages.json').then(r=>r.json()).catch(()=>undefined) : undefined,
        HouseLibrary.load(() => {this.chunkManager.refreshHouseDetail();this.map?.triggerRepaint()}),
      ]);
      if(this.disposed) return;
      const material = createHouseMaterial(cfgRes, loadHouseMasks());
      this.houseMaterial = material;
      const segs: Array<[{ x: number; y: number }, { x: number; y: number }]> = [];
      const nodes = new Map(this.walkGraphData.nodes.map((n) => [n.id, this.projection.lonLatToLocal(n.lon, n.lat, 0)]));
      for (const e of this.walkGraphData.edges) {
        const a = nodes.get(e.from);
        const b = nodes.get(e.to);
        if (a && b) segs.push([{ x: a.x, y: a.y }, { x: b.x, y: b.y }]);
      }
      const streets = new StreetIndex(segs);
      const excludeIds = new Set<string>();
      for (const lm of landmarks) for (const id of lm.buildingIds ?? []) excludeIds.add(id);
      let styles: StyleIndex | undefined;
      try {
        if(this.manifest.cityId==='alcobaca') {
          const r = await fetch('/city-data/alcobaca/house_styles.json');
          if (r.ok) styles = StyleIndex.fromJson(await r.json(), this.projection);
        }
      } catch {
        // optional: palette fallback
      }
      if(this.disposed) return;
      this.chunkManager.setHouseKit({ library, material, nearestStreet: (x, y) => streets.nearest(x, y), excludeIds, styles, roofs, profiles, fronts, materials:this.materials });
      this.map?.triggerRepaint();
    } catch (err) {
      console.warn('[houses] library unavailable, keeping exact blocks', err);
    }
  }

  getHouseStats(): { houses: number; blocks: number; chunks: number } {
    return this.chunkManager.getHouseStats();
  }

  streetTarget:{lon:number;lat:number}|null=null;
  // Hover and clicks use the same surfaces. Tracing must never start a walk,
  // change selection or play audio.
  private traceScreen(clientX:number,clientY:number,interactive:boolean){
    const canvas = this.map!.getCanvas();
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);

    const invProj = this.lastProjMatrix.clone().invert();
    const near = new THREE.Vector4(ndcX, ndcY, -1, 1).applyMatrix4(invProj);
    const far = new THREE.Vector4(ndcX, ndcY, 1, 1).applyMatrix4(invProj);
    near.divideScalar(near.w);
    far.divideScalar(far.w);

    const origin = new THREE.Vector3(near.x, near.y, near.z);
    const dir = new THREE.Vector3(
      far.x - near.x,
      far.y - near.y,
      far.z - near.z
    ).normalize();
    this.raycaster.set(origin, dir);

    const terrainHit=this.terrain.root.visible ? this.raycaster.intersectObjects(this.terrain.root.children.filter(o=>o.visible))[0] : undefined;
    const hits = this.raycaster.intersectObjects(
      this.chunkManager.root.children,
      true
    ).filter(hit=>hit.object.visible && hit.object.parent?.visible!==false);
    const balloon=interactive&&this.balloon?.hit(this.raycaster,Math.min(hits[0]?.distance??Infinity,terrainHit?.distance??Infinity));
    const surprise=!balloon&&interactive&&this.manifest.cityId==='alcobaca'&&this.realm?.root.visible
      ? this.traceSurprise(hits,terrainHit) : undefined;
    return {hits,terrainHit,surprise,balloon};
  }

  private traceSurprise(hits:THREE.Intersection[],terrainHit?:THREE.Intersection){
    const trigger=(kind:Surprise,x?:number,y?:number,car?:{id:number;x:number;y:number},instance?:number)=>({kind,x,y,car,instance});
    const closest=hits[0];
    const limit=Math.min(terrainHit?.distance??Infinity,closest?.distance??Infinity);
    if(closest&&closest.distance<=limit&&closest.instanceId!==undefined&&closest.object.parent===this.groves?.root){
      const mat=new THREE.Matrix4();
      (closest.object as THREE.InstancedMesh).getMatrixAt(closest.instanceId,mat);
      const p=new THREE.Vector3().setFromMatrixPosition(mat);
      return trigger('leaves',p.x,p.y);
    }
    const cars=this.life?.root.children[0] as THREE.InstancedMesh|undefined;
    if(cars&&this.life?.root.visible){
      cars.computeBoundingSphere();
      const hit=this.raycaster.intersectObject(cars)[0];
      if(hit&&hit.distance<=limit&&hit.instanceId!==undefined){
        const mat=new THREE.Matrix4();cars.getMatrixAt(hit.instanceId,mat);
        const p=new THREE.Vector3().setFromMatrixPosition(mat);
        return trigger('car',p.x,p.y,this.life.carSources[hit.instanceId],hit.instanceId);
      }
    }
    const prop=this.raycaster.intersectObject(this.realm!.root,true)[0];
    const contact=prop&&prop.distance<=limit?prop:terrainHit;
    if(contact&&contact.distance<=limit+.2){
      const p=this.worldContentGroup.worldToLocal(contact.point.clone());
      const k=atPoint(p.x,p.y);
      if(k==='tennis')return trigger(k,p.x,p.y);
      if(Math.hypot(p.x-303,p.y-385)<5)return trigger('water',303,385);
      if(Math.hypot(p.x-244.1,p.y-342)<4.4)return trigger('water',244.1,342);
      if(k)return trigger(k);
    }
  }

  private streetUnderRay(hits:THREE.Intersection[],terrainHit?:THREE.Intersection){
    if(!this.drapedRoadsGroup.visible)return '';
    const road=this.raycaster.intersectObjects(this.streetTiles,false)[0];
    if(!road||road.distance>Math.min(hits[0]?.distance??Infinity,terrainHit?.distance??Infinity)+.35)return '';
    const point=this.worldContentGroup.worldToLocal(road.point);
    const roads=this.sampleDrivingSurface(point.x,point.y)!==undefined?this.drivingSegments:this.streetSegments;
    return streetLabel(streetAt(roads,point.x,point.y),useWanderPopStore.getState().locale==='en');
  }

  drivingStreetAt(x:number,y:number){
    if(!this.map||!this.hasProjMatrix)return '';
    const {hits,terrainHit}=this.traceScreen(x,y,false);
    return this.streetUnderRay(hits,terrainHit);
  }

  private hintAt(x:number,y:number){
    const detailed=this.map!.getZoom()>=16.25;
    const {hits,terrainHit,surprise,balloon}=this.traceScreen(x,y,detailed);
    if(!detailed){
      const name=this.streetUnderRay(hits,terrainHit);
      return name?{street:true as const,name}:undefined;
    }
    if(balloon)return 'balloon' as const;
    if(surprise)return surprise.kind;
    for(const hit of hits){
      if(terrainHit&&terrainHit.distance+.2<hit.distance)break;
      const rec=buildingAtHit(hit);
      if(rec)return rec.id==='osm_way_1120306742'?'bells' as const:placeForBuilding(rec.id)??'house' as const;
    }
    const name=this.streetUnderRay(hits,terrainHit);
    if(name)return {street:true as const,name};
    const park=terrainHit&&openSpace(this.worldContentGroup.worldToLocal(terrainHit.point.clone()));
    if(park)return placeByKey(park);
  }

  pickBuildingAtScreen(clientX: number, clientY: number,play=false): BuildingRecord | null {
    this.played=false;
    if (!this.map) return null;
    const {hits,terrainHit,surprise,balloon}=this.traceScreen(clientX,clientY,play);
    if(balloon){
      this.played=true;
      this.callbacks.onBalloon?.();
      return null;
    }
    if(terrainHit) {
      const point=this.worldContentGroup.worldToLocal(terrainHit.point.clone());
      this.streetTarget=this.projection.localToLonLat(point.x,point.y);
    } else this.streetTarget=null;
    if(surprise){
      this.play(surprise.kind,surprise.x,surprise.y);
      this.surprises.car=surprise.car;
      this.played=true;
      return null;
    }
    for (const hit of hits) {
      if(terrainHit && terrainHit.distance+0.2<hit.distance) break;
      // Simple mode: one merged mesh per chunk; the triangle's buildingIndex names the building
      if (hit.object.userData.simpleRecords) {
        const rec=buildingAtHit(hit);
        if (rec) {
          if(play&&rec.id==='osm_way_1120306742'){this.play('bells');this.played=true;return null}
          if(play&&this.hints){
            const place=placeForBuilding(rec.id);
            if(place){this.callbacks.onPlace?.(place.key);this.played=true;return null}
            this.surprises.cue('house');
          }
          const motion=this.houseMaterial?.userData.motion as THREE.Vector4|undefined;
          motion?.set(0,0,0,hash01(rec.id));
          this.map.triggerRepaint();
          this.callbacks.onBuildingPicked?.(rec);
          return rec;
        }
        continue;
      }
      const bid = hit.object.userData.buildingId as string | undefined;
      if (bid) {
        const actor = this.chunkManager.findBuildingActor(bid);
        if (actor) {
          this.callbacks.onBuildingPicked?.(actor.record);
          return actor.record;
        }
      }
      // If hit a baked chunk mesh, find nearest building in that chunk
      const cid = hit.object.userData.chunkId as string | undefined;
      if (cid) {
        const candidates = this.chunkManager
          .getAllLoadedBuildings()
          .filter((b) => b.chunkId === cid);
        if (candidates.length > 0) {
          // Hit point is in Three.js Y-up; map back to local (x=hit.x, y=-hit.z)
          const hx = hit.point.x;
          const hy = -hit.point.z;
          let best = candidates[0];
          let bestD = Infinity;
          for (const b of candidates) {
            const lp = this.projection.lonLatToLocal(b.centroid[0], b.centroid[1], 0);
            const d = Math.hypot(lp.x - hx, lp.y - hy);
            if (d < bestD) {
              bestD = d;
              best = b;
            }
          }
          this.callbacks.onBuildingPicked?.(best);
          return best;
        }
      }
    }
    const park=play&&terrainHit&&openSpace(this.worldContentGroup.worldToLocal(terrainHit.point.clone()));
    if(park){
      this.callbacks.onPlace?.(park);this.played=true;
    }
    return null;
  }

  private indoor?:{scene:THREE.Scene;camera:THREE.PerspectiveCamera};
  showInterior(view?:{scene:THREE.Scene;camera:THREE.PerspectiveCamera}){
    this.indoor=view;
    this.hints?.clear();
    this.lastFrameMs=performance.now();
    this.map?.triggerRepaint();
  }
  paintInterior(){if(this.indoor)this.map?.triggerRepaint()}

  render(_gl: WebGLRenderingContext, options: CustomRenderMethodInput): void {
    if (!this.renderer || !this.map) return;
    if(this.indoor){
      this.renderer.resetState();
      this.renderer.setViewport(0,0,_gl.drawingBufferWidth,_gl.drawingBufferHeight);
      this.renderer.clear(true,true,true);
      this.renderer.render(this.indoor.scene,this.indoor.camera);
      return;
    }

    const renderStart = performance.now();
    const rawDtMs = renderStart - this.lastFrameMs;
    const dtSec = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    this.lastFrameMs = renderStart;

    const store = useWanderPopStore.getState();
    const zoom = this.map.getZoom();
    // Let the regional map open without downloading urban artwork. Start
    // during the approach, before roads and detailed buildings are visible.
    if(zoom>=12){
      if(this.deferredHouses){
        void this.initHouses(this.deferredHouses);
        this.deferredHouses=undefined;
      }
      if(this.deferredInlays){
        this.deferredInlays=false;
        void this.loadInlays();
      }
    }
    const pitch = this.map.getPitch();
    const tour=this.tour;
    const flight=this.flight;

    // Skip the depth pass outside the macro views.
    this.renderer.shadowMap.autoUpdate=zoom>16.9;
    this.materials.setSharedMasksEnabled(store.sharedMasksEnabled);
    this.walkGraphDebugGroup.visible = store.debugMode && store.showWalkGraphDebug;
    const lodInfo = this.terrainLod.update(
      zoom,
      store.journeyState === 'LANDMARK_FOCUS'
    );
    this.terrain.updateLod(zoom, lodInfo.band, store.terrainEnabled);
    this.drapedRoadsGroup.visible = this.terrain.root.visible && zoom>=14.4;

    const delta=this.desiredHour-this.hour;
    this.hour+=store.prefersReducedMotion||Math.abs(delta)<.012 ? delta : delta*(1-Math.exp(-dtSec*7));
    if(this.hour!==this.desiredHour)this.map.triggerRepaint();
    const night=THREE.MathUtils.smoothstep(this.hour,18,21.1);
    const arc=THREE.MathUtils.clamp((this.hour-6)/14,0,1)*Math.PI;
    const elevation=Math.sin(arc);
    const warmth=(1.-elevation)*(1.-night);
    this.materials.evening.value=night;
    this.sky.color.set(0xd7e9ff).lerp(new THREE.Color(0x88aaff),night);
    this.sky.groundColor.set(0xe7c5aa).lerp(new THREE.Color(0x64558b),night);
    const overcast=THREE.MathUtils.smoothstep(this.backdrop.uniforms.cover.value,.56,1);
    this.sky.intensity=1.38-.63*night-.16*warmth+.23*overcast;
    this.keyLight.color.set(0xffedd2).lerp(new THREE.Color(0xff8739),warmth).lerp(new THREE.Color(0xa6bcff),night);
    this.keyLight.intensity=(2.12+.67*elevation)*(1.-.83*night)*(1.-.34*overcast);
    this.rim.color.set(0xc9e3ff).lerp(new THREE.Color(0xffc597),warmth).lerp(new THREE.Color(0x92baff),night);
    this.rim.intensity=.46+.22*warmth-.23*night;
    const skipReveal=!!this.driver||!!tour||store.prefersReducedMotion;
    if(this.houseMaterial){
      this.houseMaterial.userData.evening.value=night;
      const bearing=THREE.MathUtils.degToRad(this.map.getBearing());
      this.houseMaterial.userData.away.value.set(Math.sin(bearing),Math.cos(bearing));
      this.chunkManager.advanceReveal(dtSec,skipReveal);
    }
    const motion=this.houseMaterial?.userData.motion as THREE.Vector4 | undefined;
    if(motion) {
      if(!this.introRevealTriggered && zoom>=HOUSE_REVEAL_ZOOM && this.chunkManager.getLoadedChunkCount()>0) {
        motion.set(0,0,0,-1);
        this.introRevealTriggered=true;
        const start=this.revealCenter??this.routeFollower.getPose();
        this.revealCenter=undefined;
        const point=this.projection.lonLatToLocal(start.lon,start.lat,0);
        motion.y=point.x;
        motion.z=point.y;
      }
      motion.x=skipReveal ? 10 : motion.x+dtSec;
      if(motion.x<(motion.w<0 ? 4.36 : 2.05)) this.map.triggerRepaint();
    }
    if(this.groves)this.groves.root.visible=zoom>15.45;
    if(zoom>=17 && !this.square && this.houseMaterial && this.manifest.cityId==='alcobaca' && this.terrain.hasMeasuredTerrain()){
      this.square=squareDetails(this.houseMaterial,(x,y)=>this.terrain.sampleElevationAtLocal(x,y),this.clearance);
      this.worldContentGroup.add(this.square);
    }
    if(this.square)this.square.visible=zoom>=17 && this.terrain.root.visible;
    if(this.balloon){
      const onMap=zoom>=16.25||(this.showHints&&this.drapedRoadsGroup.visible);
      if(flight||(!tour&&!this.driver&&onMap&&this.terrain.root.visible&&!this.storyNave?.visible))
        this.balloon.update(this.launchHeight(),flight);
      else this.balloon.mesh.visible=false;
    }
    this.chunkManager.root.visible=zoom>=14;
    // 1. Stream chunks when zooming into city approach (zoom >= 13.4)
    if(zoom<13.4){if(this.realm)this.realm.root.visible=false;if(this.life)this.life.root.visible=false}
    let streetFocus: {x:number;y:number}|undefined;
    if (zoom >= 13.4) {
      const center = this.map.getCenter();
      const focus=this.projection.lonLatToLocal(center.lng,center.lat,0);
      // Snap the light in map space to stabilize sub-pixel shadow edges.
      const lx=Math.round(focus.x*6)/6,lz=-Math.round(focus.y*6)/6;
      this.keyLight.target.position.set(lx,0,lz);
      this.keyLight.position.set(lx+249*Math.cos(arc),65+166*elevation,lz+108+66*elevation);
      if(this.realmData && !this.realm && zoom>=15 && this.buildingMode==='houses'){
        const ground=(x:number,y:number)=>this.terrain.sampleElevationAtLocal(x,y,true);
        this.realm=new PublicRealm(this.realmData,ground,this.clearance,this.materials.evening,this.space,this.paving);
        this.life=new StreetLife(this.realmData,(x,y)=>this.realm?.walkingGround(x,y)??ground(x,y),this.space,
          (x,y)=>this.sampleDrivingSurface(x,y)??(this.realm?.walkingGround(x,y)??ground(x,y))+.17,ground,(x,y)=>this.sampleDrivingSurface(x,y)!==undefined);
        this.routeFollower.setNavigation(path=>this.space.guide(path,this.projection));
        this.worldContentGroup.add(this.realm.root,this.life.root);
      }
      if(this.realm){
        this.realm.root.visible=zoom>=15 && this.terrain.root.visible;
        if(motion)this.realm.reveal.copy(motion);
      }
      if(this.life){
        this.life.root.visible=zoom>15.85 && this.terrain.root.visible;
        const animate=(!!this.driver||this.ambient&&!store.prefersReducedMotion)&&!document.hidden;
        if(this.life.root.visible){
          streetFocus=focus;
          this.life.traffic.advance(animate?(this.driver?Math.min(.15,rawDtMs/1000):dtSec):0);
          // Keep the simulation ticking even when the next car is still off screen.
          if(animate)this.map.triggerRepaint();
        }
      }
      this.keyLight.shadow.intensity=(.87-.26*overcast)*THREE.MathUtils.smoothstep(zoom,16.9,18);
      this.worldContentGroup.position.y=flight?-(flight.z+5.6):-(tour?.z??this.driver?.z??this.terrain.sampleElevationAtLocal(focus.x,focus.y));
      this.chunkManager.updateStreaming(center.lng, center.lat,zoom);
    }

    // 2. Advance traveler along pedestrian graph at 1.4 m/s * walkSpeedMultiplier
    const activelyWalking = !tour&&!flight&&
      store.journeyState === 'CITY_WALK' && store.routeStatus === 'WALKING';
    const traffic=this.life?.traffic;
    const prev=traffic?.traveler;
    const moving=tour?tour.velocity!==0:activelyWalking&&(!prev||traffic!.canWalk(prev.x,prev.y,prev.dx,prev.dy));
    const pose = tour ? {
      ...this.projection.localToLonLat(tour.x,tour.y),bearingDeg:tour.bearing,
      atEnd:false,distanceM:tour.distance,totalLengthM:0,progress:0,waypointIndex:0,totalWaypoints:0
    } : this.routeFollower.step(dtSec,moving,store.walkSpeedMultiplier);

    const travLocal = tour?{x:tour.x,y:tour.y}:this.projection.lonLatToLocal(pose.lon, pose.lat, 0);
    if(traffic){
      if(!tour)[travLocal.x,travLocal.y]=this.space.nearest(travLocal.x,travLocal.y);
      const bearing=pose.bearingDeg*Math.PI/180;
      traffic.traveler=!flight&&zoom>=16&&store.journeyState==='CITY_WALK'?
        {x:travLocal.x,y:travLocal.y,dx:Math.sin(bearing),dy:Math.cos(bearing),id:-1,car:false,v:tour?.velocity??(moving?1.4:0)}:undefined;
    }
    const travGroundZ = tour?.z??this.realm?.walkingGround(travLocal.x,travLocal.y)??this.terrain.sampleElevationAtLocal(
      travLocal.x,
      travLocal.y
    );
    const travelerScale = computeTravelerVisibility(
      zoom,
      store.journeyState
    ).traveler3dScale;
    this.traveler.update(
      travLocal.x,
      travLocal.y,
      pose.bearingDeg,
      moving && !pose.atEnd,
      dtSec,
      flight?0:travelerScale,
      tour?tour.velocity/1.5:store.walkSpeedMultiplier,
      travGroundZ + (!tour&&this.drapedRoadsGroup.visible ? .19 : 0),
      zoom,store.prefersReducedMotion,!!tour
    );
    if(tour?.view==='eyes')this.traveler.root.visible=false;

    // 3. Introductory city-reveal sequence when regional-to-city transition reaches oblique city scale
    if (
      this.buildingMode === 'styled' &&
      !this.introRevealTriggered &&
      zoom >= 15.6 &&
      pitch >= 40 &&
      this.chunkManager.getLoadedChunkCount() > 0
    ) {
      // Buildings strictly behind traveler start already built; controlled wave of 8 buildings ahead unfolds visibly!
      this.scheduler.preOpenBehindStart(
        travLocal.x,
        travLocal.y,
        pose.bearingDeg,
        34
      );
      this.scheduler.triggerIntroReveal(
        travLocal.x,
        travLocal.y,
        pose.bearingDeg,
        8
      );
      this.introRevealTriggered = true;
    }

    // 4. Advance unfolding scheduler (with frustum visibility guard so foreground never opens off-screen)
    const cityRevealActive = zoom >= 15.2;
    const foldStats = this.scheduler.update(
      travLocal.x,
      travLocal.y,
      pose.bearingDeg,
      dtSec,
      store.prefersReducedMotion,
      cityRevealActive,
      this.hasProjMatrix ? (x, y) => this.isLocalPointInView(x, y) : undefined
    );

    // 5. Incrementally bake completed static chunks (max 1 per frame) to slash draw calls >90%
    if (cityRevealActive) {
      this.chunkManager.bakeNextReadyChunk();
    }

    // 6. Update landmark approach visibility (marker appears ONLY on approach, no auto-popup!)
    const visibleLmIds: string[] = [];
    if (zoom >= 15.2) {
      for (const lm of store.landmarks) {
        const d = LocalGeoProjection.haversineDistanceM(
          pose.lon,
          pose.lat,
          lm.position.lon,
          lm.position.lat
        );
        if (!lm.showMarkerOnlyOnApproach || d <= lm.approachRadiusM) {
          visibleLmIds.push(lm.id);
        }
      }
    }
    if (
      visibleLmIds.length !== store.visibleLandmarkIds.length ||
      visibleLmIds.some((id, idx) => store.visibleLandmarkIds[idx] !== id)
    ) {
      store.setVisibleLandmarkIds(visibleLmIds);
    }

    if (activelyWalking && pose.atEnd) {
      store.completeWalk();
    }

    if (activelyWalking && !pose.atEnd) {
      store.setTravelerCoord({
        lon: pose.lon,
        lat: pose.lat,
        bearingDeg: pose.bearingDeg,
      });
      store.setRouteProgress(pose.progress);

      if (store.cameraFollowsTraveler && !this.map.isEasing()) {
        const rad = (pose.bearingDeg * Math.PI) / 180;
        const lookAheadM = 4.8;
        const ahead = this.projection.localToLonLat(
          travLocal.x + Math.sin(rad) * lookAheadM,
          travLocal.y + Math.cos(rad) * lookAheadM
        );
        const cur = this.map.getCenter();
        const lerp = 1 - Math.exp(-dtSec * 2.8);
        this.map.setCenter([
          cur.lng + (ahead.lon - cur.lng) * lerp,
          cur.lat + (ahead.lat - cur.lat) * lerp,
        ]);

        // Gentle oblique camera bearing anticipation along street curve
        const targetBearing = pose.bearingDeg - 16 + (store.prefersReducedMotion?0:Math.sin(pose.distanceM*.061)*6);
        const curBearing = this.map.getBearing();
        const deltaBearing = ((targetBearing - curBearing + 540) % 360) - 180;
        if (Math.abs(deltaBearing) > 0.5) {
          this.map.setBearing(curBearing + THREE.MathUtils.clamp(deltaBearing * .49,-12,12) * dtSec);
        }
      }
    }

    // 7. Compute exact MapLibre Mercator -> Three.js projection matrix
    const l = this.tmpModelMatrix
      .makeTranslation(
        this.modelOrigin.x,
        this.modelOrigin.y,
        this.modelOrigin.z ?? 0
      )
      .scale(this.tmpScale.set(this.modelScale, -this.modelScale, this.modelScale))
      .multiply(this.tmpRotationX);

    const m = this.tmpMainMatrix.fromArray(
      options.defaultProjectionData.mainMatrix as number[]
    );
    this.camera.projectionMatrix.copy(m).multiply(l);
    const driver=this.driver;
    const aspect=_gl.drawingBufferWidth/_gl.drawingBufferHeight;
    const walkCam=tour?.camera(dtSec,aspect<1);
    if(flight||walkCam||driver?.cockpit){
      const lens=flight?this.flightLens:this.interior;
      lens.aspect=aspect;
      if(flight){
        // MapLibre clips against a ground plane at the balloon's altitude.
        // Match its framing but keep the actual terrain inside the far plane.
        const range=this.cameraRange(zoom),tilt=pitch*Math.PI/180;
        const bearing=this.map.getBearing()*Math.PI/180,reach=range*Math.sin(tilt);
        lens.fov=this.map.getVerticalFieldOfView();
        lens.position.set(flight.x-reach*Math.sin(bearing),range*Math.cos(tilt),-flight.y+reach*Math.cos(bearing));
        lens.lookAt(this.eyeTarget.set(flight.x,0,-flight.y));
      }else if(walkCam){
        const {x,y,height,dx,dy,pitch,fov}=walkCam;
        lens.fov=fov;
        lens.position.set(x,height,-y);
        lens.lookAt(this.eyeTarget.set(x+dx,height+Math.tan((pitch-90)*Math.PI/180),-y-dy));
      }else if(driver){
        // A real eye in local metres. The map keeps streaming around the car,
        // while this lens follows the slope without MapLibre's pitch limit.
        lens.fov=aspect<1?75:58;
        lens.position.set(driver.x-.29*driver.dy,1.34,-driver.y-.29*driver.dx);
        lens.lookAt(this.eyeTarget.set(lens.position.x+driver.dx,1.34+Math.tan(driver.pitch-.075),lens.position.z-driver.dy));
        lens.rotateZ(driver.roll*.65);
      }
      lens.updateProjectionMatrix();lens.updateMatrixWorld();
      this.camera.projectionMatrix.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
    }
    this.lastProjMatrix.copy(this.camera.projectionMatrix);
    this.hasProjMatrix = true;

    // Flat tiles have large bounding spheres. Test their actual local boxes
    // against the final lens, including cockpit and walking cameras.
    if(this.touch&&this.chunkManager.root.visible){
      this.worldContentGroup.updateMatrix();
      this.localFrustum.setFromProjectionMatrix(
        this.tmpMainMatrix.multiplyMatrices(this.lastProjMatrix,this.worldContentGroup.matrix));
      if(this.groves?.root.visible)this.groves.cull(this.localFrustum);
      this.chunkManager.cullBuildings(this.localFrustum);
      if(this.realm?.root.visible){
        const {x,w}=this.realm.reveal;
        const view=w<0&&x<3.2?undefined:this.localFrustum;
        for(const mesh of this.realm.root.children)cullDrawRuns((mesh as THREE.Mesh).geometry,view);
      }
      this.terrain.cullTiles(this.localFrustum);
      if(this.drapedRoadsGroup.visible)cullSurfaceTiles(this.drapedRoadsGroup,this.localFrustum);
    }
    if(streetFocus&&this.life){
      const canvas=this.map.getCanvas();
      const range=(pitch>=70?460:80)+Math.max(canvas.clientWidth,canvas.clientHeight)*2.65*60350/2**zoom;
      this.life.syncInstances(streetFocus.x,streetFocus.y,range,THREE.MathUtils.smoothstep(zoom,15.85,16.55),
        this.touch?this.localFrustum:undefined);
    }

    // 8. Render Three.js into MapLibre's shared WebGL context
    this.renderer.resetState();
    if(this.showing&&this.surprises.tick(dtSec,(x,y)=>this.terrain.sampleElevationAtLocal(x,y,true),store.prefersReducedMotion)){
      this.groves?.sway(store.prefersReducedMotion?0:this.surprises.sway);
      this.surprises.mesh.visible=zoom>=16&&this.terrain.root.visible;
      this.map.triggerRepaint();
    }else if(this.showing){
      this.groves?.sway(0);
      this.showing=false;
      this.callbacks.onSurprise?.();
    }
    // MapLibre owns the drawing buffer. Restore the matching Three viewport after resize.
    this.renderer.setViewport(0,0,_gl.drawingBufferWidth,_gl.drawingBufferHeight);
    this.backdrop.update(walkCam?.pitch??(driver?.cockpit?90+(driver.pitch-.075)*180/Math.PI:pitch),tour?.cameraBearing??this.map.getBearing(),
      walkCam||driver?.cockpit?this.interior.fov:this.map.getVerticalFieldOfView(),aspect,this.hour,zoom);
    if(this.backdrop.advance(rawDtMs/1000,(!!driver||this.ambient)&&!store.prefersReducedMotion&&!document.hidden))
      this.map.triggerRepaint();
    this.renderer.render(this.scene, this.camera);
    if(this.hints){
      if(!this.driver&&!tour&&!flight&&this.drapedRoadsGroup.visible){
        const canvas=this.map.getCanvas();
        this.hints.draw(this.lastProjMatrix,this.worldContentGroup.matrixWorld,canvas.clientWidth,canvas.clientHeight,
          zoom,pitch,store.locale==='en',(x,y)=>this.terrain.sampleElevationAtLocal(x,y,true),
          zoom>=18.6?this.chunkManager.getDetailedBuildings():[],(lon,lat)=>this.projection.lonLatToLocal(lon,lat,0),
          this.life?.root.children[0] as THREE.InstancedMesh,this.life?.carSources,this.showHints,
          this.balloon?.mesh.visible?this.balloon.mesh.position:undefined);
      }else this.hints.clear();
    }

    // 9. Update performance & animation telemetry ~4x/sec
    const renderCpuMs = performance.now() - renderStart;
    this.cpuSamplesMs.push(renderCpuMs);
    if (this.cpuSamplesMs.length > 20) this.cpuSamplesMs.shift();

    // Ignore idle MapLibre gaps (> 120ms between repaints) so FPS reflects true frame cadence
    if (rawDtMs > 1 && rawDtMs < 120) {
      this.fpsSamples.push(1000 / rawDtMs);
      if (this.fpsSamples.length > 20) this.fpsSamples.shift();
    }

    this.metricsTimer += dtSec;
    const latestStore = useWanderPopStore.getState();
    const stateChanged =
      latestStore.routeStatus !== this.lastPublishedRouteStatus ||
      latestStore.cameraFollowsTraveler !== this.lastPublishedFollow;
    if (this.metricsTimer >= 0.25 || stateChanged) {
      this.metricsTimer = 0;
      this.lastPublishedRouteStatus = latestStore.routeStatus;
      this.lastPublishedFollow = latestStore.cameraFollowsTraveler;
      const avgFps =
        this.fpsSamples.length > 0
          ? this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
          : 60;
      const avgCpuMs =
        this.cpuSamplesMs.reduce((a, b) => a + b, 0) /
        Math.max(1, this.cpuSamplesMs.length);
      const matStats = this.materials.getStats();
      const mem = (performance as unknown as { memory?: { usedJSHeapSize?: number } })
        .memory;
      const jsHeapMb = mem?.usedJSHeapSize
        ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10
        : null;
      latestStore.updateMetrics({
        fps: Math.round(avgFps),
        frameTimeMs: Math.round((1000 / Math.max(1, avgFps)) * 10) / 10,
        renderCpuMs: Math.round(avgCpuMs * 100) / 100,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        loadedChunks: this.chunkManager.getLoadedChunkCount(),
        bakedChunks: this.chunkManager.getBakedChunkCount(),
        queuedFolds: foldStats.queuedFolds,
        activeFolds: foldStats.activeFolds,
        skippedFolds: foldStats.skippedFolds,
        openedBuildings: foldStats.openedCount,
        totalBuildings: this.manifest.stats?.buildingCount ?? 0,
        terrainLodLabel: lodInfo.label,
        terrainElevationNote: lodInfo.elevationNote,
        cachedMaterials: matStats.cachedMaterialCount,
        shaderClasses: matStats.shaderProgramClasses,
        jsHeapMb,
        gpuRenderer: this.gpuRenderer,
        routeStatus: latestStore.routeStatus,
        routeDistanceM: Math.round(pose.distanceM * 10) / 10,
        routeTotalLengthM: Math.round(pose.totalLengthM * 10) / 10,
        currentWaypointIndex: pose.waypointIndex,
        totalWaypoints: pose.totalWaypoints,
        walkSpeedMps:tour?Math.abs(tour.velocity):
          Math.round(
            this.routeFollower.getBaseSpeedMps() *
              latestStore.walkSpeedMultiplier *
              10
          ) / 10,
        cameraFollowsTraveler: latestStore.cameraFollowsTraveler,
        lastWalkTransition: latestStore.lastWalkTransition,
      });
    }

    if (
      this.chunkManager.revealActive ||
      latestStore.continuousBenchmark ||
      (latestStore.journeyState === 'CITY_WALK' &&
        latestStore.routeStatus === 'WALKING' &&
        !pose.atEnd) ||
      foldStats.activeFolds > 0 ||
      foldStats.queuedFolds > 0 ||
      latestStore.journeyState === 'CITY_TRANSITION'
    ) {
      this.map.triggerRepaint();
    }
  }
}
