import { describe, it, expect } from 'vitest';
import { isPointInPolygon } from '../geoMath';
import {
  EGYPT_CENTER_LON,
  EGYPT_FOCUS_PHI,
  EGYPT_LAND_POLYGON,
  WORLD_LAND_POLYGONS,
  isLandCoordinate,
  sampleLandDots,
  createEgyptColorRule,
} from '../worldLandData';

describe('worldLandData', () => {
  describe('Egypt geographic region', () => {
    it('exports EGYPT_FOCUS_PHI oriented toward Egypt longitude', () => {
      expect(EGYPT_CENTER_LON).toBeCloseTo(30.8, 1);
      expect(EGYPT_FOCUS_PHI).toBeCloseTo(-0.55, 2);
    });

    it('matches mainland Egyptian cities and Sinai inside EGYPT_LAND_POLYGON', () => {
      const insideEgypt: Array<[string, number, number]> = [
        ['Cairo', 31.23, 30.04],
        ['Alexandria', 29.91, 31.2],
        ['Aswan', 32.9, 24.09],
        ['Siwa', 25.52, 29.2],
        ['Sharm El-Sheikh (Sinai)', 34.33, 27.91],
      ];

      for (const [, lon, lat] of insideEgypt) {
        expect(isPointInPolygon(lon, lat, EGYPT_LAND_POLYGON)).toBe(true);
        expect(isLandCoordinate(lon, lat)).toBe(true);
      }
    });

    it('excludes neighboring countries and surrounding seas from EGYPT_LAND_POLYGON', () => {
      const outsideEgypt: Array<[string, number, number]> = [
        ['Tripoli (Libya)', 13.19, 32.88],
        ['Khartoum (Sudan)', 32.55, 15.5],
        ['Riyadh (Saudi Arabia)', 46.7, 24.7],
        ['Amman (Jordan)', 35.9, 31.9],
        ['Mediterranean Sea', 30.0, 33.5],
        ['Red Sea', 36.0, 25.5],
      ];

      for (const [, lon, lat] of outsideEgypt) {
        expect(isPointInPolygon(lon, lat, EGYPT_LAND_POLYGON)).toBe(false);
      }
    });

    it('creates a polygon GlobeColorRule defaulting to Signal Cobalt #1753CB', () => {
      const defaultRule = createEgyptColorRule();
      expect(defaultRule.type).toBe('polygon');
      if (defaultRule.type === 'polygon') {
        expect(defaultRule.color).toBe('#1753CB');
        expect(defaultRule.ring).toBe(EGYPT_LAND_POLYGON);
        expect(defaultRule.id).toBe('egypt');
      }

      const customRule = createEgyptColorRule('#00ff88');
      expect(customRule.color).toBe('#00ff88');

      const tupleRule = createEgyptColorRule([1, 0.25, 0.1]);
      expect(tupleRule.color).toEqual([1, 0.25, 0.1]);
    });
  });

  describe('world continents and islands', () => {
    it('identifies major global landmass coordinates and rejects open oceans', () => {
      expect(WORLD_LAND_POLYGONS.length).toBeGreaterThanOrEqual(20);

      // Major land checks
      expect(isLandCoordinate(-74.0, 40.7)).toBe(true); // New York
      expect(isLandCoordinate(-46.6, -23.5)).toBe(true); // Sao Paulo
      expect(isLandCoordinate(-0.1, 51.5)).toBe(true); // London
      expect(isLandCoordinate(139.7, 35.7)).toBe(true); // Tokyo
      expect(isLandCoordinate(151.2, -33.8)).toBe(true); // Sydney
      expect(isLandCoordinate(47.5, -18.9)).toBe(true); // Madagascar

      // Open ocean checks
      expect(isLandCoordinate(-140.0, 0.0)).toBe(false); // Central Pacific
      expect(isLandCoordinate(-35.0, 25.0)).toBe(false); // Mid Atlantic
      expect(isLandCoordinate(75.0, -25.0)).toBe(false); // Indian Ocean
      expect(isLandCoordinate(36.0, 25.5)).toBe(false); // Red Sea
      expect(isLandCoordinate(18.0, 35.0)).toBe(false); // Mediterranean Sea
    });

    it('rejects non-finite and out-of-range coordinates safely', () => {
      expect(isLandCoordinate(Number.NaN, 30.0)).toBe(false);
      expect(isLandCoordinate(31.2, Number.NaN)).toBe(false);
      expect(isLandCoordinate(Number.POSITIVE_INFINITY, 0)).toBe(false);
      expect(isLandCoordinate(0, Number.NEGATIVE_INFINITY)).toBe(false);
      expect(isLandCoordinate(181, 0)).toBe(false);
      expect(isLandCoordinate(-181, 0)).toBe(false);
      expect(isLandCoordinate(30, 91)).toBe(false);
      expect(isLandCoordinate(30, -91)).toBe(false);
    });

    it('samples contiguous indexed land dots with Egypt coverage at 16000 sphere samples', () => {
      const dots = sampleLandDots(16000);
      expect(dots.length).toBeGreaterThan(4000);
      expect(dots.length).toBeLessThan(5500);

      for (let i = 0; i < dots.length; i++) {
        expect(dots[i].index).toBe(i);
      }

      const egyptDots = dots.filter((d) => isPointInPolygon(d.lon, d.lat, EGYPT_LAND_POLYGON));
      expect(egyptDots.length).toBeGreaterThanOrEqual(20);
      expect(egyptDots.length).toBeLessThanOrEqual(50);

      // Deterministic across invocations
      expect(sampleLandDots(16000)).toEqual(dots);
    });

    it('returns an empty array for non-positive or non-finite sample counts', () => {
      expect(sampleLandDots(0)).toEqual([]);
      expect(sampleLandDots(-100)).toEqual([]);
      expect(sampleLandDots(Number.NaN)).toEqual([]);
      expect(sampleLandDots(Number.POSITIVE_INFINITY)).toEqual([]);
    });
  });
});
