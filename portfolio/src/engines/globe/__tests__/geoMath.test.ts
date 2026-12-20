import { describe, it, expect } from 'vitest';
import {
  DEFAULT_ACCENT_HEX,
  DEFAULT_BASE_COLOR,
  latLonToUnitVector,
  unitVectorToLatLon,
  createFibonacciSpherePoints,
  computeRingBounds,
  isPointInPolygon,
  parseGlobeColor,
  resolveDotColors,
} from '../geoMath';
import type { GeoRing, GlobeColorRule, GlobeDot } from '../types';

describe('globe geoMath', () => {
  describe('spherical conversions', () => {
    it('maps cardinal geographic coordinates to right-handed unit sphere vectors', () => {
      const origin = latLonToUnitVector(0, 0);
      expect(origin[0]).toBeCloseTo(0, 5);
      expect(origin[1]).toBeCloseTo(0, 5);
      expect(origin[2]).toBeCloseTo(1, 5);

      const east90 = latLonToUnitVector(0, 90);
      expect(east90[0]).toBeCloseTo(1, 5);
      expect(east90[1]).toBeCloseTo(0, 5);
      expect(east90[2]).toBeCloseTo(0, 5);

      const west90 = latLonToUnitVector(0, -90);
      expect(west90[0]).toBeCloseTo(-1, 5);
      expect(west90[1]).toBeCloseTo(0, 5);
      expect(west90[2]).toBeCloseTo(0, 5);

      const northPole = latLonToUnitVector(90, 0);
      expect(northPole[0]).toBeCloseTo(0, 5);
      expect(northPole[1]).toBeCloseTo(1, 5);
      expect(northPole[2]).toBeCloseTo(0, 5);
    });

    it('round-trips unit vectors back to geographic lat/lon within tolerance', () => {
      const cases: Array<[number, number]> = [
        [30.04, 31.23],
        [-33.86, 151.21],
        [40.71, -74.01],
        [-54.8, -68.3],
      ];

      for (const [lat, lon] of cases) {
        const vec = latLonToUnitVector(lat, lon);
        const result = unitVectorToLatLon(vec[0], vec[1], vec[2]);
        expect(result.lat).toBeCloseTo(lat, 4);
        expect(result.lon).toBeCloseTo(lon, 4);
      }
    });
  });

  describe('createFibonacciSpherePoints', () => {
    it('returns deterministic unit-length points with valid lat/lon bounds', () => {
      const pts = createFibonacciSpherePoints(500);
      expect(pts).toHaveLength(500);

      for (const pt of pts) {
        const len = Math.hypot(pt.position[0], pt.position[1], pt.position[2]);
        expect(len).toBeCloseTo(1, 5);
        expect(pt.lat).toBeGreaterThanOrEqual(-90);
        expect(pt.lat).toBeLessThanOrEqual(90);
        expect(pt.lon).toBeGreaterThanOrEqual(-180);
        expect(pt.lon).toBeLessThanOrEqual(180);
      }
    });

    it('returns empty array when samples <= 0', () => {
      expect(createFibonacciSpherePoints(0)).toEqual([]);
      expect(createFibonacciSpherePoints(-10)).toEqual([]);
    });

    it('handles single sample safely without NaN', () => {
      const pts = createFibonacciSpherePoints(1);
      expect(pts).toHaveLength(1);
      expect(Number.isNaN(pts[0].lat)).toBe(false);
      expect(Number.isNaN(pts[0].lon)).toBe(false);
    });
  });

  describe('isPointInPolygon', () => {
    const concaveL: GeoRing = [
      [0, 0],
      [10, 0],
      [10, 4],
      [4, 4],
      [4, 10],
      [0, 10],
      [0, 0],
    ];

    it('detects points inside and outside concave polygons', () => {
      const bounds = computeRingBounds(concaveL);
      expect(isPointInPolygon(2, 2, concaveL, bounds)).toBe(true);
      expect(isPointInPolygon(2, 8, concaveL, bounds)).toBe(true);
      expect(isPointInPolygon(8, 2, concaveL, bounds)).toBe(true);
      expect(isPointInPolygon(8, 8, concaveL, bounds)).toBe(false);
      expect(isPointInPolygon(-1, 5, concaveL, bounds)).toBe(false);
    });

    it('returns false for degenerate rings with fewer than 3 vertices', () => {
      expect(isPointInPolygon(0, 0, [])).toBe(false);
      expect(isPointInPolygon(0, 0, [[0, 0], [1, 1]])).toBe(false);
    });
  });

  describe('parseGlobeColor', () => {
    it('defaults DEFAULT_ACCENT_HEX to Signal Cobalt #1753CB', () => {
      expect(DEFAULT_ACCENT_HEX).toBe('#1753CB');
    });

    it('parses 6-digit hex, 3-digit hex, missing #, and RGB tuples', () => {
      const cobalt = parseGlobeColor('#1753CB');
      expect(cobalt[0]).toBeCloseTo(0x17 / 255, 3);
      expect(cobalt[1]).toBeCloseTo(0x53 / 255, 3);
      expect(cobalt[2]).toBeCloseTo(0xcb / 255, 3);

      const shortHex = parseGlobeColor('f42');
      expect(shortHex[0]).toBeCloseTo(1, 2);
      expect(shortHex[1]).toBeCloseTo(0x44 / 255, 3);
      expect(shortHex[2]).toBeCloseTo(0x22 / 255, 3);

      const clampedTuple = parseGlobeColor([1.5, -0.2, 0.5]);
      expect(clampedTuple).toEqual([1, 0, 0.5]);
    });

    it('falls back safely on invalid or non-finite color inputs', () => {
      expect(parseGlobeColor('not-a-color')).toEqual(DEFAULT_BASE_COLOR);
      expect(parseGlobeColor('#12345')).toEqual(DEFAULT_BASE_COLOR);
      expect(parseGlobeColor([Number.NaN, 0.5, 0.5])).toEqual(DEFAULT_BASE_COLOR);
    });
  });

  describe('resolveDotColors', () => {
    const sampleDots: GlobeDot[] = [
      { index: 0, lat: 30.04, lon: 31.23, position: latLonToUnitVector(30.04, 31.23) },
      { index: 1, lat: 31.2, lon: 29.9, position: latLonToUnitVector(31.2, 29.9) },
      { index: 2, lat: 48.85, lon: 2.35, position: latLonToUnitVector(48.85, 2.35) },
    ];

    it('fills baseColor and accentFlags=0 when no rules match', () => {
      const { colors, accentFlags } = resolveDotColors(sampleDots, [], [0.3, 0.3, 0.3]);
      expect(Array.from(accentFlags)).toEqual([0, 0, 0]);
      expect(colors[0]).toBeCloseTo(0.3, 5);
      expect(colors[4]).toBeCloseTo(0.3, 5);
      expect(colors[8]).toBeCloseTo(0.3, 5);
    });

    it('applies polygon, indices, and predicate rules with last-matching-rule precedence', () => {
      const box: GeoRing = [
        [28, 28],
        [33, 28],
        [33, 33],
        [28, 33],
        [28, 28],
      ];

      const rules: GlobeColorRule[] = [
        { type: 'polygon', ring: box, color: '#ff4421' },
        { type: 'indices', indices: new Set([1, 2]), color: '#00ff00' },
        { type: 'predicate', match: (d) => d.index === 2, color: [0.1, 0.2, 0.9] },
      ];

      const { colors, accentFlags } = resolveDotColors(sampleDots, rules, [0.3, 0.3, 0.3]);
      expect(Array.from(accentFlags)).toEqual([1, 1, 1]);

      // Dot 0 matched polygon (#ff4421)
      expect(colors[0]).toBeCloseTo(1, 2);
      expect(colors[1]).toBeCloseTo(68 / 255, 3);
      expect(colors[2]).toBeCloseTo(33 / 255, 3);

      // Dot 1 matched polygon first, then indices override (#00ff00)
      expect(colors[3]).toBeCloseTo(0, 5);
      expect(colors[4]).toBeCloseTo(1, 5);
      expect(colors[5]).toBeCloseTo(0, 5);

      // Dot 2 matched indices first, then predicate override ([0.1, 0.2, 0.9])
      expect(colors[6]).toBeCloseTo(0.1, 5);
      expect(colors[7]).toBeCloseTo(0.2, 5);
      expect(colors[8]).toBeCloseTo(0.9, 5);
    });
  });
});
