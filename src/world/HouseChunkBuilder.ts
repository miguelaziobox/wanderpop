import {venues,venueModel} from './Venues';
import {retail,store} from './Retail';
import {streetLot,fitFront} from './StreetLots';
import {northWing,northStone} from './AbbeyNorth';
import {cloisterIds} from './AbbeyGallery';
import {campusBuilding,isCampus} from './Campuses';
import {baseTravel,capTravel,type Travel} from './Plywood';
import {palacete,rinoId} from './Palacete';
import {civicModel,marketId,courtId} from './Civic';
import {observedFronts} from './ObservedFronts';
import {districtBlock} from './MarketDistrict';
import {districtDetails} from './MarketDetails';
import type {Frontage} from './Frontage';
import {churches,church} from './CardModel';
import { squareLamps,terraces } from './squareLamps';
import type {StreetClearance} from './StreetClearance';
import terrace from './terrace.json';
import { chalet,designFor,type Profile } from './Architecture';
import type {SharedMaterialLibrary} from '@/materials/MaterialPalette';
import * as THREE from 'three';
import { canopy, paperFootprint, type RoofPlanes, type Rings, type Crease } from './PaperFootprint';
import type { BuildingRecord } from '@/schemas/citySchema';
import type { LocalGeoProjection } from '@/geo/projections';
import { type LocalAnchor, type SimpleChunkMeshes } from '@/world/SimpleBlockBuilding';
import { fitHouses, hash01, type FitInput, type HousePlacement, type Pt } from '@/world/houseFit';
import type { StyleIndex } from '@/world/houseStyles';
import { CLS, type HouseLibrary, type HouseVariant } from '@/world/houseLibrary';

/** Wall palette of the generator / reference board (sRGB), with the same weights. */
const WALLS = ['#F1E4C7', '#E9C47A', '#E2A38F', '#B8C29A', '#B4C7CC', '#D3C9B5', '#F4EEDF'];
const WALL_W = [26, 20, 12, 8, 10, 10, 14];
/** terracotta family: fresh orange, classic, weathered brown-red, pale sun-bleached, dark old tile, a few slate-grey */
const ROOFS = ['#D4693E', '#C95A35', '#DA7A4A', '#B2502E', '#E39463', '#9C4A30', '#B77B5C', '#6F6A66'];
const ROOF_W = [20, 18, 14, 14, 10, 10, 9, 5];
function pickRoof(id: string, cellKey: string): string {
  // 60% follow the street/block tone (same cell hash), 40% individual: neighbouring roofs read as a group, streets differ
  const key = hash01(id + ':rc') < 0.6 ? cellKey : id;
  const total = ROOF_W.reduce((a, b) => a + b, 0);
  let r = hash01(key + ':roof2') * total;
  for (let i = 0; i < ROOFS.length; i++) {
    r -= ROOF_W[i];
    if (r <= 0) return ROOFS[i];
  }
  return ROOFS[0];
}
const lin = new Map<string, [number, number, number]>();
function linear(hex: string): [number, number, number] {
  let v = lin.get(hex);
  if (!v) {
    const c = new THREE.Color(hex);
    v = [c.r, c.g, c.b];
    lin.set(hex, v);
  }
  return v;
}
/** library roofs are terracotta #D4693E: a photo roof colour becomes a per-channel tint of it */
function roofTint(hex: string): [number, number, number] {
  const base = linear('#D4693E');
  const c = linear(hex);
  return [Math.min(1.5, c[0] / base[0]), Math.min(1.5, c[1] / base[1]), Math.min(1.5, c[2] / base[2])];
}
function pickWall(id: string): [number, number, number] {
  const total = WALL_W.reduce((a, b) => a + b, 0);
  let r = hash01(id + ':wall') * total;
  for (let i = 0; i < WALLS.length; i++) {
    r -= WALL_W[i];
    if (r <= 0) return linear(WALLS[i]);
  }
  return linear(WALLS[0]);
}

export interface HouseChunkMeshes extends SimpleChunkMeshes {
  houses: THREE.Mesh | null;
  houseCount: number;
  blockCount: number;
}

export interface HouseKit {
  library: HouseLibrary;
  material: THREE.Material;
  nearestStreet?: (x: number, y: number) => Pt | null;
  /** colours measured from street-level photos; houses without a nearby sample use the palette */
  styles?: StyleIndex;
  /** measured ground height at absolute local metres (DGT terrain); undefined until the grid is loaded */
  sampleGround?: (x: number, y: number) => number;
  /** building ids that must stay exact blocks (landmarks) */
  materials?: SharedMaterialLibrary;
  profiles?: Record<string,Profile>;
  fronts?: Record<string,Frontage>;
  roofs?: Record<string,RoofPlanes>;
  excludeIds: Set<string>;
}

function ringLocal(ring: Array<[number, number]>, projection: LocalGeoProjection, anchor: LocalAnchor): Pt[] {
  const pts = ring.map(([lon, lat]) => {
    const p = projection.lonLatToLocal(lon, lat, 0);
    return { x: p.x - anchor.x, y: p.y - anchor.y };
  });
  if (pts.length > 1 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-6) pts.pop();
  return pts;
}

/** Appends one placed, tinted, scaled library variant to the growing typed-array builder. */
class HouseBatch {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  cls: number[] = [];
  hy: number[] = [];
  bi: number[] = [];
  idx: number[] = [];
  pop: number[] = [];
  travel: number[] = [];
  crease:number[]=[];
  // Packed normal, perpendicular distance to the hinge and eave height.
  score(nx:number,ny:number,d:number,z:number){
    this.crease.push(Math.round(nx*16384),Math.round(ny*16384),Math.round(d*64),Math.round(z*64));
  }
  addTravel([x,y,z,lag]:Travel){
    // Signed bytes at 1/16 m. No extra draw per moving part.
    this.travel.push(Math.round(16*x),Math.round(16*y),Math.round(16*z),Math.round(255*lag));
  }
  ax = 0;
  ay = 0;

  add(v: HouseVariant, pl: HousePlacement, baseZ: number, footZ: number, buildingIndex: number, id: string, style?: { wall: string; roof?: string } | null): void {
    const m = v.mesh;
    const wall = style ? linear(style.wall).map((v,i)=>.54*v+.46*linear('#f6e5c7')[i]) : pickWall(id);
    const roofHex = pickRoof(id, `${Math.floor((this.ax + pl.cx) / 60)},${Math.floor((this.ay + pl.cy) / 60)}`);
    const roof = style?.roof ? roofTint(style.roof) : roofTint(roofHex);
    const jit = 0.94 + hash01(id + ':tone') * 0.12;
    const cosT = Math.cos(pl.rotationZ);
    const sinT = Math.sin(pl.rotationZ);
    const base = this.pos.length / 3;
    const n = m.positions.length / 3;
    const halfW=v.width*pl.sx*.5,halfD=v.depth*pl.sy*.5;
    let eave=Infinity;
    for(let i=0;i<n;i++)if(m.cls[i]===CLS.roof)eave=Math.min(eave,m.positions[i*3+2]*pl.sz);
    for (let i = 0; i < n; i++) {
      const lx = m.positions[i * 3] * pl.sx;
      const ly = m.positions[i * 3 + 1] * pl.sy;
      const lz = m.positions[i * 3 + 2] * pl.sz;
      // house floor at the highest ground under it; the plinth's bottom ring drops to the lowest ground (foundation skirt)
      this.pos.push(pl.cx + lx * cosT - ly * sinT, pl.cy + lx * sinT + ly * cosT, m.positions[i * 3 + 2] < 0.01 ? footZ : baseZ + lz);
      // normal of a non-uniformly scaled surface: divide by the scale, then rotate
      let nx = m.normals[i * 3] / pl.sx;
      let ny = m.normals[i * 3 + 1] / pl.sy;
      let nz = m.normals[i * 3 + 2] / pl.sz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      this.nor.push(nx * cosT - ny * sinT, nx * sinT + ny * cosT, nz);
      this.uv.push(m.uvs[i * 2], m.uvs[i * 2 + 1]);
      const c = m.cls[i];
      const cap=c===CLS.roof;
      // Glass and trims follow their nearest wall. Use plaster face normals at
      // shared corners to prevent adjacent panels stretching across each other.
      const vertical=c===CLS.plaster&&Math.abs(nz)<.05;
      const side=!cap&&(vertical?Math.abs(nx)>Math.abs(ny):Math.abs(lx)-halfW>Math.abs(ly)-halfD);
      const sx=side?Math.sign(vertical?nx:lx)||1:0,sy=cap?-1:side?0:Math.sign(vertical?ny:ly)||1;
      this.score(sx*cosT-sy*sinT,sx*sinT+sy*cosT,lx*sx+ly*sy-(side?halfW:halfD),cap?eave:0);
      this.addTravel(c===CLS.roof?capTravel:c===CLS.glass||c===CLS.door?[sinT*2,-cosT*2,2.4,.22]:
        c===CLS.trim||c===CLS.metal?[sinT*2.7,-cosT*2.7,3.2,.26]:baseTravel);
      let r = m.colors[i * 3], g = m.colors[i * 3 + 1], b = m.colors[i * 3 + 2];
      if (c === CLS.plaster) {
        r *= wall[0] * jit; g *= wall[1] * jit; b *= wall[2] * jit;
      } else if (c === CLS.roof) {
        r *= roof[0] * 1.15; g *= roof[1] * 1.15; b *= roof[2] * 1.15; // library roof is already terracotta; keep variation mild
        r = Math.min(r, 1); g = Math.min(g, 1); b = Math.min(b, 1);
      }
      const shade=.96-.15*(nx*cosT-ny*sinT)-.10*(nx*sinT+ny*cosT);
      this.col.push(r*shade,g*shade,b*shade);
      this.cls.push(c);
      this.hy.push(m.positions[i * 3 + 2] * pl.sz);
      this.bi.push(buildingIndex);
    }
    for (let i = 0; i < m.indices.length; i++) this.idx.push(base + m.indices[i]);
  }

  toGeometry(): THREE.BufferGeometry | null {
    if (this.pos.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('cls', new THREE.Float32BufferAttribute(this.cls, 1));
    g.setAttribute('hy', new THREE.Float32BufferAttribute(this.hy, 1));
    g.setAttribute('buildingIndex', new THREE.Float32BufferAttribute(this.bi, 1));
    g.setAttribute('assembledAt',new THREE.BufferAttribute(new Float32Array(this.bi.length).fill(-10),1));
    g.setAttribute('pop', new THREE.Float32BufferAttribute(this.pop, 3));
    g.setAttribute('travel',new THREE.Int8BufferAttribute(this.travel,4));
    g.setAttribute('crease',new THREE.Int16BufferAttribute(this.crease,4));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

export function toFitInput(b: BuildingRecord, projection: LocalGeoProjection, anchor: LocalAnchor, excluded: boolean): FitInput | null {
  const [outer, ...holes] = b.footprint;
  if (!outer || outer.length < 3) return null;
  return {
    id: b.id,
    ring: ringLocal(outer, projection, anchor),
    hasHoles: holes.length > 0,
    heightM: b.heightM,
    minHeightM: b.minHeightM ?? 0,
    excluded,
  };
}

/**
 * Chunk meshes with library houses on every footprint that fits one, and the decorated footprint
 * mesh for the rest (L-shapes, big/institutional buildings, floating parts, odd sizes).
 * House and block geometry share `buildingIndex` so picking keeps working.
 */
export function buildHouseChunk(
  buildings: BuildingRecord[],
  projection: LocalGeoProjection,
  anchor: LocalAnchor,
  kit: HouseKit,
  lod: number
): HouseChunkMeshes {
  const fitVariants = kit.library.fitVariants();
  const batch = new HouseBatch();
  batch.ax = anchor.x;
  batch.ay = anchor.y;
  let blockCount = 0;
  const records: BuildingRecord[] = [];
  let houseCount = 0;

  // street lookups are in absolute local metres; footprints here are chunk-anchor relative
  const street = kit.nearestStreet
    ? (x: number, y: number): Pt | null => {
        const p = kit.nearestStreet!(x + anchor.x, y + anchor.y);
        return p ? shift(p, anchor) : null;
      }
    : undefined;

  for (const b of buildings) {
    const idx = records.length;
    const start = batch.bi.length;
    const center = projection.lonLatToLocal(...b.centroid,0);
    const mark = () => {
      const seed=hash01(b.id);
      for(let j=start;j<batch.bi.length;j++) batch.pop.push(center.x,center.y,seed);
    };
    const input = toFitInput(b, projection, anchor, kit.excludeIds.has(b.id));
    const profile=kit.profiles?.[b.id];
    const abbeyWing=!!northWing(b.id)||b.id==='osm_way_1120306743';
    const civic=cloisterIds.has(b.id)||kit.excludeIds.has(b.id)||abbeyWing;
    const design=designFor(b.id,b.areaM2??0,b.heightM,profile,civic);
    const original=kit.fronts?.[b.id],observed=observedFronts[b.id];
    const lot=streetLot(b),cut=lot===true?undefined:lot;
    const block=districtBlock(b);
    const plan=block?.plan??fitFront(original&&observed?{...original,...observed}:original,cut);
    if(block)design.slope=block.slope??.29;
    if(plan?.trim)design.trim=plan.trim;
    // These three adjacent gables face the square. Orient the ridge along the eaves.
    const facingSquare=/^osm_way_60330625[012]$/.test(b.id);
    if(input && facingSquare){
      const [a,b]=input.ring;
      design.form='gable';
      design.axis=Math.atan2(b.y-a.y,b.x-a.x)+Math.PI/2;
      design.slope=.41;
    }
    if(plan?.roof)design.form=plan.roof;
    if(input&&plan?.lights&&input.ring[plan.front]){
      const a=input.ring[plan.front],b=input.ring[(plan.front+1)%input.ring.length];
      design.axis=Math.atan2(b.y-a.y,b.x-a.x)+Math.PI/2;
      design.slope=.29;
    }
    if(plan?.kind==='glasshouse'){design.form='gable';design.slope=.29;}
    if(plan?.kind==='engineHouse'||plan?.kind==='utility'||plan?.kind==='kiosk')design.form='flat';
    if(plan?.kind==='hangar'){design.form='shed';design.slope=.07;}
    const civicSite=b.id===marketId||b.id===courtId;
    if(cut&&design.form==='hip')design.form='gable';
    const shop=retail[b.id],venue=venues[b.id];
    const exact=!!venue||!!shop||!!lot||b.id===rinoId || !lod || !!plan?.kind || civicSite || (plan && (plan.front>=0||plan.rows||plan.blind||plan.paint)) || !!churches[b.id] || civic || design.style>=7 || !!profile?.form || design.form==='flat' || design.form==='shed' ||
      design.form==='cross' || (b.areaM2??0)>470 || design.style===5;
    const campus=isCampus(b.id);
    const preferred=exact||campus?[]:fitVariants.filter(v=>v.roof===design.form);
    const places = input && !exact && !campus ? fitHouses(input,preferred,street) : [];
    const resolved = places
      .map((pl) => ({ pl, variant: kit.library.variantByKey(pl.variant.key, lod) }))
      .filter((r): r is { pl: HousePlacement; variant: HouseVariant } => !!r.variant);
    if (resolved.length > 0 && resolved.length === places.length) {
      records.push(b);
      for (const { pl, variant } of resolved) {
        const { top, bottom } = groundRange(pl, variant, b.groundElevationM ?? 0, anchor, kit.sampleGround);
        // measured street colour: nearest photo sample; far from any photo a share of houses keep the palette so streets do not clone one sample
        const hit = kit.styles?.nearest(anchor.x + pl.cx, anchor.y + pl.cy, 30);
        const uid = pl.unitId ?? b.id;
        const style = hit && (hit.d < 14 || hash01(uid + ':st') < 0.7) ? hit.s : null;
        batch.add(variant, pl, top, bottom, idx, uid, profile?.tile ? {wall:style?.wall??'#f6e5c7',roof:profile.tile}:style);
      }
      mark();
      houseCount += resolved.length;
      continue;
    }
    if (!input) continue;
    const rings: Rings = b.footprint.map(ring=>ringLocal(ring,projection,anchor).map(p=>[p.x,p.y]));
    const ground = rings[0].map(([x,y])=>kit.sampleGround?.(anchor.x+x,anchor.y+y) ?? b.groundElevationM ?? 0);
    const base = Math.min(...ground)+(b.minHeightM??0)-.16;
    const shelter=plan?.kind==='canopy';
    const glasshouse=plan?.kind==='glasshouse';
    const height=venue?.height??shop?.height??(glasshouse?Math.min(3.4,b.heightM):
      shelter&&b.heightSource==='estimated'?Math.min(3.55,b.heightM):b.heightM);
    const top = Math.max(...ground)+height;
    const heritage=civic;
    const sample=kit.styles?.nearest(center.x,center.y,24)?.s.wall;
    const wall=abbeyWing?'#fffefd':venue?.wall??shop?.wall??(heritage?'#fff5dd':plan?.paint??(design.style>=7?['#ecc68d','#f4e3ba','#dfaa94','#bbccbf','#f8eaca'][Math.floor(hash01(b.id+'square')*5)]:design.style===6?'#ebd7b6':sample ? '#'+new THREE.Color(sample).lerp(new THREE.Color('#f6e5c7'),.56).getHexString() : WALLS[Math.floor(hash01(b.id)*WALLS.length)]));
    const roof = northWing(b.id)?profile?.tile??'#bf6846':venue?.roof??shop?.roof??plan?.tile??(plan?.kind==='hangar'?'#bfb2a0':glasshouse?'#718a8d':facingSquare ? (b.id.endsWith("1")?"#b65c39":"#c96542") : profile?.tile ?? kit.styles?.nearest(center.x,center.y,14)?.s.roof ?? pickRoof(b.id,b.chunkId));
    const v = new THREE.Vector3(), w = new THREE.Vector3();
    // Choose the longest eave, then move its hinge to the bounding tangent
    // so even concave roofs swing above the building, clear of the ground.
    let length=0,nx=0,ny=-1;
    const rim=rings[0];
    for(let i=0;i<rim.length;i++){
      const [x,y]=rim[i],[u,v]=rim[(i+1)%rim.length],l=Math.hypot(u-x,v-y);
      if(l>length){length=l;nx=(v-y)/l;ny=(x-u)/l}
    }
    const edge=Math.max(...rim.map(([x,y])=>x*nx+y*ny));
    const span=edge-Math.min(...rim.map(([x,y])=>x*nx+y*ny));
    // Store the opening limit in the length of the packed unit normal.
    const opening=Math.min(1,14/Math.max(1,span));
    const spine:Crease=[nx,ny,nx*edge,ny*edge];
    // Imported landmark details have no explicit crease. Bind each face to
    // the closest supporting wall instead of turning the entire landmark.
    const folds:Crease[]=[];
    if(lod&&!campus&&(block||venue||shop||civicSite||b.id===rinoId||churches[b.id]||b.id==='osm_way_509658972')){
      for(let i=0;i<rim.length;i++){
        const [x,y]=rim[i],[u,v]=rim[(i+1)%rim.length],len=Math.hypot(u-x,v-y);
        if(len>1.8)folds.push([(v-y)/len,(x-u)/len,x,y]);
      }
    }
    const emit:import('./PaperFootprint').Face=(pts,hex,travel,crease)=>{
      const offset=batch.bi.length;
      const rgb=linear(hex);
      v.fromArray(pts[1]).sub(w.fromArray(pts[0]));
      w.fromArray(pts[2]).sub(new THREE.Vector3(...pts[0]));
      v.cross(w).normalize();
      const kind=hex===roof||hex==='#c46244'?CLS.roof:
        hex===wall||hex==='#8fc1dc'||hex==='#fff4db'||hex==='#d98e80'?CLS.plaster:
        hex==='#496271'||hex==='#48606a'||hex==='#54717a'||hex==='#718a8d'||hex==='#6b828e'?CLS.glass:
        hex==='#343d3a'||hex==='#28282a'||hex==='#393739'?CLS.metal:
        abbeyWing&&northStone.has(hex)?CLS.stone:
        hex===design.trim||hex==='#235b4d'||hex==='#683832'||hex==='#482825'||hex==='#674e39'||hex==='#55473c'?CLS.door:CLS.wood;
      const slope=Math.hypot(v.x,v.y);
      const path=travel??(kind===CLS.roof?capTravel:kind===CLS.glass||kind===CLS.door?[0,0,2.6,.18]:
        kind===CLS.wood?[0,0,1.65,.12]:baseTravel);
      const cap=path===capTravel||path[3]>=.32;
      let line=cap?spine:crease??spine;
      if(!crease&&!cap&&folds.length){
        const [a,b]=pts[0],[c,d]=pts[2];
        let best=Infinity;
        for(const candidate of folds){
          const [sx,sy,ex,ey]=candidate;
          const distance=Math.abs(((a+c)*.5-ex)*sx+((b+d)*.5-ey)*sy);
          if(distance<best){best=distance;line=candidate}
        }
      }
      const [cx,cy,u,h]=line;
      const tray=(!crease&&hex==='#e4b780')||travel===baseTravel;
      const hinge=cap?top-base:tray?-1:0;
      for (const [x,y,z] of pts) {
        batch.score(cap?cx*opening:cx,cap?cy*opening:cy,(x-u)*cx+(y-h)*cy,hinge);
        batch.addTravel(path);
        batch.pos.push(x,y,z);
        batch.nor.push(v.x,v.y,v.z);
        if(kind===CLS.roof && slope>.02){
          // Run the courses parallel to this eave, even on rotated hips.
          batch.uv.push((x*v.y-y*v.x)*.24/slope,(z*slope-(x*v.x+y*v.y)*v.z/slope)*.24);
        }else batch.uv.push((v.z>.68?x:x*v.y-y*v.x)*.24,(v.z>.68?y:z)*.24);
        const occlusion=hex===wall && z===base ? .64 : 1;
        const light=occlusion*(.89-.29*v.x-.18*v.y);
        batch.col.push(rgb[0]*light,rgb[1]*light,rgb[2]*light);
        batch.cls.push(kind);
        batch.hy.push(z-base);
        batch.bi.push(idx);
      }
      for(let j=2;j<pts.length;j++) batch.idx.push(offset,offset+j-1,offset+j);
    };
    if(campus&&lod&&kit.sampleGround){
      campusBuilding(b.id,rings,anchor.x,anchor.y,kit.sampleGround,emit);
    }else if(shelter){
      const fuel=b.id==='osm_way_863622285'||b.id==='osm_way_863622286';
      canopy(rings,fuel?Math.max(...ground)+b.heightM:top,
        (x,y)=>kit.sampleGround?.(anchor.x+x,anchor.y+y)??base,emit,fuel&&!cut);
    }else if(!lod){
      paperFootprint(rings,base,top,'#f8ead2','#e1c59e',emit);
    }else if(venue){
      venueModel(venue,rings,base,top,(x,y)=>kit.sampleGround?.(anchor.x+x,anchor.y+y)??base,emit,kit.roofs?.[b.id],anchor.x,anchor.y);
    }else if(shop?.wall){
      store(shop,rings,base,top,(x,y)=>kit.sampleGround?.(anchor.x+x,anchor.y+y)??base,emit);
    }else if(b.id===rinoId && kit.sampleGround){
      palacete(anchor.x,anchor.y,kit.sampleGround,emit);
    }else if(civicSite && kit.sampleGround){
      civicModel(b.id,anchor.x,anchor.y,kit.sampleGround,emit);
    }else if(churches[b.id] && kit.sampleGround){
      church(b.id,anchor.x,anchor.y,kit.sampleGround,emit,roof);
    }else if(b.id==='osm_way_509658972' && kit.materials){
      chalet(kit.materials,center.x-anchor.x,center.y-anchor.y,Math.max(...ground)-.2,emit);
    }else{
      const planes=cut||block?.outline?undefined:kit.roofs?.[b.id];
      paperFootprint(rings,base,top,wall,roof,emit,lod,b.id==='osm_way_1120306742',planes,anchor.x,anchor.y,heritage,kit.sampleGround,design,plan,b.id,!!lot);
      if(block)districtDetails(b.id,rim,top,roof,(x,y)=>kit.sampleGround?.(anchor.x+x,anchor.y+y)??base,emit);
    }
    if(lod&&shop&&!shop.wall)store(shop,rings,base,top,(x,y)=>kit.sampleGround?.(anchor.x+x,anchor.y+y)??base,emit,plan?.front);
    for(const shape of cut?.shapes.slice(1)??[]){
      const wing:Rings=shape.map(r=>r.map(([x,y])=>[x-anchor.x,y-anchor.y]));
      const floor=(x:number,y:number)=>kit.sampleGround?.(anchor.x+x,anchor.y+y)??base;
      const levels=wing[0].map(([x,y])=>floor(x,y));
      const ceiling=Math.max(...levels)+height;
      if(shelter)canopy(wing,ceiling,floor,emit,false);
      else paperFootprint(wing,Math.min(...levels)-.16,ceiling,wall,roof,emit,lod);
    }
    mark();
    records.push(b);
    blockCount++;
  }

  const geometries: THREE.BufferGeometry[] = [];
  let houses: THREE.Mesh | null = null;

  const hg = batch.toGeometry();
  if (hg) {
    geometries.push(hg);
    houses = new THREE.Mesh(hg, kit.material);
    houses.castShadow=houses.receiveShadow=true;
    houses.customDepthMaterial=kit.material.userData.depth;
    houses.userData.simpleChunk = true;
  }
  return { solid:null, edges:null, houses, records, geometries, houseCount, blockCount };
}

function shift(p: Pt, anchor: LocalAnchor): Pt {
  return { x: p.x - anchor.x, y: p.y - anchor.y };
}

/** Highest and lowest terrain height under the placed house (corners + centre, absolute local metres). */
function groundRange(
  pl: HousePlacement,
  v: HouseVariant,
  fallback: number,
  anchor: LocalAnchor,
  sample?: (x: number, y: number) => number
): { top: number; bottom: number } {
  if (!sample) return { top: fallback, bottom: fallback };
  const c = Math.cos(pl.rotationZ);
  const s = Math.sin(pl.rotationZ);
  const hw = (v.width * pl.sx) / 2;
  const hd = (v.depth * pl.sy) / 2;
  let top = -Infinity;
  let bottom = Infinity;
  for (const [x, y] of [[0, 0], [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) {
    const z = sample(anchor.x + pl.cx + x * c - y * s, anchor.y + pl.cy + x * s + y * c);
    if (z < top) continue;
    top = z;
  }
  for (const [x, y] of [[0, 0], [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) {
    const z = sample(anchor.x + pl.cx + x * c - y * s, anchor.y + pl.cy + x * s + y * c);
    if (z < bottom) bottom = z;
  }
  if (!Number.isFinite(top) || !Number.isFinite(bottom) || (top === 0 && bottom === 0)) return { top: fallback, bottom: fallback };
  return { top, bottom: bottom - 0.1 };
}

// Decorative placements along the two café frontages, local east/north metres.
// The low-poly terrace and lamp use the house paper, fold and light shaders.
export function squareDetails(material:THREE.Material,ground:(x:number,y:number)=>number,clearance?:StreetClearance){
  const batch=new HouseBatch();
  function place(model:number,x:number,y:number,angle:number,stripe:string){
    if(clearance&&!clearance.clear(x,y,model===1?.4:1.55))return;
    const base=ground(x,y);
    const palette=['#614738','#edc591','#598272','#fff4d6',stripe,'#ffe5ae'];
    const seed=hash01(x+'terrace'+y);
    const c=Math.cos(angle),s=Math.sin(angle);
    for(const [k,...raw] of terrace[model]){
      const color=linear(palette[k as number]);
      const points=(raw as number[][]).map(([a,b,z])=>new THREE.Vector3(x+a*c-b*s,y+a*s+b*c,z+base));
      const n=THREE.Triangle.getNormal(points[0],points[1],points[2],new THREE.Vector3());
      const i=batch.bi.length;
      for(const pt of points){
        batch.pos.push(pt.x,pt.y,pt.z);
        batch.nor.push(n.x,n.y,n.z);
        batch.uv.push((pt.x+pt.y)*.3,pt.z*.3);
        batch.hy.push(pt.z-base);
        batch.col.push(...color);
        batch.cls.push(k===5?CLS.glass:k===3||k===4?CLS.awning:CLS.wood);
        batch.bi.push(-1);
        batch.pop.push(x,y,seed);
        batch.addTravel([0,0,0,0]);
        batch.score(0,0,0,0);
      }
      for(let j=2;j<points.length;j++)batch.idx.push(i,i+j-1,i+j);
    }
  }
  for(const [x,y,a,count] of terraces){
    for(let i=0;i<count;i++)place(0,x+Math.cos(a)*4.3*i,y+Math.sin(a)*4.3*i,a,y>0?'#ab5035':'#4c8076');
  }
  for(const [x,y] of squareLamps){
    place(1,x,y,0,'#ffffff');
  }
  const mesh=new THREE.Mesh(batch.toGeometry()!,material);
  mesh.name='Praça 25 de Abril';
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.customDepthMaterial=material.userData.depth;
  mesh.raycast=()=>undefined;
  return mesh;
}
