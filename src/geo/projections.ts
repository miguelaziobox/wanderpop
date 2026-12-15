import type { GeoCoordinate } from '@/schemas/citySchema';

const EARTH_RADIUS_M = 6378137.0;
const EARTH_CIRCUMFERENCE_M = 2 * Math.PI * EARTH_RADIUS_M;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface LocalPoint {
  x: number; // East in local meters from origin (exact Web Mercator delta / meterScale)
  y: number; // North in local meters from origin (exact Web Mercator delta / meterScale)
  z: number; // Up in meters
}

/**
 * Exact Web Mercator normalized coordinates [0, 1] matching MapLibre GL JS
 * `MercatorCoordinate.fromLngLat`.
 */
export function lonLatToMercator(lon: number, lat: number): { x: number; y: number } {
  const mx = (lon + 180) / 360;
  const sinLat = Math.sin(lat * DEG_TO_RAD);
  const my = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return { x: mx, y: my };
}

export function mercatorToLonLat(mx: number, my: number): { lon: number; lat: number } {
  const lon = mx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * my;
  const lat = RAD_TO_DEG * Math.atan(Math.sinh(n));
  return { lon, lat };
}

/**
 * High-precision local meter projection anchored at a city's mapOrigin.
 * Uses exact Web Mercator delta divided by `meterInMercatorCoordinateUnits(originLat)`
 * so every 3D vertex aligns 1:1 (sub-millimeter) with MapLibre GL JS vector features
 * across the entire city with zero projection drift.
 */
export class LocalGeoProjection {
  readonly originLat: number;
  readonly originLon: number;
  readonly originMercX: number;
  readonly originMercY: number;
  readonly meterScale: number;

  constructor(origin: GeoCoordinate) {
    this.originLat = origin.lat;
    this.originLon = origin.lon;
    const m = lonLatToMercator(origin.lon, origin.lat);
    this.originMercX = m.x;
    this.originMercY = m.y;
    // Matches MapLibre's MercatorCoordinate.meterInMercatorCoordinateUnits()
    this.meterScale = 1 / (EARTH_CIRCUMFERENCE_M * Math.cos(origin.lat * DEG_TO_RAD));
  }

  /**
   * Convert WGS84 [lon, lat] to local meters (East = +X, North = +Y, Up = +Z).
   */
  lonLatToLocal(lon: number, lat: number, altitudeM = 0): LocalPoint {
    const m = lonLatToMercator(lon, lat);
    const x = (m.x - this.originMercX) / this.meterScale;
    // Mercator Y increases South; local Y increases North
    const y = (this.originMercY - m.y) / this.meterScale;
    return { x, y, z: altitudeM };
  }

  /**
   * Convert local meters back to WGS84 { lon, lat, altitudeM }.
   */
  localToLonLat(x: number, y: number, z = 0): GeoCoordinate {
    const mx = this.originMercX + x * this.meterScale;
    const my = this.originMercY - y * this.meterScale;
    const { lon, lat } = mercatorToLonLat(mx, my);
    return { lon, lat, altitudeM: z };
  }

  /**
   * Haversine distance in meters between two WGS84 points.
   */
  static haversineDistanceM(
    lon1: number,
    lat1: number,
    lon2: number,
    lat2: number
  ): number {
    const dLat = (lat2 - lat1) * DEG_TO_RAD;
    const dLon = (lon2 - lon1) * DEG_TO_RAD;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * DEG_TO_RAD) *
        Math.cos(lat2 * DEG_TO_RAD) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_M * c;
  }

  /**
   * Compute compass bearing in degrees [0, 360) from point 1 to point 2.
   */
  static bearingDeg(
    lon1: number,
    lat1: number,
    lon2: number,
    lat2: number
  ): number {
    const phi1 = lat1 * DEG_TO_RAD;
    const phi2 = lat2 * DEG_TO_RAD;
    const dLon = (lon2 - lon1) * DEG_TO_RAD;
    const y = Math.sin(dLon) * Math.cos(phi2);
    const x =
      Math.cos(phi1) * Math.sin(phi2) -
      Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
    return ((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360;
  }
}

/**
 * Compute signed area of a 2D polygon ring (positive = CCW, negative = CW).
 */
export function ringSignedArea(ring: Array<[number, number]>): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum * 0.5;
}

/**
 * Ensure polygon ring is counter-clockwise (CCW) without closing duplicate vertex.
 */
export function normalizeCCWRing(
  ring: Array<[number, number]>
): Array<[number, number]> {
  const pts = ring.slice();
  if (
    pts.length > 2 &&
    pts[0][0] === pts[pts.length - 1][0] &&
    pts[0][1] === pts[pts.length - 1][1]
  ) {
    pts.pop();
  }
  if (ringSignedArea(pts) < 0) {
    pts.reverse();
  }
  return pts;
}
