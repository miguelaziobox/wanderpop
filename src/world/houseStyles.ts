import type { LocalGeoProjection } from '@/geo/projections';

/** Real facade/roof colours read from open Mapillary street-level photos (see tools/geo/mapillary_styles.py). */
export interface StyleSample {
  x: number;
  y: number;
  wall: string;
  roof?: string;
}

interface RawStyles {
  samples: Array<{ lon: number; lat: number; wall: string; roof?: string }>;
}

const CELL = 30;

export class StyleIndex {
  private grid = new Map<string, StyleSample[]>();
  readonly size: number;

  constructor(samples: StyleSample[]) {
    this.size = samples.length;
    for (const s of samples) {
      const k = `${Math.floor(s.x / CELL)},${Math.floor(s.y / CELL)}`;
      (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(s);
    }
  }

  static fromJson(raw: RawStyles, projection: LocalGeoProjection): StyleIndex {
    return new StyleIndex(
      raw.samples.map((s) => {
        const p = projection.lonLatToLocal(s.lon, s.lat, 0);
        return { x: p.x, y: p.y, wall: s.wall, roof: s.roof };
      })
    );
  }

  /** Nearest photo sample within maxM metres (absolute local coordinates) with its distance. */
  nearest(x: number, y: number, maxM = 30): { s: StyleSample; d: number } | null {
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    let best: StyleSample | null = null;
    let bd = maxM;
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        for (const s of this.grid.get(`${gx},${gy}`) ?? []) {
          const d = Math.hypot(s.x - x, s.y - y);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
      }
    }
    return best ? { s: best, d: bd } : null;
  }
}
