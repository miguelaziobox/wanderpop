/**
 * Footprint -> house fitting (pure geometry, no three.js, unit-tested).
 *
 * A real footprint (local metres, East=+X North=+Y) is reduced to its minimum-area oriented
 * rectangle. If the footprint is close enough to that rectangle (fill ratio) and sized like a
 * townhouse, the closest library variant is chosen (width x depth x floors x roof) and a
 * plan/height scale is computed so the walls land on the real footprint. Anything else (L-shapes,
 * sheds, big institutional buildings, floating parts) keeps its exact extruded block.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface OrientedRect {
  cx: number;
  cy: number;
  /** extent along the unit vector (cos a, sin a) */
  w: number;
  /** extent along the perpendicular (-sin a, cos a) */
  d: number;
  angle: number;
}

export interface VariantDims {
  key: string;
  width: number;
  depth: number;
  floors: number;
  roof: string;
  height: number;
}

export interface HousePlacement {
  variant: VariantDims;
  cx: number;
  cy: number;
  /** rotation about +Z that maps the library facade normal (-Y in the Z-up library) onto the street side */
  rotationZ: number;
  /** facade outward unit normal in the plan */
  facade: Pt;
  /** scale along the facade (library X), the depth (library Y) and the height (library Z) */
  sx: number;
  sy: number;
  sz: number;
  fill: number;
  /** set for units of a split terrace; used for per-unit colour / variant hashing */
  unitId?: string;
}

export const HOUSE_RULES = {
  minFill: 0.8,
  minShortSideM: 3.4,
  maxLongSideM: 26,
  maxAreaM2: 450,
  minHeightM: 2.8,
  maxHeightM: 17,
  /** allowed non-uniform scale of a library variant */
  planScale: [0.74, 1.36] as const,
  heightScale: [0.72, 1.35] as const,
};

export function polygonArea(pts: Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

export function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Minimum-area oriented bounding rectangle (rotating edge directions of the convex hull). */
export function minAreaRect(points: Pt[]): OrientedRect | null {
  const hull = convexHull(points);
  if (hull.length < 3) return null;
  let best: OrientedRect | null = null;
  let bestArea = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i];
    const q = hull[(i + 1) % hull.length];
    const ang = Math.atan2(q.y - p.y, q.x - p.x);
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const h of hull) {
      const u = h.x * c + h.y * s;
      const v = -h.x * s + h.y * c;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < bestArea - 1e-9) {
      bestArea = area;
      const cu = (minU + maxU) / 2;
      const cv = (minV + maxV) / 2;
      best = { cx: cu * c - cv * s, cy: cu * s + cv * c, w: maxU - minU, d: maxV - minV, angle: ang };
    }
  }
  return best;
}

/** Deterministic hash in [0,1) from a string (variant / colour choice). */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

export interface FitInput {
  id: string;
  /** outer ring in local metres (open) */
  ring: Pt[];
  hasHoles: boolean;
  heightM: number;
  minHeightM: number;
  excluded?: boolean;
}

/**
 * @param nearestStreet returns the closest street point (local metres) or null
 */
export function fitHouse(
  input: FitInput,
  variants: VariantDims[],
  nearestStreet?: (x: number, y: number) => Pt | null,
  rules: Partial<typeof HOUSE_RULES> = {}
): HousePlacement | null {
  const R = { ...HOUSE_RULES, ...rules };
  if (input.excluded || input.hasHoles || input.minHeightM > 0.01) return null;
  if (input.heightM < R.minHeightM || input.heightM > R.maxHeightM) return null;
  const area = polygonArea(input.ring);
  if (area > R.maxAreaM2) return null;
  const rect = minAreaRect(input.ring);
  if (!rect) return null;
  const long = Math.max(rect.w, rect.d);
  const short = Math.min(rect.w, rect.d);
  if (short < R.minShortSideM || long > R.maxLongSideM) return null;
  const fill = area / (rect.w * rect.d);
  if (fill < R.minFill) return null;

  // Two ways to place the house: facade normal along +-u or +-v. The street picks the preferred
  // axis and side; the other axis is a fallback when no library variant fits the preferred one.
  const u = { x: Math.cos(rect.angle), y: Math.sin(rect.angle) };
  const v = { x: -u.y, y: u.x };
  const sp = nearestStreet?.(rect.cx, rect.cy) ?? null;
  const dx = sp ? sp.x - rect.cx : 0;
  const dy = sp ? sp.y - rect.cy : 0;
  const flip = hash01(input.id + ':side') < 0.5 ? 1 : -1;
  let preferU = rect.w <= rect.d; // default: front on the narrow side
  if (sp) preferU = Math.abs(u.x * dx + u.y * dy) >= Math.abs(v.x * dx + v.y * dy);

  type Cand = { v: VariantDims; cost: number; sx: number; sy: number; sz: number; facade: Pt };
  const scored: Cand[] = [];
  for (const alongU of [true, false]) {
    const axis = alongU ? u : v;
    const widthExtent = alongU ? rect.d : rect.w; // house width runs perpendicular to the facade normal
    const depthExtent = alongU ? rect.w : rect.d;
    let facade = { x: axis.x * flip, y: axis.y * flip };
    if (sp) {
      const dot = axis.x * dx + axis.y * dy;
      facade = dot >= 0 ? axis : { x: -axis.x, y: -axis.y };
    }
    const axisPenalty = alongU === preferU ? 0 : 0.12;
    for (const cand of variants) {
      const sx = widthExtent / cand.width;
      const sy = depthExtent / cand.depth;
      const sz = input.heightM / cand.height;
      if (sx < R.planScale[0] || sx > R.planScale[1]) continue;
      if (sy < R.planScale[0] || sy > R.planScale[1]) continue;
      if (sz < R.heightScale[0] || sz > R.heightScale[1]) continue;
      const cost = Math.abs(Math.log(sx)) + Math.abs(Math.log(sy)) + 1.2 * Math.abs(Math.log(sz)) + axisPenalty;
      scored.push({ v: cand, cost, sx, sy, sz, facade });
    }
  }
  if (scored.length === 0) return null;
  scored.sort((a, b) => a.cost - b.cost);
  // near ties are broken per building so streets do not repeat one variant
  const near = scored.filter((c) => c.cost <= scored[0].cost + 0.05);
  const pick = near[Math.floor(hash01(input.id + ':v') * near.length) % near.length];
  const facade = pick.facade;
  return {
    variant: pick.v,
    cx: rect.cx,
    cy: rect.cy,
    rotationZ: Math.atan2(facade.x, -facade.y),
    facade,
    sx: pick.sx,
    sy: pick.sy,
    sz: pick.sz,
    fill,
  };
}

export const ROW_RULES = {
  /** a row is split only if it is a clean rectangle */
  minFill: 0.86,
  minDepthM: 5.5,
  maxDepthM: 18,
  minLongM: 14,
  maxLongM: 140,
  unitWidthM: 7.5,
  minUnitM: 4.4,
};

/**
 * One building -> its house placements. A footprint that is a single townhouse gives one; a long
 * clean rectangle (a merged terrace) is split along its length into townhouse-wide units, each
 * fitted separately (own variant, tint and street-facing facade). Everything else gives [].
 */
export function fitHouses(
  input: FitInput,
  variants: VariantDims[],
  nearestStreet?: (x: number, y: number) => Pt | null
): HousePlacement[] {
  const single = fitHouse(input, variants, nearestStreet);
  if (single) return [single];
  const R = ROW_RULES;
  if (input.excluded || input.hasHoles || input.minHeightM > 0.01) return [];
  if (input.heightM < HOUSE_RULES.minHeightM || input.heightM > HOUSE_RULES.maxHeightM) return [];
  const rect = minAreaRect(input.ring);
  if (!rect) return [];
  const long = Math.max(rect.w, rect.d);
  const short = Math.min(rect.w, rect.d);
  if (long < R.minLongM || long > R.maxLongM || short < R.minDepthM || short > R.maxDepthM) return [];
  if (polygonArea(input.ring) / (rect.w * rect.d) < R.minFill) return [];
  const n = Math.max(2, Math.round(long / R.unitWidthM));
  const unit = long / n;
  if (unit < R.minUnitM) return [];
  const longIsW = rect.w >= rect.d;
  const L = longIsW ? { x: Math.cos(rect.angle), y: Math.sin(rect.angle) } : { x: -Math.sin(rect.angle), y: Math.cos(rect.angle) };
  const S = { x: -L.y, y: L.x };
  const out: HousePlacement[] = [];
  for (let k = 0; k < n; k++) {
    const off = -long / 2 + (k + 0.5) * unit;
    const cx = rect.cx + L.x * off;
    const cy = rect.cy + L.y * off;
    const hw = unit / 2;
    const hd = short / 2;
    const ring: Pt[] = [
      { x: cx - L.x * hw - S.x * hd, y: cy - L.y * hw - S.y * hd },
      { x: cx + L.x * hw - S.x * hd, y: cy + L.y * hw - S.y * hd },
      { x: cx + L.x * hw + S.x * hd, y: cy + L.y * hw + S.y * hd },
      { x: cx - L.x * hw + S.x * hd, y: cy - L.y * hw + S.y * hd },
    ];
    const p = fitHouse({ ...input, id: `${input.id}:u${k}`, ring }, variants, nearestStreet, { minShortSideM: 3.4 });
    if (p) out.push({ ...p, unitId: `${input.id}:u${k}` });
  }
  return out;
}
