import {RoadClip} from './RoadClip';
import type {StreetClearance} from './StreetClearance';
import type { WalkGraph } from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';

export interface LocalBoundsBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface DrapedRoadGeometryBuffers {
  vehicleEnd?:number;
  casingVerts: number[];
  surfaceVerts: number[];
  pavement:number[];
  laneCoords:Float32Array;
}

/**
 * Builds draped 3D paper road ribbon & circular intersection disc vertices over a sampled
 * elevation surface. Uses fine (~2.2m) subdivision, independent 4-corner terrain sampling,
 * and adaptive mid-span convex-ridge clearance so steeper hillsides and contour risers never
 * clip through or fragment the road ribbon.
 */
export function buildDrapedRoadVertices(
  walkGraph: Pick<WalkGraph, 'nodes' | 'edges'>,
  projection: LocalGeoProjection,
  sampleElevation: (x: number, y: number) => number,
  innerBounds: LocalBoundsBox | null = null,
  surfaces: Record<string,string> = {},clearance?:StreetClearance
): DrapedRoadGeometryBuffers {
  const insideInner = (x: number, y: number) =>
    !innerBounds ||
    (x >= innerBounds.minX &&
      x <= innerBounds.maxX &&
      y >= innerBounds.minY &&
      y <= innerBounds.maxY);

  const nodeMap = new Map(walkGraph.nodes.map((n) => [n.id, n]));
  // Give through roads priority over driveways, and both priority over walks.
  // Each layer retains its own paving IDs as intersections are cut.
  function layer(){
    return {casingVerts:[] as number[],surfaceVerts:[] as number[],pavement:[] as number[]};
  }
  const stripes:{start:number;end:number;width:number;length:number}[]=[];
  const roads=layer(),drives=layer(),walks=layer();
  const nodeMaxHalfW = new Map<string, { x: number; y: number; r: number; kind:number; target:typeof roads }>();
  const clip=new RoadClip(),through=new RoadClip();
  function paint(kind:number,target:typeof roads){
    while(target.pavement.length<target.surfaceVerts.length/3)target.pavement.push(kind);
  }
  const CASING_OFFSET = 0.12;
  const SURFACE_OFFSET = 0.17;
  const CASING_PAD = 0.42;

  const pushRibbon = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    halfW: number,
    baseOffset: number,
    out: number[]
  ) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 0.1) return;

    const steps = Math.max(2, Math.ceil(len / 2.2));
    const nx = (-dy / len) * halfW;
    const ny = (dx / len) * halfW;

    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const x0 = ax + dx * t0;
      const y0 = ay + dy * t0;
      const x1 = ax + dx * t1;
      const y1 = ay + dy * t1;

      const x0L = x0 - nx;
      const y0L = y0 - ny;
      const x0R = x0 + nx;
      const y0R = y0 + ny;
      const x1L = x1 - nx;
      const y1L = y1 - ny;
      const x1R = x1 + nx;
      const y1R = y1 + ny;

      const z0L = sampleElevation(x0L, y0L);
      const z0R = sampleElevation(x0R, y0R);
      const z1L = sampleElevation(x1L, y1L);
      const z1R = sampleElevation(x1R, y1R);
      const z0C = sampleElevation(x0, y0);
      const z1C = sampleElevation(x1, y1);
      const zMid = sampleElevation((x0 + x1) * 0.5, (y0 + y1) * 0.5);

      const z0Bump = Math.max(0, z0C - (z0L + z0R) * 0.5);
      const z1Bump = Math.max(0, z1C - (z1L + z1R) * 0.5);
      const midBump = Math.max(0, zMid - (z0L + z0R + z1L + z1R) * 0.25);

      const lift0 = baseOffset + Math.max(z0Bump, midBump);
      const lift1 = baseOffset + Math.max(z1Bump, midBump);

      const p0L = [x0L, y0L, z0L + lift0];
      const p0R = [x0R, y0R, z0R + lift0];
      const p1L = [x1L, y1L, z1L + lift1];
      const p1R = [x1R, y1R, z1R + lift1];

      out.push(...p0L, ...p0R, ...p1R, ...p0L, ...p1R, ...p1L);
    }
  };

  const pushJointDisc = (
    cx: number,
    cy: number,
    radius: number,
    baseOffset: number,
    out: number[]
  ) => {
    const zcRaw = sampleElevation(cx, cy);
    const segs = 10;
    const ring: Array<{ x: number; y: number; z: number }> = [];
    let avgPerim = 0;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      const z = sampleElevation(x, y);
      ring.push({ x, y, z });
      avgPerim += z;
    }
    avgPerim /= segs;
    const centerBump = Math.max(0, zcRaw - avgPerim);
    const zc = zcRaw + baseOffset + centerBump;

    for (let i = 0; i < segs; i++) {
      const p0 = ring[i];
      const p1 = ring[(i + 1) % segs];
      out.push(
        cx,
        cy,
        zc,
        p0.x,
        p0.y,
        p0.z + baseOffset + centerBump * 0.5,
        p1.x,
        p1.y,
        p1.z + baseOffset + centerBump * 0.5
      );
    }
  };

  // These footways describe travel across the uninterrupted limestone square.
  // Leave them in the walk graph, without drawing a second raised road over it.
  const squarePaths=new Set([
    'way/1124300989','way/1124300991','way/715597081','way/1120544334','way/1120544335',
    'way/1120544336','way/1120544337','way/1120544341','way/1120544342','way/1120544343',
    'way/1120544344','way/1120544345',...Array.from({length:10},(_,i)=>'way/'+(996941373+i)),
  ]);
  for (const edge of walkGraph.edges) {
    if(edge.osmId && squarePaths.has(edge.osmId))continue;
    const a = nodeMap.get(edge.from);
    const b = nodeMap.get(edge.to);
    if (!a || !b) continue;
    const pa = projection.lonLatToLocal(a.lon, a.lat, 0);
    const pb = projection.lonLatToLocal(b.lon, b.lat, 0);
    if (!insideInner(pa.x, pa.y) || !insideInner(pb.x, pb.y)) continue;

    const type=surfaces[edge.osmId??''];
    const road=['primary','secondary','tertiary','residential','unclassified'].includes(edge.highway);
    const kind=type==='asphalt'||(!type&&road)?1:type==='wood'?2:
      ['ground','unpaved','compacted','gravel'].includes(type)?3:0;
    const halfW =
      edge.highway === 'primary' ? 3.5 :
      edge.highway === 'secondary' || edge.highway === 'tertiary'
        ? 2.7
        : edge.highway === 'residential' || edge.highway === 'unclassified'
          ? 2.1
          : ['footway','steps','path'].includes(edge.highway) ? .83 : 1.45;

    const path=['footway','steps','path','pedestrian','cycleway'].includes(edge.highway);
    const target=path?walks:edge.highway==='service'?drives:roads;
    clearance?.add(pa.x,pa.y,pb.x,pb.y,halfW+CASING_PAD);
    if(!path)clip.road(pa.x,pa.y,pb.x,pb.y,halfW);
    if(target===roads)through.road(pa.x,pa.y,pb.x,pb.y,halfW);
    pushRibbon(
      pa.x,
      pa.y,
      pb.x,
      pb.y,
      halfW + CASING_PAD,
      CASING_OFFSET,
      target.casingVerts
    );
    const start=target.surfaceVerts.length;
        pushRibbon(pa.x, pa.y, pb.x, pb.y, halfW, SURFACE_OFFSET, target.surfaceVerts);
    const length=Math.hypot(pa.x-pb.x,pa.y-pb.y);
    if(target===roads&&kind===1&&halfW>=2.7&&length>15){
      stripes.push({start,end:target.surfaceVerts.length,width:halfW,length});
    }

    paint(kind,target);
    for (const [nid, pt] of [
      [edge.from, pa],
      [edge.to, pb],
    ] as const) {
      const cur = nodeMaxHalfW.get(nid);
      if (!cur || halfW>cur.r || (cur.target===walks&&!path)) {
        nodeMaxHalfW.set(nid, { x: pt.x, y: pt.y, r: halfW,kind,target });
      }
    }
  }

  for (const j of nodeMaxHalfW.values()) {
    if(j.target!==walks)clip.joint(j.x,j.y,j.r);
    if(j.target===roads)through.joint(j.x,j.y,j.r);
    pushJointDisc(j.x, j.y, j.r + CASING_PAD, CASING_OFFSET, j.target.casingVerts);
    pushJointDisc(j.x, j.y, j.r, SURFACE_OFFSET, j.target.surfaceVerts);
    paint(j.kind,j.target);
  }

  for(const [src,mask] of [[drives,through],[walks,clip]] as const){
    mask.trim(src.casingVerts,roads.casingVerts);
    mask.trim(src.surfaceVerts,roads.surfaceVerts,src.pavement,roads.pavement);
  }
  // Paint directly onto the draped triangles. Leave the intersection discs,
  // short curves and approaches clear. No second surface or depth fighting.
  const laneCoords=new Float32Array(roads.surfaceVerts.length);
  for(const {start,end,width,length} of stripes){
    for(let i=start;i<end;i+=18)for(let k=0;k<6;k++){
      const u=i+k*3;
      laneCoords[u]=k===0||k>=3&&k!==4?-width:width;
      laneCoords[u+1]=length*(i-start+(k===2||k>=4?18:0))/(end-start);
      laneCoords[u+2]=width>3?-length:length;
    }
  }
  return {...roads,laneCoords};
}
