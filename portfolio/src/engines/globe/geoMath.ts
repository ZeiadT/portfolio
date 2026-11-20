import type {
  GeoBounds,
  GeoRing,
  GlobeColorInput,
  GlobeColorRule,
  GlobeDot,
  GlobeRgb,
} from './types';

export const DEFAULT_BASE_COLOR: GlobeRgb = [0.3, 0.3, 0.3];
export const DEFAULT_GLOW_COLOR: GlobeRgb = [0.15, 0.15, 0.15];
export const DEFAULT_ACCENT_HEX = '#ff4421';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface RawSphereSample {
  readonly lat: number;
  readonly lon: number;
  readonly position: readonly [number, number, number];
}

/**
 * Converts geographic latitude/longitude in degrees to a right-handed unit sphere vector.
 * (0, 0) -> +Z, (0, +90E) -> +X, (+90N, 0) -> +Y.
 */
export function latLonToUnitVector(
  latDeg: number,
  lonDeg: number
): readonly [number, number, number] {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const cosLat = Math.cos(lat);
  return [cosLat * Math.sin(lon), Math.sin(lat), cosLat * Math.cos(lon)];
}

/**
 * Converts a unit sphere vector back to geographic latitude/longitude in degrees.
 */
export function unitVectorToLatLon(
  x: number,
  y: number,
  z: number
): { lat: number; lon: number } {
  const clampedY = Math.max(-1, Math.min(1, y));
  const lat = Math.asin(clampedY) * RAD_TO_DEG;
  const lon = Math.atan2(x, z) * RAD_TO_DEG;
  return { lat, lon };
}

/**
 * Generates an approximately uniform Fibonacci lattice over the unit sphere.
 */
export function createFibonacciSpherePoints(samples: number): RawSphereSample[] {
  const count = Math.floor(samples);
  if (!Number.isFinite(count) || count <= 0) {
    return [];
  }

  const points: RawSphereSample[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const y = count === 1 ? 0 : 1 - (i / (count - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * GOLDEN_ANGLE;
    const x = Math.sin(theta) * radiusAtY;
    const z = Math.cos(theta) * radiusAtY;
    const { lat, lon } = unitVectorToLatLon(x, y, z);
    points[i] = {
      lat,
      lon,
      position: [x, y, z],
    };
  }
  return points;
}

/** Computes axis-aligned bounds for a geographic [lon, lat] ring. */
export function computeRingBounds(ring: GeoRing): GeoBounds {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return { minLon, maxLon, minLat, maxLat };
}

/**
 * Ray-casting point-in-polygon test in geographic [lon, lat] coordinates.
 */
export function isPointInPolygon(
  lon: number,
  lat: number,
  ring: GeoRing,
  bounds?: GeoBounds
): boolean {
  if (ring.length < 3) {
    return false;
  }

  if (bounds) {
    if (
      lon < bounds.minLon ||
      lon > bounds.maxLon ||
      lat < bounds.minLat ||
      lat > bounds.maxLat
    ) {
      return false;
    }
  }

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/**
 * Parses a hex string ('#rrggbb', '#rgb', with or without '#') or RGB tuple into [0, 1] RGB.
 */
export function parseGlobeColor(
  input: GlobeColorInput | undefined,
  fallback: GlobeRgb = DEFAULT_BASE_COLOR
): GlobeRgb {
  if (Array.isArray(input)) {
    if (
      input.length === 3 &&
      Number.isFinite(input[0]) &&
      Number.isFinite(input[1]) &&
      Number.isFinite(input[2])
    ) {
      return [clamp01(input[0]), clamp01(input[1]), clamp01(input[2])];
    }
    return fallback;
  }

  if (typeof input === 'string') {
    const raw = input.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(raw)) {
      const r = parseInt(raw[0] + raw[0], 16) / 255;
      const g = parseInt(raw[1] + raw[1], 16) / 255;
      const b = parseInt(raw[2] + raw[2], 16) / 255;
      return [r, g, b];
    }
    if (/^[0-9a-fA-F]{6}$/.test(raw)) {
      const r = parseInt(raw.slice(0, 2), 16) / 255;
      const g = parseInt(raw.slice(2, 4), 16) / 255;
      const b = parseInt(raw.slice(4, 6), 16) / 255;
      return [r, g, b];
    }
  }

  return fallback;
}

interface CompiledRule {
  readonly color: GlobeRgb;
  readonly matches: (dot: GlobeDot) => boolean;
}

function compileRules(rules: ReadonlyArray<GlobeColorRule>, baseRgb: GlobeRgb): CompiledRule[] {
  return rules.map((rule) => {
    const color = parseGlobeColor(rule.color, baseRgb);
    if (rule.type === 'polygon') {
      const bounds = computeRingBounds(rule.ring);
      return {
        color,
        matches: (dot) => isPointInPolygon(dot.lon, dot.lat, rule.ring, bounds),
      };
    }
    if (rule.type === 'indices') {
      const indexSet = rule.indices instanceof Set ? rule.indices : new Set(rule.indices);
      return {
        color,
        matches: (dot) => indexSet.has(dot.index),
      };
    }
    return {
      color,
      matches: rule.match,
    };
  });
}

/**
 * Resolves packed per-dot RGB colors and accent flags. Evaluates rules in order (last match wins).
 */
export function resolveDotColors(
  dots: ReadonlyArray<GlobeDot>,
  rules: ReadonlyArray<GlobeColorRule>,
  baseColor: GlobeColorInput
): { colors: Float32Array; accentFlags: Float32Array } {
  const baseRgb = parseGlobeColor(baseColor, DEFAULT_BASE_COLOR);
  const compiled = compileRules(rules, baseRgb);
  const colors = new Float32Array(dots.length * 3);
  const accentFlags = new Float32Array(dots.length);

  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    let r = baseRgb[0];
    let g = baseRgb[1];
    let b = baseRgb[2];
    let accented = 0;

    for (let k = 0; k < compiled.length; k++) {
      if (compiled[k].matches(dot)) {
        const c = compiled[k].color;
        r = c[0];
        g = c[1];
        b = c[2];
        accented = 1;
      }
    }

    const offset = i * 3;
    colors[offset] = r;
    colors[offset + 1] = g;
    colors[offset + 2] = b;
    accentFlags[i] = accented;
  }

  return { colors, accentFlags };
}
