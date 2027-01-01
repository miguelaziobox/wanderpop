import {HOUSE_REVEAL_ZOOM} from './cityZoom';
import {cullDrawRuns} from './DrawRuns';
import {bridgeReturn,fitStreetLot} from './StreetLots';
import {districtBuildings} from './MarketDistrict';
import { CityOverview, ghostPaper } from './PaperFootprint';
import type {StreetClearance} from './StreetClearance';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  ChunkDataSchema,
  type BuildingOverride,
  type BuildingRecord,
  type ChunkIndex,
  type ChunkIndexEntry,
} from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import {
  buildProceduralBuilding,
  type AnimatedBuildingActor,
} from '@/world/BuildingGenerator';
import {
  buildCutPaperTree,
  type AnimatedTreeActor,
} from '@/world/TreeGenerator';
import { FoldScheduler } from '@/world/FoldScheduler';
import { buildSimpleChunk } from '@/world/SimpleBlockBuilding';
import { buildHouseChunk, type HouseKit } from '@/world/HouseChunkBuilder';

/**
 * 'simple' (Phase 11 default): exact static extruded footprints, one merged mesh per chunk,
 * no fold animation. 'styled': the procedural paper-and-wood buildings with unfolding.
 */
export type BuildingGeometryMode = 'simple' | 'styled';

interface LoadedChunk {
  entry: ChunkIndexEntry;
  group: THREE.Group;
  dynamicGroup: THREE.Group;
  bakedGroup: THREE.Group | null;
  bakedGeometries: THREE.BufferGeometry[];
  isBaked: boolean;
  buildings: AnimatedBuildingActor[];
  trees: AnimatedTreeActor[];
  /** simple mode: records indexed by the `buildingIndex` vertex attribute */
  grove?: THREE.Mesh;
  simpleRecords: BuildingRecord[];
  simpleGeometries: THREE.BufferGeometry[];
  /** houses mode: detail level currently built (0 far, 1 near) and last known distance to the focus */
  houseLod?: number;
  distM?: number;
  houseCount?: number;
  blockCount?: number;
}

/** Detail switch distances (hysteresis avoids rebuild flicker at the boundary). */
const HOUSE_NEAR_M = 260;
const HOUSE_FAR_M = 325;
export {HOUSE_REVEAL_ZOOM};

/**
 * Spatial chunk streamer with:
 * - Lazy chunk fetching & far-chunk unloading with full GPU geometry disposal
 * - Persistent unfolded state across unload/reload (via UnfoldStateStore)
 * - Automatic chunk-level static geometry baking once all buildings in a chunk are OPEN,
 *   collapsing 15–20 buildings (~120 meshes) down to ~7–9 draw calls per chunk!
 */
export class ChunkManager {
  readonly root = new THREE.Group();
  private chunkIndex: ChunkIndex;
  private projection: LocalGeoProjection;
  private materials: SharedMaterialLibrary;
  private scheduler: FoldScheduler;
  private overrides: Record<string, BuildingOverride>;
  private loaded = new Map<string, LoadedChunk>();
  private inFlight = new Set<string>();
  private retryAfter=new Map<string,number>();
  private inFlightPromises = new Map<string, Promise<void>>();
  private onLoadingCountChange?: (count: number) => void;
  private sampleElevation?: (x: number, y: number) => number;

  private disposed = false;
  private loadRadiusM: number;
  private unloadRadiusM: number;
  readonly geometryMode: BuildingGeometryMode;
  private simpleSolidMat: THREE.MeshLambertMaterial | null = null;
  private simpleEdgeMat: THREE.LineBasicMaterial | null = null;
  private treePaper=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  private clearance?:StreetClearance;
  private bakeTrees(chunk:LoadedChunk) {
    if(!chunk.trees.length) return;
    if(chunk.grove) {
      chunk.group.remove(chunk.grove);
      chunk.grove.geometry.dispose();
      chunk.grove=undefined;
    }
    const parts:THREE.BufferGeometry[]=[];
    for(const tree of chunk.trees) {
      if(this.clearance&&!this.clearance.clear(tree.x,tree.y,.34))continue;
      const scale=this.clearance&&!this.clearance.clear(tree.x,tree.y,tree.baseRadius)
        ? Math.min(1,.34/tree.baseRadius) : 1;
      tree.baseDisc.scale.set(scale,scale,1);
      tree.root.updateMatrixWorld(true);
      tree.root.traverse(o=>{
        if(!(o instanceof THREE.Mesh)) return;
        const g:THREE.BufferGeometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        const colors=new Float32Array(g.getAttribute('position').count*3);
        for(let i=0;i<colors.length;i+=3) o.material.color.toArray(colors,i);
        g.setAttribute('color',new THREE.BufferAttribute(colors,3));
        parts.push(g);
      });
    }
    if(!parts.length)return;
    const geometry=mergeGeometries(parts,false);
    for(const g of parts) g.dispose();
    if(geometry) {
      chunk.grove=new THREE.Mesh(geometry,this.treePaper);
      chunk.grove.castShadow=chunk.grove.receiveShadow=true;
      chunk.group.add(chunk.grove);
    }
  }
  private overview?: CityOverview;
  private lastScan?: {lon:number;lat:number};
  private coverageDirty = false;
  private ghost=ghostPaper();
  private revealTime=0;
  private revealEnd=0;
  private still=false;
  private wasWide=false;
  private fading=new Map<LoadedChunk,{mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;start:number}>();

  private releaseGhost(chunk:LoadedChunk){
    const entry=this.fading.get(chunk);
    if(!entry)return;
    entry.mesh.removeFromParent();
    entry.mesh.material.dispose();
    entry.mesh.geometry.dispose();
    this.fading.delete(chunk);
  }

  advanceReveal(dt:number,still:boolean){
    this.still=still;
    this.revealTime+=dt;
    for(const [chunk,{mesh,start}] of this.fading){
      const progress=Math.max(0,this.revealTime-start-.26)/1.77;
      if(still||progress>=1)this.releaseGhost(chunk);
      else mesh.material.opacity=this.ghost.opacity*(1-progress);
    }
    const clock=this.houseKit?.material.userData.assemblyClock;
    if(clock)clock.value=still?this.revealTime+10:this.revealTime;
  }

  get revealActive(){
    return !this.still&&this.revealTime<this.revealEnd;
  }

  private reveal(mesh:THREE.Mesh){
    const attr=mesh.geometry.getAttribute('assembledAt');
    if(!attr)return;
    attr.array.fill(this.still?-10:this.revealTime);
    attr.needsUpdate=true;
    this.revealEnd=this.revealTime+3.01;
  }
  setOverview(data:ConstructorParameters<typeof CityOverview>[0]) {
    if(this.disposed || !this.sampleElevation) return;
    this.overview=new CityOverview(data,this.sampleElevation);
    this.overview.update(this.loaded);
    this.root.add(this.overview.mesh);
  }
  private houseKit: HouseKit | null = null;

  constructor(
    chunkIndex: ChunkIndex,
    projection: LocalGeoProjection,
    materials: SharedMaterialLibrary,
    scheduler: FoldScheduler,
    overrides: Record<string, BuildingOverride>,
    onLoadingCountChange?: (count: number) => void,
    sampleElevation?: (x: number, y: number) => number,
    geometryMode: BuildingGeometryMode = 'simple',
    private readonly compact=false
  ) {
    this.geometryMode = geometryMode;
    // Static merged chunks cost ~2 draw calls each, so a wider ring stays cheap.
    this.loadRadiusM = compact?325:geometryMode === 'simple' ? 450 : 280;
    this.unloadRadiusM = compact?460:geometryMode === 'simple' ? 700 : 460;
    if (geometryMode === 'simple') {
      this.simpleSolidMat = new THREE.MeshLambertMaterial({
        color: new THREE.Color('#E8E1D3'),
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      this.simpleEdgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#5E5345') });
    }
    this.root.name = 'CityChunksRoot';
    this.chunkIndex = chunkIndex;
    this.projection = projection;
    this.materials = materials;
    this.scheduler = scheduler;
    this.overrides = overrides;
    this.onLoadingCountChange = onLoadingCountChange;
    this.sampleElevation = sampleElevation;
  }

  /** Houses mode: once the library is ready, rebuild every loaded chunk with library houses. */
  setHouseKit(kit: HouseKit | null): void {
    this.houseKit = kit;
    for (const chunk of this.loaded.values()) {
      if (chunk.simpleRecords.length > 0) this.mountSimpleMeshes(chunk, chunk.simpleRecords);
    }
  }

  /** The near-detail library arrived: rebuild chunks that want it. */
  refreshHouseDetail(): void {
    for (const chunk of this.loaded.values()) {
      if (this.houseKit && chunk.houseLod !== this.desiredLod(chunk)) this.mountSimpleMeshes(chunk, chunk.simpleRecords);
    }
  }

  getHouseStats(): { houses: number; blocks: number; chunks: number } {
    let houses = 0;
    let blocks = 0;
    for (const c of this.loaded.values()) {
      houses += c.houseCount ?? 0;
      blocks += c.blockCount ?? 0;
    }
    return { houses, blocks, chunks: this.loaded.size };
  }

  getDetailStats(){
    let near=0,ghost=0;
    for(const chunk of this.loaded.values()){
      if(!chunk.group.visible)continue;
      if(chunk.houseLod===1)near++;
      if(chunk.houseLod===0)ghost++;
    }
    return {near,ghost,wide:this.wasWide,fading:this.fading.size,animating:this.revealActive};
  }

  private desiredLod(chunk: LoadedChunk): number {
    if (!this.houseKit?.fronts && !this.houseKit?.library.hasLod(1)) return 0;
    const d = chunk.distM ?? 0;
    if (chunk.houseLod === 1) return d > (this.compact?235:HOUSE_FAR_M) ? 0 : 1;
    return d < (this.compact?185:HOUSE_NEAR_M) ? 1 : 0;
  }

  regroundTrees(sampleElevation: (x: number, y: number) => number,clearance?:StreetClearance): void {
    this.sampleElevation = sampleElevation;
    this.clearance=clearance;
    for (const chunk of this.loaded.values()) {
      for (const tree of chunk.trees) {
        tree.root.position.z = sampleElevation(tree.x, tree.y) + 0.04;
      }
      if(this.geometryMode==='simple') this.bakeTrees(chunk);
      // houses sit on the measured terrain: rebuild once the DGT grid is available
      if (this.houseKit && chunk.simpleRecords.length > 0) this.mountSimpleMeshes(chunk, chunk.simpleRecords);
    }
  }

  getLoadedChunkCount(): number {
    return this.loaded.size;
  }

  getBakedChunkCount(): number {
    let n = 0;
    for (const c of this.loaded.values()) {
      if (c.isBaked) n++;
    }
    return n;
  }

  cullBuildings(view:THREE.Frustum){
    this.overview?.cull(view);
    if(this.wasWide||!this.houseKit)return;
    const {motion,assemblyClock,storyFold}=this.houseKit.material.userData;
    const folding=storyFold.value>0||motion.x<(motion.w<0?4.36:1.04);
    this.visitDetailedGeometry((g,x,y)=>{
      const start=g.getAttribute('assembledAt')?.getX(0)??-10;
      cullDrawRuns(g,folding||assemblyClock.value-start<3.1?undefined:view,x,y);
    });
  }

  visitDetailedGeometry(visit:(geometry:THREE.BufferGeometry,x:number,y:number)=>void){
    for(const c of this.loaded.values())if(c.houseLod===1){
      const {x,y}=c.dynamicGroup.position;
      for(const geometry of c.simpleGeometries)visit(geometry,x,y);
    }
  }
  getDetailedBuildings(){
    const records:BuildingRecord[]=[];
    for(const c of this.loaded.values())if(c.houseLod===1)records.push(...c.simpleRecords);
    return records;
  }
  getAllLoadedBuildings(): BuildingRecord[] {
    const out: BuildingRecord[] = [];
    for (const c of this.loaded.values()) {
      for (const b of c.buildings) out.push(b.record);
      for (const r of c.simpleRecords) out.push(r);
    }
    return out;
  }

  findBuildingActor(buildingId: string): AnimatedBuildingActor | null {
    for (const c of this.loaded.values()) {
      const hit = c.buildings.find((b) => b.id === buildingId);
      if (hit) return hit;
    }
    return null;
  }

  /**
   * Unbake all chunks (e.g., when the user clicks Replay ↺ so buildings animate again).
   */
  unbakeAllChunks(): void {
    for (const chunk of this.loaded.values()) {
      this.unbakeChunk(chunk);
    }
  }

  unbakeChunkById(chunkId: string): void {
    const chunk = this.loaded.get(chunkId);
    if (chunk) {
      this.unbakeChunk(chunk);
    }
  }

  async ensureChunkLoaded(chunkId: string): Promise<void> {
    if (this.loaded.has(chunkId)) return;
    const pending = this.inFlightPromises.get(chunkId);
    if (pending) {
      await pending;
      return;
    }
    const entry = this.chunkIndex.chunks.find((c) => c.chunkId === chunkId);
    if (!entry) return;
    const p = this.fetchAndMountChunk(entry,0);
    this.inFlightPromises.set(chunkId, p);
    try {
      await p;
    } finally {
      this.inFlightPromises.delete(chunkId);
    }
  }

  private unbakeChunk(chunk: LoadedChunk): void {
    if (!chunk.isBaked) return;
    if (chunk.bakedGroup) {
      chunk.group.remove(chunk.bakedGroup);
      chunk.bakedGroup = null;
    }
    for (const g of chunk.bakedGeometries) g.dispose();
    chunk.bakedGeometries = [];
    chunk.dynamicGroup.visible = true;
    chunk.isBaked = false;
  }

  /**
   * Bake at most 1 newly-completed chunk per frame into merged static meshes grouped by material.
   * Reduces draw calls by >90% without frame hitches.
   */
  bakeNextReadyChunk(): boolean {
    if (this.geometryMode === 'simple') return false; // simple chunks are merged at mount time
    for (const chunk of this.loaded.values()) {
      if (chunk.isBaked || chunk.buildings.length === 0) continue;

      const allBuildingsOpen = chunk.buildings.every(
        (b) => this.scheduler.stateStore.getFeatureStatus(b.id) === 'open'
      );
      if (!allBuildingsOpen) continue;

      const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
      for (const b of chunk.buildings) {
        const parts = b.extractBakedParts();
        for (const p of parts) {
          let list = byMaterial.get(p.material);
          if (!list) {
            list = [];
            byMaterial.set(p.material, list);
          }
          list.push(p.geometry);
        }
      }

      const bakedGroup = new THREE.Group();
      bakedGroup.name = `Baked_${chunk.entry.chunkId}`;
      const bakedGeos: THREE.BufferGeometry[] = [];

      for (const [mat, geos] of byMaterial.entries()) {
        if (geos.length === 0) continue;
        const merged = mergeGeometries(geos, false);
        for (const g of geos) g.dispose();
        if (merged) {
          bakedGeos.push(merged);
          const mesh = new THREE.Mesh(merged, mat);
          mesh.userData.chunkId = chunk.entry.chunkId;
          bakedGroup.add(mesh);
        }
      }

      chunk.bakedGroup = bakedGroup;
      chunk.bakedGeometries = bakedGeos;
      chunk.group.add(bakedGroup);
      chunk.dynamicGroup.visible = false;
      chunk.isBaked = true;
      this.scheduler.stateStore.setChunkState(chunk.entry.chunkId, 'OPEN');
      return true;
    }
    return false;
  }

  /**
   * Rebuild a single building mesh immediately when modified in ?debug=true override editor.
   */
  rebuildBuilding(buildingId: string, override: BuildingOverride | undefined): void {
    this.overrides = { ...this.overrides };
    if (override) {
      this.overrides[buildingId] = override;
    } else {
      delete this.overrides[buildingId];
    }

    if (this.geometryMode === 'simple') {
      for (const chunk of this.loaded.values()) {
        if (chunk.simpleRecords.some((r) => r.id === buildingId)) {
          this.mountSimpleMeshes(chunk, chunk.simpleRecords);
          return;
        }
      }
      return;
    }

    for (const chunk of this.loaded.values()) {
      const idx = chunk.buildings.findIndex((b) => b.id === buildingId);
      if (idx === -1) continue;

      this.unbakeChunk(chunk);

      const oldActor = chunk.buildings[idx];
      this.scheduler.unregisterActor(buildingId);
      chunk.dynamicGroup.remove(oldActor.root);
      oldActor.dispose();

      const nextActor = buildProceduralBuilding(
        oldActor.record,
        override,
        this.projection,
        this.materials
      );
      chunk.dynamicGroup.add(nextActor.root);
      chunk.buildings[idx] = nextActor;
      this.scheduler.registerActor(nextActor);
      return;
    }
  }

  /**
   * Evaluate which chunks should be loaded or unloaded around focus point (lon, lat).
   */
  updateStreaming(focusLon: number, focusLat: number, zoom=19): void {
    // A little hysteresis prevents repeated folds while the zoom eases near the boundary.
    const wide=!!this.overview && zoom<(this.wasWide?HOUSE_REVEAL_ZOOM:HOUSE_REVEAL_ZOOM-.13);
    if(this.overview && this.overview.mesh.userData.wide!==wide) {
      this.overview.mesh.userData.wide=wide;
      this.coverageDirty=true;
    }
    for(const chunk of this.loaded.values()){
      chunk.group.visible=!wide;
      if(this.wasWide&&!wide&&chunk.houseLod===1)
        for(const mesh of chunk.dynamicGroup.children)if(mesh instanceof THREE.Mesh)this.reveal(mesh);
    }
    this.wasWide=wide;
    if (this.disposed) return;
    if(this.coverageDirty) {
      this.overview?.update(wide ? new Map() : this.loaded);
      this.coverageDirty=false;
    }
    if(wide) return;
    // Ambient animation repaints the same map. A completed request invalidates
    // this scan so the next four tiles can load even with a stationary camera.
    if(this.compact&&!this.retryAfter.size){
      if(this.lastScan?.lon===focusLon&&this.lastScan.lat===focusLat)return;
      this.lastScan={lon:focusLon,lat:focusLat};
    }
    const pending:{entry:ChunkIndexEntry;dist:number}[]=[];
    const now=performance.now();
    for (const entry of this.chunkIndex.chunks) {
      const dist = LocalGeoProjection.haversineDistanceM(
        focusLon,
        focusLat,
        entry.center[0],
        entry.center[1]
      );

      if (dist <= this.loadRadiusM) {
        if (!this.loaded.has(entry.chunkId) && !this.inFlight.has(entry.chunkId) && (this.retryAfter.get(entry.chunkId)??0)<=now) {
          pending.push({entry,dist});
        }
        const loadedChunk = this.loaded.get(entry.chunkId);
        if (loadedChunk) {
          loadedChunk.distM = dist;
          if (this.houseKit && loadedChunk.houseLod !== this.desiredLod(loadedChunk)) {
            this.mountSimpleMeshes(loadedChunk, loadedChunk.simpleRecords);
          }
        }
      } else if (dist > this.unloadRadiusM) {
        if (this.loaded.has(entry.chunkId)) {
          this.unloadChunk(entry.chunkId);
        }
      }
    }
    // Completion requests another repaint. Re-evaluate the closest tiles
    // against the current camera instead of queuing an entire flight path.
    if(this.compact)pending.sort((a,b)=>a.dist-b.dist);
    for(const {entry,dist} of pending){
      if(this.compact&&this.inFlight.size>=4)break;
      const p=this.fetchAndMountChunk(entry,dist);
      this.inFlightPromises.set(entry.chunkId,p);
      void p.finally(()=>this.inFlightPromises.delete(entry.chunkId));
    }
  }

  private async fetchAndMountChunk(entry: ChunkIndexEntry, distM:number): Promise<void> {
    this.inFlight.add(entry.chunkId);
    this.scheduler.stateStore.setChunkState(entry.chunkId, 'FETCHING');
    this.onLoadingCountChange?.(this.inFlight.size);

    try {
      const res = await fetch(entry.url);
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${entry.url}`);
      const json = await res.json();
      const parsed = ChunkDataSchema.parse(json);
      this.retryAfter.delete(entry.chunkId);
      if(parsed.cityId==='alcobaca'){
        const lots=parsed.buildings.filter(b=>!bridgeReturn(b.id)).map(b=>fitStreetLot(b,this.projection));
        parsed.buildings=districtBuildings(lots,this.projection);
      }

      // World was torn down (city switch / layer removed) while this fetch was in flight.
      if (this.disposed || this.loaded.has(entry.chunkId)) return;

      const group = new THREE.Group();
      group.name = `Chunk_${entry.chunkId}`;
      const dynamicGroup = new THREE.Group();
      dynamicGroup.name = `Dynamic_${entry.chunkId}`;
      group.add(dynamicGroup);

      const buildings: AnimatedBuildingActor[] = [];
      const trees: AnimatedTreeActor[] = [];

      if (this.geometryMode === 'simple') {
        const chunk: LoadedChunk = {
          entry,
          group,
          dynamicGroup,
          bakedGroup: null,
          bakedGeometries: [],
          isBaked: false,
          buildings,
          trees,
          distM,
          simpleRecords: [],
          simpleGeometries: [],
        };
        for(const rec of parsed.trees) {
          const pt=this.projection.lonLatToLocal(...rec.position,0);
          const tree=buildCutPaperTree(rec,this.projection,this.materials,this.sampleElevation?.(pt.x,pt.y));
          tree.applyProgress(1);
          trees.push(tree);
        }
        this.bakeTrees(chunk);
        this.coverageDirty=true;
        this.mountSimpleMeshes(chunk, parsed.buildings);
        this.root.add(group);
        this.loaded.set(entry.chunkId, chunk);
        this.scheduler.stateStore.setChunkState(entry.chunkId, 'OPEN');
        return;
      }

      for (const bRec of parsed.buildings) {
        const actor = buildProceduralBuilding(
          bRec,
          this.overrides[bRec.id],
          this.projection,
          this.materials
        );
        dynamicGroup.add(actor.root);
        buildings.push(actor);
        this.scheduler.registerActor(actor);
      }

      for (const tRec of parsed.trees) {
        const localPt = this.projection.lonLatToLocal(
          tRec.position[0],
          tRec.position[1],
          0
        );
        const gz = this.sampleElevation
          ? this.sampleElevation(localPt.x, localPt.y)
          : 0;
        const treeActor = buildCutPaperTree(
          tRec,
          this.projection,
          this.materials,
          gz
        );
        group.add(treeActor.root);
        trees.push(treeActor);
        this.scheduler.registerActor(treeActor);
      }

      this.root.add(group);
      this.loaded.set(entry.chunkId, {
        entry,
        group,
        dynamicGroup,
        bakedGroup: null,
        bakedGeometries: [],
        isBaked: false,
        buildings,
        trees,
        simpleRecords: [],
        simpleGeometries: [],
      });

      const hadOpened = this.scheduler.stateStore.hasAnyOpenedInIds(
        buildings.map((b) => b.id)
      );
      this.scheduler.stateStore.setChunkState(
        entry.chunkId,
        hadOpened ? 'OPEN' : 'READY_CLOSED'
      );
    } catch (err) {
      console.error(`[ChunkManager] Failed to load chunk ${entry.chunkId}:`, err);
      // Failed nearby tiles must not monopolize all four loading slots.
      if(this.compact)this.retryAfter.set(entry.chunkId,performance.now()+5000);
      this.scheduler.stateStore.setChunkState(entry.chunkId, 'UNREQUESTED');
    } finally {
      this.lastScan=undefined;
      this.inFlight.delete(entry.chunkId);
      this.onLoadingCountChange?.(this.inFlight.size);
    }
  }

  /**
   * (Re)build a simple-mode chunk: all buildings merged into one solid + one edge mesh,
   * anchored at the chunk centre (applies debug height overrides by building id).
   */
  private mountSimpleMeshes(chunk: LoadedChunk, records: BuildingRecord[]): void {
    this.releaseGhost(chunk);
    const promotion=chunk.houseLod===0 && this.desiredLod(chunk)===1;
    const outgoing=promotion&&!this.still ? chunk.dynamicGroup.children[0] : undefined;
    if(outgoing instanceof THREE.Mesh && outgoing.material===this.ghost){
      // Keep the translucent silhouette until the detailed walls have unfolded.
      const mesh=new THREE.Mesh(outgoing.geometry,this.ghost.clone());
      mesh.raycast=()=>undefined;
      mesh.position.copy(chunk.dynamicGroup.position);
      chunk.group.add(mesh);
      this.fading.set(chunk,{mesh,start:this.revealTime});
    }
    for (const g of chunk.simpleGeometries)if(g!==this.fading.get(chunk)?.mesh.geometry)g.dispose();
    chunk.dynamicGroup.clear();
    const effective = records.map((r) => {
      const ov = this.overrides[r.id];
      return ov?.heightM ? { ...r, heightM: ov.heightM } : r;
    });
    const anchor = this.projection.lonLatToLocal(chunk.entry.center[0], chunk.entry.center[1], 0);
    chunk.dynamicGroup.position.set(anchor.x, anchor.y, 0);
    if (this.houseKit) {
      const lod = this.desiredLod(chunk);
      const promoting=chunk.houseLod!==1&&lod===1;
      const hb = buildHouseChunk(effective, this.projection, anchor, { ...this.houseKit, sampleGround: this.sampleElevation }, lod);
      chunk.simpleRecords = hb.records;
      chunk.simpleGeometries = hb.geometries;
      chunk.houseLod = lod;
      chunk.houseCount = hb.houseCount;
      chunk.blockCount = hb.blockCount;
      for (const m of [hb.houses, hb.solid]) {
        if (!m) continue;
        if(lod===0){
          m.material=this.ghost;
          m.castShadow=m.receiveShadow=false;
        }else if(promoting)this.reveal(m);
        m.userData.chunkId = chunk.entry.chunkId;
        m.userData.simpleRecords = hb.records;
        chunk.dynamicGroup.add(m);
      }
      if (hb.edges) chunk.dynamicGroup.add(hb.edges);
      return;
    }
    const built = buildSimpleChunk(
      effective,
      this.projection,
      anchor,
      this.simpleSolidMat!,
      this.simpleEdgeMat!
    );
    chunk.simpleRecords = built.records;
    chunk.simpleGeometries = built.geometries;
    if (built.solid) {
      built.solid.userData.chunkId = chunk.entry.chunkId;
      built.solid.userData.simpleRecords = built.records;
      chunk.dynamicGroup.add(built.solid);
    }
    if (built.edges) chunk.dynamicGroup.add(built.edges);
  }

  private unloadChunk(chunkId: string): void {
    const chunk = this.loaded.get(chunkId);
    if (!chunk) return;

    this.unbakeChunk(chunk);
    this.releaseGhost(chunk);
    for (const g of chunk.simpleGeometries) g.dispose();
    chunk.simpleGeometries = [];

    for (const b of chunk.buildings) {
      this.scheduler.unregisterActor(b.id);
      b.dispose();
    }
    for (const t of chunk.trees) {
      this.scheduler.unregisterActor(t.id);
      t.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    }
    chunk.grove?.geometry.dispose();
    this.root.remove(chunk.group);
    this.loaded.delete(chunkId);
    this.coverageDirty=true;
    this.scheduler.stateStore.markChunkUnloaded(chunkId);
  }

  disposeAll(): void {
    this.disposed = true;
    this.treePaper.dispose();
    this.ghost.dispose();
    this.overview?.dispose();
    for (const cid of Array.from(this.loaded.keys())) {
      this.unloadChunk(cid);
    }
    this.inFlight.clear();
    this.simpleSolidMat?.dispose();
    this.simpleEdgeMat?.dispose();
  }
}
