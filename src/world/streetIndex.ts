import type { Pt } from '@/world/houseFit';

/** Uniform-grid index over street segments (local metres) for "nearest street point" queries. */
export class StreetIndex {
  private cells = new Map<string, number[]>();
  private segs: Array<[number, number, number, number]> = [];
  private readonly cell: number;

  constructor(segments: Array<[Pt, Pt]>, cellM = 40) {
    this.cell = cellM;
    for (const [a, b] of segments) {
      const id = this.segs.length;
      this.segs.push([a.x, a.y, b.x, b.y]);
      const x0 = Math.floor(Math.min(a.x, b.x) / cellM);
      const x1 = Math.floor(Math.max(a.x, b.x) / cellM);
      const y0 = Math.floor(Math.min(a.y, b.y) / cellM);
      const y1 = Math.floor(Math.max(a.y, b.y) / cellM);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const k = `${cx},${cy}`;
          const list = this.cells.get(k);
          if (list) list.push(id);
          else this.cells.set(k, [id]);
        }
      }
    }
  }

  get segmentCount(): number {
    return this.segs.length;
  }

  /** Closest point on any segment within `maxM`, else null. */
  nearest(x: number, y: number, maxM = 45): Pt | null {
    const hit=this.nearestSegment(x,y,maxM);
    return hit?{x:hit.x,y:hit.y}:null;
  }

  nearestSegment(x:number,y:number,maxM:number){
    const r = Math.ceil(maxM / this.cell);
    const cx = Math.floor(x / this.cell);
    const cy = Math.floor(y / this.cell);
    let best: (Pt & {id:number}) | null = null;
    let bestD = maxM * maxM;
    const seen = new Set<number>();
    for (let i = cx - r; i <= cx + r; i++) {
      for (let j = cy - r; j <= cy + r; j++) {
        const list = this.cells.get(`${i},${j}`);
        if (!list) continue;
        for (const id of list) {
          if (seen.has(id)) continue;
          seen.add(id);
          const [ax, ay, bx, by] = this.segs[id];
          const dx = bx - ax;
          const dy = by - ay;
          const len2 = dx * dx + dy * dy;
          const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
          const px = ax + dx * t;
          const py = ay + dy * t;
          const d = (px - x) * (px - x) + (py - y) * (py - y);
          if (d < bestD) {
            bestD = d;
            best = { id, x: px, y: py };
          }
        }
      }
    }
    return best;
  }
}
