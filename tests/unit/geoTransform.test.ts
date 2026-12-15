import { describe, expect, it } from 'vitest';
import {
  LocalGeoProjection,
  normalizeCCWRing,
  ringSignedArea,
} from '@/geo/projections';

describe('LocalGeoProjection', () => {
  const origin = { lat: 39.548594, lon: -8.978628 };
  const proj = new LocalGeoProjection(origin);

  it('round-trips origin and offset coordinates with millimeter accuracy', () => {
    const p0 = proj.lonLatToLocal(origin.lon, origin.lat, 12);
    expect(p0.x).toBeCloseTo(0, 6);
    expect(p0.y).toBeCloseTo(0, 6);
    expect(p0.z).toBeCloseTo(12, 6);

    const shifted = proj.localToLonLat(150.5, -82.25, 10);
    const back = proj.lonLatToLocal(shifted.lon, shifted.lat, shifted.altitudeM);
    expect(back.x).toBeCloseTo(150.5, 4);
    expect(back.y).toBeCloseTo(-82.25, 4);
    expect(back.z).toBeCloseTo(10, 4);
  });

  it('computes accurate compass bearings and haversine distances', () => {
    const north = proj.localToLonLat(0, 100);
    const east = proj.localToLonLat(100, 0);

    const dNorth = LocalGeoProjection.haversineDistanceM(
      origin.lon,
      origin.lat,
      north.lon,
      north.lat
    );
    expect(dNorth).toBeGreaterThan(99);
    expect(dNorth).toBeLessThan(101);

    const northBearing = LocalGeoProjection.bearingDeg(
      origin.lon,
      origin.lat,
      north.lon,
      north.lat
    );
    const signedNorthErr = ((northBearing + 180) % 360) - 180;
    expect(Math.abs(signedNorthErr)).toBeLessThan(0.01);
    expect(
      LocalGeoProjection.bearingDeg(origin.lon, origin.lat, east.lon, east.lat)
    ).toBeCloseTo(90, 0);
  });

  it('normalizes CW polygon rings to CCW', () => {
    const cw: Array<[number, number]> = [
      [0, 0],
      [0, 10],
      [10, 10],
      [10, 0],
      [0, 0],
    ];
    expect(ringSignedArea(cw)).toBeLessThan(0);
    const ccw = normalizeCCWRing(cw);
    expect(ccw.length).toBe(4);
    expect(ringSignedArea(ccw)).toBeGreaterThan(0);
  });
});
