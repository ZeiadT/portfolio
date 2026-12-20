# Dot Globe Engine & Egypt Land Coloring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `cobe` with a self-contained `DotGlobeEngine` in `portfolio/src/engines/globe/` supporting ordered per-dot/region coloring rules (`polygon`, `indices`, `predicate`), and integrate it into `ProfileGlobeComponent` to highlight Egypt's land in `#ff4421` by default.

**Architecture:** `DotGlobeEngine` generates a deterministic Fibonacci sphere filtered to world landmass polygons (`[lon, lat]` rings written from scratch), resolves each land dot's RGB color in TypeScript via ordered `GlobeColorRule` layers (last match wins), and renders two Three.js draw calls (a dark Fresnel/halo sphere backdrop and SDF anti-aliased `THREE.Points` with `aColor` and `aAccent` vertex attributes). `ProfileGlobeComponent` retains its Bento DOM contract and delegates canvas rendering, slow auto-rotation (`0.001`/frame from `EGYPT_FOCUS_PHI = -0.55`), horizontal pointer drag, resize, and disposal to `DotGlobeEngine`.

**Tech Stack:** Vanilla TypeScript 5.7, Three.js 0.160.0 (`BufferGeometry`, `ShaderMaterial`, `Points`, `WebGLRenderer`), Vite 6, Tailwind CSS v4, Vitest 5 + happy-dom.

**Design Spec:** `docs/superpowers/specs/2026-11-20-dot-globe-egypt-coloring-design.md`

## Global Constraints

- **Zero New Dependencies**: Use already-installed `three` (`^0.160.0`) and browser Web/DOM APIs only. Never touch `portfolio/package.json` or `portfolio/package-lock.json`.
- **Zero Direct Copy**: Write every module from scratch; copy nothing from `cobe` or demo directories.
- **Engine Contract**: `DotGlobeEngine` implements `Engine` (`readonly id = 'dot-globe'`, `mount(container: HTMLElement): void`, `destroy(): void`, `resize(): void`) from `@/domain/types`.
- **File Boundaries**: Only touch `portfolio/src/engines/globe/**`, `portfolio/src/components/home/ProfileGlobe.ts`, `portfolio/src/components/home/__tests__/ProfileGlobe.test.ts`, `docs/superpowers/specs/2026-11-20-dot-globe-egypt-coloring-design.md`, and `docs/plans/049-dot-globe-egypt-coloring.md`. Do NOT touch `ProfileBio.ts`, `index.html`, `style.css`, `band/**`, `carousel/**`, or `ProjectsSection.ts`.
- **ProfileGlobe Compatibility**: Keep named exports `ProfileGlobeComponent` and `ProfileGlobe`, constructor `new ProfileGlobeComponent(location?: string, options?: ProfileGlobeOptions)`, DOM attributes `[data-bento-globe="true"]`, `[data-globe-subtitle]`, `[data-globe-title]`, `[data-globe-glow]`, `canvas[data-globe-canvas]`, default accent color `#ff4421`, `initialPhi = -0.55` (`EGYPT_FOCUS_PHI`), `theta = 0.3`, `scale = 1.2`, `mapSamples = 16000`, `autoRotateSpeed = 0.001`, horizontal pointer drag (`grab`/`grabbing`), graceful fallback when WebGL is unavailable, and zero-leak cleanup.
- **Strict TDD**: Every task writes failing tests first, verifies RED output, writes minimal clean code, verifies GREEN output, and commits.

---

### Task 1: Globe Types & Geographic / Color Math (`types.ts`, `geoMath.ts`)

**Files:**
- Create: `portfolio/src/engines/globe/types.ts`
- Create: `portfolio/src/engines/globe/geoMath.ts`
- Test: `portfolio/src/engines/globe/__tests__/geoMath.test.ts`

**Interfaces:**
- Produces:
  - `types.ts`: `GlobeColorInput`, `GlobeRgb`, `GlobeDot`, `GeoRing`, `GeoBounds`, `PolygonWithBounds`, `GlobeColorRule`, `DotGlobeEngineOptions`
  - `geoMath.ts`: `DEFAULT_BASE_COLOR`, `DEFAULT_GLOW_COLOR`, `DEFAULT_ACCENT_HEX`, `latLonToUnitVector`, `unitVectorToLatLon`, `createFibonacciSpherePoints`, `computeRingBounds`, `isPointInPolygon`, `parseGlobeColor`, `resolveDotColors`

- [ ] **Step 1: Write `portfolio/src/engines/globe/types.ts` contracts and failing `geoMath.test.ts` tests**

Create `portfolio/src/engines/globe/types.ts`:
```typescript
/** Normalized RGB tuple with channel values in [0, 1]. */
export type GlobeRgb = readonly [number, number, number];

/** Color input accepted by the dot-coloring API: hex string or normalized RGB tuple. */
export type GlobeColorInput = string | GlobeRgb;

/** Geographic polygon ring in [longitude, latitude] degrees. */
export type GeoRing = ReadonlyArray<readonly [lon: number, lat: number]>;

/** Axis-aligned geographic bounding box in degrees. */
export interface GeoBounds {
  readonly minLon: number;
  readonly maxLon: number;
  readonly minLat: number;
  readonly maxLat: number;
}

/** Geographic polygon paired with precomputed AABB bounds for fast containment rejection. */
export interface PolygonWithBounds {
  readonly ring: GeoRing;
  readonly bounds: GeoBounds;
}

/** Single land sample point on the unit sphere. */
export interface GlobeDot {
  readonly index: number;
  readonly lat: number;
  readonly lon: number;
  readonly position: readonly [number, number, number];
}

/** Ordered rule that assigns a color to matching land dots on the globe. */
export type GlobeColorRule =
  | {
      readonly type: 'polygon';
      readonly ring: GeoRing;
      readonly color: GlobeColorInput;
      readonly id?: string;
    }
  | {
      readonly type: 'indices';
      readonly indices: ReadonlyArray<number> | ReadonlySet<number>;
      readonly color: GlobeColorInput;
      readonly id?: string;
    }
  | {
      readonly type: 'predicate';
      readonly match: (dot: GlobeDot) => boolean;
      readonly color: GlobeColorInput;
      readonly id?: string;
    };

/** Configuration options for DotGlobeEngine. */
export interface DotGlobeEngineOptions {
  readonly baseColor?: GlobeColorInput;
  readonly glowColor?: GlobeColorInput;
  readonly colorRules?: ReadonlyArray<GlobeColorRule>;
  readonly mapSamples?: number;
  readonly dotSize?: number;
  readonly scale?: number;
  readonly initialPhi?: number;
  readonly theta?: number;
  readonly autoRotateSpeed?: number;
  readonly diffuse?: number;
  readonly mapBrightness?: number;
  readonly opacity?: number;
  readonly interactive?: boolean;
}
```

Create `portfolio/src/engines/globe/__tests__/geoMath.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import {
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
    it('parses 6-digit hex, 3-digit hex, missing #, and RGB tuples', () => {
      const vermilion = parseGlobeColor('#ff4421');
      expect(vermilion[0]).toBeCloseTo(1, 2);
      expect(vermilion[1]).toBeCloseTo(68 / 255, 3);
      expect(vermilion[2]).toBeCloseTo(33 / 255, 3);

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
```

- [ ] **Step 2: Run test to verify it fails (RED)**

Run in `portfolio/`:
`npx vitest run src/engines/globe/__tests__/geoMath.test.ts`
Expected: FAIL — `Failed to resolve import "../geoMath"`.

- [ ] **Step 3: Write minimal implementation `portfolio/src/engines/globe/geoMath.ts`**

```typescript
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
```

- [ ] **Step 4: Run test to verify it passes (GREEN)**

Run in `portfolio/`:
`npx vitest run src/engines/globe/__tests__/geoMath.test.ts`
Expected: PASS (all assertions pass with zero warnings).

- [ ] **Step 5: Commit Task 1**

```bash
git add portfolio/src/engines/globe/types.ts portfolio/src/engines/globe/geoMath.ts portfolio/src/engines/globe/__tests__/geoMath.test.ts
git commit -m "feat(globe): add dot globe domain contracts and geographic color math"
```

---

### Task 2: World Landmass Polygons & Egypt Land Region (`worldLandData.ts`)

**Files:**
- Create: `portfolio/src/engines/globe/worldLandData.ts`
- Test: `portfolio/src/engines/globe/__tests__/worldLandData.test.ts`

**Interfaces:**
- Consumes: `types.ts` (`GeoRing`, `GlobeColorInput`, `GlobeColorRule`, `GlobeDot`, `PolygonWithBounds`), `geoMath.ts` (`computeRingBounds`, `createFibonacciSpherePoints`, `isPointInPolygon`, `DEFAULT_ACCENT_HEX`)
- Produces: `EGYPT_CENTER_LON`, `EGYPT_FOCUS_PHI`, `EGYPT_LAND_POLYGON`, `WORLD_LAND_POLYGONS`, `isLandCoordinate`, `sampleLandDots`, `createEgyptColorRule`

- [ ] **Step 1: Write failing `portfolio/src/engines/globe/__tests__/worldLandData.test.ts`**

```typescript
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

    it('creates a polygon GlobeColorRule defaulting to #ff4421', () => {
      const defaultRule = createEgyptColorRule();
      expect(defaultRule.type).toBe('polygon');
      if (defaultRule.type === 'polygon') {
        expect(defaultRule.color).toBe('#ff4421');
        expect(defaultRule.ring).toBe(EGYPT_LAND_POLYGON);
        expect(defaultRule.id).toBe('egypt');
      }

      const customRule = createEgyptColorRule('#00ff88');
      expect(customRule.color).toBe('#00ff88');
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
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails (RED)**

Run in `portfolio/`:
`npx vitest run src/engines/globe/__tests__/worldLandData.test.ts`
Expected: FAIL — `Failed to resolve import "../worldLandData"`.

- [ ] **Step 3: Write `portfolio/src/engines/globe/worldLandData.ts`**

```typescript
import {
  computeRingBounds,
  createFibonacciSpherePoints,
  DEFAULT_ACCENT_HEX,
  isPointInPolygon,
} from './geoMath';
import type {
  GeoRing,
  GlobeColorInput,
  GlobeColorRule,
  GlobeDot,
  PolygonWithBounds,
} from './types';

export const EGYPT_CENTER_LON = 30.8;
/** Initial globe yaw (radians) placing Egypt/EMEA cleanly in view on mount. */
export const EGYPT_FOCUS_PHI = -0.55;

/** Geographic boundary of Egypt (mainland + Sinai Peninsula) in [lon, lat] degrees. */
export const EGYPT_LAND_POLYGON: GeoRing = [
  [25.15, 31.57],
  [27.24, 31.35],
  [29.9, 31.22],
  [31.1, 31.58],
  [32.3, 31.27],
  [34.22, 31.32],
  [34.92, 29.5],
  [34.72, 29.02],
  [34.47, 28.08],
  [34.26, 27.73],
  [33.65, 28.25],
  [33.18, 29.05],
  [32.58, 29.96],
  [32.54, 29.96],
  [33.05, 28.35],
  [33.83, 27.23],
  [34.88, 25.1],
  [35.5, 24.0],
  [36.85, 22.0],
  [25.0, 22.0],
  [25.0, 28.0],
  [24.75, 29.8],
  [25.0, 30.2],
  [25.15, 31.57],
];

const RAW_WORLD_RINGS: ReadonlyArray<GeoRing> = [
  // Africa (includes Suez -> Sinai boundary while keeping Mediterranean and Red Sea open)
  [
    [-5.6, 35.9], [10.0, 37.3], [11.5, 33.0], [20.0, 32.5], [25.15, 31.57],
    [29.9, 31.22], [32.3, 31.27], [34.22, 31.32], [34.92, 29.5], [34.26, 27.73],
    [33.18, 29.05], [32.54, 29.96], [33.83, 27.23], [36.85, 22.0], [38.0, 19.0],
    [43.3, 12.6], [51.4, 11.9], [49.0, 5.0], [41.5, -1.5], [40.5, -10.5],
    [35.5, -18.0], [33.0, -26.0], [28.0, -33.0], [20.0, -34.8], [18.3, -34.1],
    [14.5, -22.5], [12.0, -15.5], [12.2, -6.0], [9.4, 1.0], [8.5, 4.5],
    [2.5, 6.4], [-8.0, 4.5], [-13.5, 8.5], [-17.5, 14.7], [-16.0, 21.0],
    [-13.0, 28.0], [-6.0, 35.7], [-5.6, 35.9],
  ],
  // Europe (Iberia, mainland, Italy, Greece, Scandinavia, Baltic Sea cutout, Black Sea north)
  [
    [-9.5, 38.7], [-9.3, 43.0], [-2.0, 43.4], [-4.8, 48.4], [2.0, 51.0],
    [8.5, 54.0], [8.0, 57.1], [12.6, 55.7], [12.6, 57.5], [10.6, 59.9],
    [5.0, 60.4], [10.0, 64.5], [18.0, 69.5], [28.0, 71.1], [32.0, 69.0],
    [40.0, 67.5], [44.0, 65.5], [58.0, 69.0], [60.0, 60.0], [55.0, 52.0],
    [47.0, 46.0], [38.5, 47.0], [34.0, 45.0], [30.5, 46.5], [28.0, 42.5],
    [29.0, 41.0], [26.0, 40.5], [23.8, 38.0], [22.5, 36.5], [20.0, 39.5],
    [14.0, 45.5], [12.5, 44.0], [16.0, 41.0], [18.5, 40.0], [15.7, 38.0],
    [12.5, 41.8], [9.0, 44.4], [5.0, 43.3], [3.2, 42.4], [-0.5, 38.5],
    [-5.4, 36.0], [-9.0, 37.0], [-9.5, 38.7],
  ],
  // Asia (Anatolia, Levant east of Sinai, Arabia, India, Indochina, East Asia, Siberia)
  [
    [26.2, 40.0], [36.0, 41.5], [41.5, 41.6], [45.0, 43.0], [49.0, 46.0],
    [55.0, 52.0], [60.0, 60.0], [58.0, 69.0], [72.0, 73.0], [88.0, 73.5],
    [104.0, 77.7], [126.0, 73.5], [142.0, 71.0], [165.0, 69.5], [179.0, 66.5],
    [171.0, 60.5], [162.0, 55.0], [156.5, 51.0], [155.0, 58.0], [140.0, 59.5],
    [136.0, 54.0], [140.0, 49.0], [135.0, 44.0], [129.0, 40.0], [129.0, 35.1],
    [126.2, 34.5], [126.5, 37.5], [121.5, 39.0], [118.0, 39.0], [122.0, 37.0],
    [120.5, 32.0], [122.0, 29.5], [119.5, 25.0], [114.0, 22.2], [108.5, 21.5],
    [109.2, 13.0], [105.0, 8.6], [100.5, 13.5], [103.8, 1.3], [98.5, 8.0],
    [96.5, 16.5], [92.0, 21.5], [87.0, 21.5], [80.3, 13.0], [77.5, 8.1],
    [72.8, 19.0], [68.5, 23.5], [62.0, 25.2], [56.5, 25.5], [51.0, 26.0],
    [48.5, 30.0], [50.0, 26.5], [56.2, 26.2], [59.8, 22.5], [54.0, 17.0],
    [45.0, 12.8], [43.3, 12.7], [39.0, 21.5], [34.9, 29.5], [34.2, 31.3],
    [35.9, 34.0], [36.0, 36.8], [30.0, 36.2], [27.0, 38.4], [26.2, 40.0],
  ],
  // North America (with Hudson Bay & Gulf of Mexico)
  [
    [-168.0, 65.6], [-161.0, 70.5], [-141.0, 69.8], [-128.0, 70.5], [-108.0, 69.0],
    [-94.0, 69.0], [-87.0, 66.0], [-94.0, 62.5], [-94.0, 58.0], [-86.0, 55.0],
    [-80.0, 51.2], [-78.0, 56.0], [-78.0, 62.5], [-65.0, 60.0], [-56.0, 52.0],
    [-60.0, 46.0], [-67.0, 45.0], [-70.5, 41.6], [-75.5, 35.5], [-80.2, 25.2],
    [-82.5, 27.5], [-84.5, 30.0], [-90.0, 29.0], [-97.2, 26.0], [-96.0, 19.2],
    [-90.5, 21.4], [-87.0, 21.3], [-88.2, 15.8], [-83.3, 14.8], [-83.0, 10.0],
    [-77.5, 8.2], [-79.5, 9.0], [-85.5, 10.5], [-92.2, 14.5], [-105.5, 20.5],
    [-110.0, 23.0], [-114.5, 31.5], [-112.5, 27.5], [-114.0, 28.0], [-117.1, 32.5],
    [-122.5, 37.8], [-124.5, 48.3], [-135.0, 58.0], [-149.0, 60.5], [-162.0, 55.0],
    [-166.0, 59.5], [-168.0, 65.6],
  ],
  // South America
  [
    [-77.5, 8.2], [-75.5, 10.8], [-71.5, 12.2], [-62.0, 10.6], [-50.0, 1.5],
    [-35.0, -6.0], [-38.5, -13.0], [-41.0, -22.0], [-48.5, -28.0], [-53.5, -34.0],
    [-58.0, -38.5], [-65.0, -43.0], [-67.5, -54.5], [-73.5, -52.0], [-74.0, -44.0],
    [-71.6, -33.0], [-70.5, -18.5], [-77.5, -12.0], [-81.3, -4.5], [-78.5, 2.5],
    [-77.5, 8.2],
  ],
  // Australia
  [
    [113.5, -22.0], [122.2, -17.5], [130.5, -12.0], [136.8, -12.2], [136.0, -15.5],
    [141.0, -17.5], [142.5, -10.7], [145.5, -15.5], [150.5, -22.5], [153.5, -28.2],
    [150.0, -37.5], [144.8, -38.5], [138.0, -35.5], [132.0, -32.0], [124.0, -34.0],
    [115.1, -34.3], [114.0, -27.5], [113.5, -22.0],
  ],
  // Greenland
  [
    [-44.0, 60.0], [-52.0, 64.0], [-53.0, 70.0], [-68.0, 76.5], [-60.0, 81.5],
    [-28.0, 83.2], [-18.0, 79.0], [-22.0, 70.5], [-36.0, 65.5], [-44.0, 60.0],
  ],
  // Madagascar
  [[49.3, -12.0], [50.4, -15.5], [47.5, -25.0], [44.0, -25.2], [43.3, -21.0], [46.5, -15.5], [49.3, -12.0]],
  // Great Britain & Ireland
  [[-5.5, 50.1], [1.7, 51.2], [1.7, 52.8], [-1.5, 55.5], [-2.0, 57.7], [-5.0, 58.6], [-6.0, 56.5], [-3.2, 54.0], [-5.0, 51.7], [-5.5, 50.1]],
  [[-10.2, 51.7], [-6.2, 52.2], [-5.8, 55.2], [-9.5, 54.3], [-10.2, 51.7]],
  // Iceland
  [[-24.0, 65.5], [-18.0, 66.4], [-13.6, 65.2], [-16.0, 63.8], [-22.5, 63.9], [-24.0, 65.5]],
  // Japan (Honshu/Kyushu/Shikoku + Hokkaido)
  [[130.0, 31.3], [131.0, 33.8], [135.5, 34.7], [139.8, 35.4], [141.0, 38.3], [141.5, 41.3], [140.0, 41.5], [137.0, 37.0], [132.0, 34.5], [130.0, 31.3]],
  [[140.0, 42.0], [141.8, 45.4], [145.5, 43.3], [143.0, 42.0], [140.0, 42.0]],
  // Sumatra, Java, Borneo, New Guinea, Philippines, Sri Lanka, Taiwan
  [[95.3, 5.5], [99.5, 3.5], [105.8, -5.8], [102.5, -4.0], [97.5, 1.5], [95.3, 5.5]],
  [[105.5, -6.3], [114.5, -8.0], [114.2, -7.0], [106.0, -6.0], [105.5, -6.3]],
  [[109.0, 1.5], [117.5, 6.8], [118.8, 1.0], [115.0, -3.8], [110.2, -3.0], [109.0, 1.5]],
  [[131.0, -1.5], [141.0, -2.6], [150.5, -10.2], [143.0, -9.0], [137.5, -8.2], [132.5, -4.0], [131.0, -1.5]],
  [[120.0, 18.4], [122.4, 17.0], [122.0, 13.5], [120.2, 14.5], [120.0, 18.4]],
  [[124.5, 9.5], [126.5, 8.0], [125.5, 5.6], [122.0, 7.0], [124.5, 9.5]],
  [[79.7, 9.6], [81.8, 7.5], [80.5, 6.0], [79.7, 8.0], [79.7, 9.6]],
  [[120.1, 22.0], [121.9, 25.1], [121.0, 25.2], [120.1, 23.5], [120.1, 22.0]],
  // New Zealand (North + South)
  [[172.7, -34.4], [178.5, -37.7], [175.2, -41.4], [173.8, -39.0], [172.7, -34.4]],
  [[166.5, -46.2], [170.8, -45.8], [174.2, -41.6], [171.5, -42.5], [166.5, -46.2]],
  // Cuba & Hispaniola
  [[-84.9, 21.9], [-79.0, 22.8], [-74.2, 20.2], [-77.5, 19.9], [-84.9, 21.9]],
  [[-74.4, 18.5], [-71.5, 19.8], [-68.4, 18.6], [-71.5, 17.8], [-74.4, 18.5]],
  // Arctic & North Atlantic Islands (Baffin, Victoria, Ellesmere, Newfoundland)
  [[-82.0, 73.5], [-64.0, 67.0], [-65.0, 62.5], [-77.0, 65.5], [-85.0, 70.5], [-82.0, 73.5]],
  [[-118.0, 71.5], [-102.0, 71.5], [-105.0, 69.0], [-116.0, 69.5], [-118.0, 71.5]],
  [[-88.0, 82.0], [-62.0, 82.5], [-78.0, 76.5], [-88.0, 78.0], [-88.0, 82.0]],
  [[-59.2, 47.8], [-55.5, 51.5], [-52.7, 47.5], [-56.0, 46.8], [-59.2, 47.8]],
  // Tasmania, Sakhalin, Sicily, Sardinia
  [[144.8, -40.8], [148.3, -41.0], [147.2, -43.4], [145.0, -42.5], [144.8, -40.8]],
  [[141.8, 54.2], [143.5, 49.5], [142.0, 46.0], [141.5, 50.0], [141.8, 54.2]],
  [[12.4, 38.1], [15.6, 38.2], [15.1, 36.7], [12.4, 37.8], [12.4, 38.1]],
  [[8.1, 41.2], [9.8, 40.9], [9.5, 39.0], [8.3, 39.2], [8.1, 41.2]],
  // Antarctica
  [
    [-180, -78], [-120, -74], [-62, -64], [-56, -65], [-35, -76],
    [0, -70], [45, -68], [90, -66], [135, -67], [170, -72],
    [180, -78], [180, -90], [-180, -90], [-180, -78],
  ],
];

export const WORLD_LAND_POLYGONS: ReadonlyArray<PolygonWithBounds> = RAW_WORLD_RINGS.map((ring) => ({
  ring,
  bounds: computeRingBounds(ring),
}));

/** Returns true when a geographic [lon, lat] coordinate lies on land. */
export function isLandCoordinate(lon: number, lat: number): boolean {
  for (let i = 0; i < WORLD_LAND_POLYGONS.length; i++) {
    const poly = WORLD_LAND_POLYGONS[i];
    if (isPointInPolygon(lon, lat, poly.ring, poly.bounds)) {
      return true;
    }
  }
  return false;
}

/**
 * Generates deterministic land-only Fibonacci globe dots with contiguous indices [0..N-1].
 */
export function sampleLandDots(samples: number): GlobeDot[] {
  const raw = createFibonacciSpherePoints(samples);
  const landDots: GlobeDot[] = [];
  for (let i = 0; i < raw.length; i++) {
    const pt = raw[i];
    if (isLandCoordinate(pt.lon, pt.lat)) {
      landDots.push({
        index: landDots.length,
        lat: pt.lat,
        lon: pt.lon,
        position: pt.position,
      });
    }
  }
  return landDots;
}

/** Creates a GlobeColorRule targeting Egypt's land polygon. */
export function createEgyptColorRule(color: GlobeColorInput = DEFAULT_ACCENT_HEX): GlobeColorRule {
  return {
    id: 'egypt',
    type: 'polygon',
    ring: EGYPT_LAND_POLYGON,
    color,
  };
}
```

- [ ] **Step 4: Run test to verify it passes (GREEN)**

Run in `portfolio/`:
`npx vitest run src/engines/globe/__tests__/worldLandData.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Task 2**

```bash
git add portfolio/src/engines/globe/worldLandData.ts portfolio/src/engines/globe/__tests__/worldLandData.test.ts
git commit -m "feat(globe): add world landmass polygons and Egypt region data"
```

---

### Task 3: Three.js Shaders & Self-Contained `DotGlobeEngine` (`globeShaders.ts`, `DotGlobeEngine.ts`, `index.ts`)

**Files:**
- Create: `portfolio/src/engines/globe/globeShaders.ts`
- Create: `portfolio/src/engines/globe/DotGlobeEngine.ts`
- Create: `portfolio/src/engines/globe/index.ts`
- Test: `portfolio/src/engines/globe/__tests__/DotGlobeEngine.test.ts`

**Interfaces:**
- Consumes: `Engine` from `@/domain/types`, `types.ts`, `geoMath.ts`, `worldLandData.ts`
- Produces:
  - `globeShaders.ts`: `GLOBE_BACKDROP_VERT`, `GLOBE_BACKDROP_FRAG`, `GLOBE_DOTS_VERT`, `GLOBE_DOTS_FRAG`, `createGlobeBackdropMaterial`, `createGlobeDotsMaterial`
  - `DotGlobeEngine.ts`: `DotGlobeEngine` implementing `Engine` (`readonly id = 'dot-globe'`, `mount(container)`, `destroy()`, `resize()`, `setColorRules(rules)`, `setRotation(phi, theta?)`, `getPhi()`, `getTheta()`, `getDots()`)
  - `index.ts`: barrel re-exports

- [ ] **Step 1: Write failing `portfolio/src/engines/globe/__tests__/DotGlobeEngine.test.ts`**

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { DotGlobeEngine } from '../DotGlobeEngine';
import { createEgyptColorRule, EGYPT_FOCUS_PHI } from '../worldLandData';
import type { GlobeColorRule } from '../types';

function createMockWebGLRenderer() {
  const dispose = vi.fn();
  const setPixelRatio = vi.fn();
  const setSize = vi.fn();
  const setClearColor = vi.fn();
  const render = vi.fn();
  return {
    instance: { dispose, setPixelRatio, setSize, setClearColor, render },
    dispose,
    setPixelRatio,
    setSize,
    render,
  };
}

describe('DotGlobeEngine', () => {
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 320 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 320 });
    document.body.appendChild(container);
  });

  function mockWebGLEnvironment() {
    const mock = createMockWebGLRenderer();
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type === 'webgl2' || type === 'webgl') {
        return {} as unknown as WebGLRenderingContext;
      }
      return origGetContext ? origGetContext.apply(this, [type, ...args] as any) : null;
    });
    vi.spyOn(THREE, 'WebGLRenderer').mockImplementation(() => mock.instance as any);
    return mock;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('implements the Engine contract with id "dot-globe"', () => {
    const engine = new DotGlobeEngine();
    expect(engine.id).toBe('dot-globe');
    expect(typeof engine.mount).toBe('function');
    expect(typeof engine.destroy).toBe('function');
    expect(typeof engine.resize).toBe('function');
  });

  it('creates and removes an owned canvas when mounted into an empty container', () => {
    mockWebGLEnvironment();
    const engine = new DotGlobeEngine();
    engine.mount(container);

    const canvas = container.querySelector('canvas');
    expect(canvas).toBeTruthy();
    expect(canvas?.style.cursor).toBe('grab');

    engine.destroy();
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('reuses an existing canvas inside container without removing it on destroy', () => {
    mockWebGLEnvironment();
    const existingCanvas = document.createElement('canvas');
    existingCanvas.setAttribute('data-globe-canvas', '');
    container.appendChild(existingCanvas);

    const engine = new DotGlobeEngine();
    engine.mount(container);

    expect(container.querySelectorAll('canvas')).toHaveLength(1);
    expect(container.querySelector('canvas')).toBe(existingCanvas);

    engine.destroy();
    expect(container.querySelector('canvas')).toBe(existingCanvas);
  });

  it('initializes oriented toward Egypt (EGYPT_FOCUS_PHI) and auto-rotates slowly', () => {
    mockWebGLEnvironment();
    let rafCallback: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallback = cb;
      return 1;
    });

    const engine = new DotGlobeEngine({
      colorRules: [createEgyptColorRule('#ff4421')],
    });
    engine.mount(container);

    const initialPhi = engine.getPhi();
    expect(initialPhi).toBeCloseTo(EGYPT_FOCUS_PHI, 4);

    // Advance one animation frame
    expect(rafCallback).not.toBeNull();
    rafCallback!(16);
    const delta = engine.getPhi() - initialPhi;
    expect(delta).toBeGreaterThan(0);
    expect(delta).toBeLessThanOrEqual(0.002);

    engine.destroy();
  });

  it('supports runtime setColorRules() and exposes land dots', () => {
    mockWebGLEnvironment();
    const engine = new DotGlobeEngine({ mapSamples: 4000 });
    engine.mount(container);

    const dots = engine.getDots();
    expect(dots.length).toBeGreaterThan(900);

    const customRules: GlobeColorRule[] = [
      { type: 'indices', indices: [0, 1, 2], color: '#00ffaa' },
    ];
    expect(() => engine.setColorRules(customRules)).not.toThrow();

    engine.destroy();
  });

  it('handles pointer drag physics and cursor states cleanly', () => {
    mockWebGLEnvironment();
    const engine = new DotGlobeEngine();
    engine.mount(container);

    const canvas = container.querySelector('canvas')!;
    const startPhi = engine.getPhi();

    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, pointerId: 1 }));
    expect(canvas.style.cursor).toBe('grabbing');

    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, pointerId: 1 }));
    expect(engine.getPhi()).toBeGreaterThan(startPhi);

    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: 200, pointerId: 1 }));
    expect(canvas.style.cursor).toBe('grab');

    engine.destroy();
  });

  it('updates renderer dimensions on resize()', () => {
    const mock = mockWebGLEnvironment();

    const engine = new DotGlobeEngine();
    engine.mount(container);

    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 400 });
    engine.resize();

    expect(mock.setSize).toHaveBeenCalledWith(400, 400, false);
    engine.destroy();
  });

  it('gracefully falls back without throwing when WebGL is unavailable or throws', () => {
    const engine = new DotGlobeEngine();
    expect(() => engine.mount(container)).not.toThrow();
    expect(container.querySelector('canvas')).toBeTruthy();
    expect(() => engine.resize()).not.toThrow();
    expect(() => engine.setColorRules([createEgyptColorRule()])).not.toThrow();
    expect(() => engine.destroy()).not.toThrow();

    mockWebGLEnvironment();
    vi.mocked(THREE.WebGLRenderer).mockImplementationOnce(() => {
      throw new Error('WebGL unavailable');
    });
    const throwingEngine = new DotGlobeEngine();
    expect(() => throwingEngine.mount(container)).not.toThrow();
    expect(() => throwingEngine.destroy()).not.toThrow();
  });

  it('disposes WebGL resources, rAF, and event listeners on destroy and is idempotent', () => {
    const mock = mockWebGLEnvironment();
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    const windowRemoveSpy = vi.spyOn(window, 'removeEventListener');

    const engine = new DotGlobeEngine();
    engine.mount(container);
    const canvas = container.querySelector('canvas')!;
    const canvasRemoveSpy = vi.spyOn(canvas, 'removeEventListener');

    engine.destroy();

    expect(cancelSpy).toHaveBeenCalled();
    expect(mock.dispose).toHaveBeenCalledTimes(1);
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function));
    expect(windowRemoveSpy).toHaveBeenCalledWith('resize', expect.any(Function));

    expect(() => {
      engine.destroy();
      engine.destroy();
    }).not.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails (RED)**

Run in `portfolio/`:
`npx vitest run src/engines/globe/__tests__/DotGlobeEngine.test.ts`
Expected: FAIL — `Failed to resolve import "../DotGlobeEngine"`.

- [ ] **Step 3: Implement `globeShaders.ts`, `DotGlobeEngine.ts`, and `index.ts`**

Create `portfolio/src/engines/globe/globeShaders.ts`:
```typescript
import * as THREE from 'three';
import type { GlobeRgb } from './types';

export const GLOBE_BACKDROP_VERT = /* glsl */ `
varying vec2 vLocalPos;

void main() {
  vLocalPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GLOBE_BACKDROP_FRAG = /* glsl */ `
precision highp float;

uniform float uRadius;
uniform vec3 uBaseColor;
uniform vec3 uGlowColor;
uniform float uOpacity;

varying vec2 vLocalPos;

void main() {
  float r = length(vLocalPos) / max(uRadius, 0.001);
  if (r > 1.35) {
    discard;
  }

  float edgeMask = 1.0 - smoothstep(0.985, 1.015, r);
  float nz = sqrt(max(0.0, 1.0 - min(r * r, 1.0)));

  vec3 sphereColor =
    uBaseColor * (pow(nz, 0.4) * 0.25 + 0.08) +
    pow(1.0 - nz, 4.0) * uGlowColor * 1.4;

  float haloDist = max(0.0, r - 1.0);
  float halo = exp(-haloDist * 7.5) * 0.35 * (1.0 - smoothstep(1.0, 1.35, r));

  vec3 color = mix(uGlowColor * halo, sphereColor, edgeMask);
  float alpha = max(edgeMask * 0.92, halo) * uOpacity;

  gl_FragColor = vec4(color, alpha);
}
`;

export const GLOBE_DOTS_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aAccent;

uniform float uPhi;
uniform float uTheta;
uniform float uRadius;
uniform float uDotSize;
uniform float uPixelRatio;
uniform float uMapBrightness;
uniform float uDiffuse;

varying vec3 vColor;
varying float vAlpha;
varying float vShade;

void main() {
  float cosPhi = cos(uPhi);
  float sinPhi = sin(uPhi);
  float cosTheta = cos(uTheta);
  float sinTheta = sin(uTheta);

  // Rotate around Y by phi
  float x1 = position.x * cosPhi + position.z * sinPhi;
  float z1 = -position.x * sinPhi + position.z * cosPhi;
  float y1 = position.y;

  // Tilt around X by theta (positive tilts North Pole toward viewer)
  float y2 = y1 * cosTheta - z1 * sinTheta;
  float z2 = y1 * sinTheta + z1 * cosTheta;

  if (z2 < -0.05) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vColor = aColor;
    vAlpha = 0.0;
    vShade = 0.0;
    return;
  }

  float limb = clamp(z2, 0.0, 1.0);
  float brightnessFactor = pow(limb, clamp(uMapBrightness * 0.14, 0.25, 1.5));
  float baseShade = mix(0.35, 0.9 + 0.2 * uDiffuse, brightnessFactor);
  float accentShade = mix(0.75, 1.15, brightnessFactor);

  vColor = aColor;
  vAlpha = smoothstep(-0.05, 0.22, z2);
  vShade = mix(baseShade, accentShade, aAccent);

  vec4 mvPos = modelViewMatrix * vec4(x1 * uRadius, y2 * uRadius, 0.01, 1.0);
  gl_Position = projectionMatrix * mvPos;
  gl_PointSize = uDotSize * uPixelRatio * (0.85 + 0.15 * limb);
}
`;

export const GLOBE_DOTS_FRAG = /* glsl */ `
precision highp float;

uniform float uOpacity;

varying vec3 vColor;
varying float vAlpha;
varying float vShade;

void main() {
  if (vAlpha <= 0.001) {
    discard;
  }

  float dist = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float circleMask = 1.0 - smoothstep(0.68, 1.0, dist);
  if (circleMask <= 0.001) {
    discard;
  }

  gl_FragColor = vec4(vColor * vShade, circleMask * vAlpha * uOpacity);
}
`;

export interface GlobeBackdropMaterialConfig {
  radius: number;
  baseColor: GlobeRgb;
  glowColor: GlobeRgb;
  opacity: number;
}

export function createGlobeBackdropMaterial(
  config: GlobeBackdropMaterialConfig
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: GLOBE_BACKDROP_VERT,
    fragmentShader: GLOBE_BACKDROP_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uRadius: { value: config.radius },
      uBaseColor: { value: new THREE.Vector3(...config.baseColor) },
      uGlowColor: { value: new THREE.Vector3(...config.glowColor) },
      uOpacity: { value: config.opacity },
    },
  });
}

export interface GlobeDotsMaterialConfig {
  phi: number;
  theta: number;
  radius: number;
  dotSize: number;
  pixelRatio: number;
  mapBrightness: number;
  diffuse: number;
  opacity: number;
}

export function createGlobeDotsMaterial(config: GlobeDotsMaterialConfig): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: GLOBE_DOTS_VERT,
    fragmentShader: GLOBE_DOTS_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uPhi: { value: config.phi },
      uTheta: { value: config.theta },
      uRadius: { value: config.radius },
      uDotSize: { value: config.dotSize },
      uPixelRatio: { value: config.pixelRatio },
      uMapBrightness: { value: config.mapBrightness },
      uDiffuse: { value: config.diffuse },
      uOpacity: { value: config.opacity },
    },
  });
}
```

Create `portfolio/src/engines/globe/DotGlobeEngine.ts`:
```typescript
import * as THREE from 'three';
import type { Engine } from '@/domain/types';
import {
  DEFAULT_BASE_COLOR,
  DEFAULT_GLOW_COLOR,
  parseGlobeColor,
  resolveDotColors,
} from './geoMath';
import { createGlobeBackdropMaterial, createGlobeDotsMaterial } from './globeShaders';
import type { DotGlobeEngineOptions, GlobeColorRule, GlobeDot, GlobeRgb } from './types';
import { EGYPT_FOCUS_PHI, sampleLandDots } from './worldLandData';

const BASE_SPHERE_RADIUS = 0.8;
const DEFAULT_MAP_SAMPLES = 16000;
const DEFAULT_SCALE = 1.2;
const DEFAULT_THETA = 0.3;
const DEFAULT_AUTO_ROTATE_SPEED = 0.001;
const DEFAULT_DOT_SIZE = 3.2;
const DEFAULT_DIFFUSE = 1.2;
const DEFAULT_MAP_BRIGHTNESS = 6;
const DEFAULT_OPACITY = 1;
const DRAG_SENSITIVITY = 200;

/**
 * Self-contained 3D dotted globe engine built with Three.js Points + ShaderMaterial.
 * Supports per-dot and geographic region coloring via ordered GlobeColorRule layers.
 */
export class DotGlobeEngine implements Engine {
  public readonly id = 'dot-globe';

  private baseColor: GlobeRgb;
  private glowColor: GlobeRgb;
  private colorRules: ReadonlyArray<GlobeColorRule>;
  private readonly mapSamples: number;
  private readonly dotSize: number;
  private readonly scale: number;
  private readonly initialPhi: number;
  private readonly autoRotateSpeed: number;
  private readonly diffuse: number;
  private readonly mapBrightness: number;
  private readonly opacity: number;
  private readonly interactive: boolean;

  private phi: number;
  private theta: number;
  private pointerStartX: number | null = null;
  private pointerOffset = 0;

  private container: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ownsCanvas = false;
  private dots: GlobeDot[] = [];

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.OrthographicCamera | null = null;
  private backdropGeo: THREE.PlaneGeometry | null = null;
  private backdropMat: THREE.ShaderMaterial | null = null;
  private pointsGeo: THREE.BufferGeometry | null = null;
  private pointsMat: THREE.ShaderMaterial | null = null;
  private colorAttr: THREE.BufferAttribute | null = null;
  private accentAttr: THREE.BufferAttribute | null = null;

  private animFrameId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(options: DotGlobeEngineOptions = {}) {
    this.baseColor = parseGlobeColor(options.baseColor, DEFAULT_BASE_COLOR);
    this.glowColor = parseGlobeColor(options.glowColor, DEFAULT_GLOW_COLOR);
    this.colorRules = options.colorRules ?? [];
    this.mapSamples = options.mapSamples ?? DEFAULT_MAP_SAMPLES;
    this.dotSize = options.dotSize ?? DEFAULT_DOT_SIZE;
    this.scale = options.scale ?? DEFAULT_SCALE;
    this.initialPhi = options.initialPhi ?? EGYPT_FOCUS_PHI;
    this.theta = options.theta ?? DEFAULT_THETA;
    this.autoRotateSpeed = options.autoRotateSpeed ?? DEFAULT_AUTO_ROTATE_SPEED;
    this.diffuse = options.diffuse ?? DEFAULT_DIFFUSE;
    this.mapBrightness = options.mapBrightness ?? DEFAULT_MAP_BRIGHTNESS;
    this.opacity = options.opacity ?? DEFAULT_OPACITY;
    this.interactive = options.interactive ?? true;
    this.phi = this.initialPhi;
  }

  public mount(container: HTMLElement): void {
    if (this.container) {
      this.destroy();
    }

    this.container = container;
    this.phi = this.initialPhi;
    this.pointerStartX = null;
    this.pointerOffset = 0;

    const existingCanvas = container.querySelector<HTMLCanvasElement>('canvas');
    if (existingCanvas) {
      this.canvas = existingCanvas;
      this.ownsCanvas = false;
    } else {
      const created = document.createElement('canvas');
      created.className = 'w-full h-full touch-none';
      created.style.width = '100%';
      created.style.height = '100%';
      container.appendChild(created);
      this.canvas = created;
      this.ownsCanvas = true;
    }

    if (this.interactive) {
      this.canvas.style.cursor = 'grab';
      this.canvas.addEventListener('pointerdown', this.onPointerDown);
      this.canvas.addEventListener('pointermove', this.onPointerMove);
      this.canvas.addEventListener('pointerup', this.onPointerUp);
      this.canvas.addEventListener('pointercancel', this.onPointerUp);
      this.canvas.addEventListener('pointerleave', this.onPointerUp);
    }

    window.addEventListener('resize', this.onWindowResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(container);
    }

    this.dots = sampleLandDots(this.mapSamples);
    this.initWebGL();
    this.resize();
    this.renderFrame();
    if (this.renderer) {
      this.startLoop();
    }
  }

  private initWebGL(): void {
    if (!this.canvas || typeof document === 'undefined') {
      return;
    }

    const probeCanvas = document.createElement('canvas');
    const hasWebGL = Boolean(
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl')
    );
    if (!hasWebGL) {
      this.renderer = null;
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setClearColor(0x000000, 0);
    } catch {
      this.renderer = null;
      return;
    }

    const radius = BASE_SPHERE_RADIUS * this.scale;
    const dpr = this.getDevicePixelRatio();

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);

    // 1. Dark sphere + Fresnel rim + atmospheric halo backdrop
    const quadSpan = radius * 2.8;
    this.backdropGeo = new THREE.PlaneGeometry(quadSpan, quadSpan);
    this.backdropMat = createGlobeBackdropMaterial({
      radius,
      baseColor: this.baseColor,
      glowColor: this.glowColor,
      opacity: this.opacity,
    });
    const backdropMesh = new THREE.Mesh(this.backdropGeo, this.backdropMat);
    backdropMesh.renderOrder = 0;
    this.scene.add(backdropMesh);

    // 2. Fibonacci land dots with per-dot color & accent attributes
    const positions = new Float32Array(this.dots.length * 3);
    for (let i = 0; i < this.dots.length; i++) {
      const p = this.dots[i].position;
      const offset = i * 3;
      positions[offset] = p[0];
      positions[offset + 1] = p[1];
      positions[offset + 2] = p[2];
    }

    const { colors, accentFlags } = resolveDotColors(this.dots, this.colorRules, this.baseColor);

    this.pointsGeo = new THREE.BufferGeometry();
    this.pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.colorAttr = new THREE.BufferAttribute(colors, 3);
    this.accentAttr = new THREE.BufferAttribute(accentFlags, 1);
    this.pointsGeo.setAttribute('aColor', this.colorAttr);
    this.pointsGeo.setAttribute('aAccent', this.accentAttr);

    this.pointsMat = createGlobeDotsMaterial({
      phi: this.getEffectivePhi(),
      theta: this.theta,
      radius,
      dotSize: this.dotSize,
      pixelRatio: dpr,
      mapBrightness: this.mapBrightness,
      diffuse: this.diffuse,
      opacity: this.opacity,
    });
    const pointsMesh = new THREE.Points(this.pointsGeo, this.pointsMat);
    pointsMesh.renderOrder = 1;
    this.scene.add(pointsMesh);
  }

  public setColorRules(rules: ReadonlyArray<GlobeColorRule>): void {
    this.colorRules = rules;
    if (!this.colorAttr || !this.accentAttr || this.dots.length === 0) {
      return;
    }

    const { colors, accentFlags } = resolveDotColors(this.dots, this.colorRules, this.baseColor);
    (this.colorAttr.array as Float32Array).set(colors);
    (this.accentAttr.array as Float32Array).set(accentFlags);
    this.colorAttr.needsUpdate = true;
    this.accentAttr.needsUpdate = true;
    this.renderFrame();
  }

  public setRotation(phi: number, theta?: number): void {
    this.phi = phi;
    this.pointerOffset = 0;
    if (theta !== undefined) {
      this.theta = theta;
    }
    this.renderFrame();
  }

  public getPhi(): number {
    return this.getEffectivePhi();
  }

  public getTheta(): number {
    return this.theta;
  }

  public getDots(): ReadonlyArray<GlobeDot> {
    return this.dots;
  }

  public resize(): void {
    if (!this.canvas || !this.renderer || !this.camera) {
      return;
    }

    const width =
      this.canvas.clientWidth ||
      this.canvas.offsetWidth ||
      this.container?.clientWidth ||
      300;
    const height =
      this.canvas.clientHeight ||
      this.canvas.offsetHeight ||
      this.container?.clientHeight ||
      300;

    const dpr = this.getDevicePixelRatio();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    const aspect = width / Math.max(height, 1);
    if (aspect >= 1) {
      this.camera.left = -aspect;
      this.camera.right = aspect;
      this.camera.top = 1;
      this.camera.bottom = -1;
    } else {
      this.camera.left = -1;
      this.camera.right = 1;
      this.camera.top = 1 / aspect;
      this.camera.bottom = -1 / aspect;
    }
    this.camera.updateProjectionMatrix();

    if (this.pointsMat) {
      this.pointsMat.uniforms.uPixelRatio.value = dpr;
    }
  }

  private getDevicePixelRatio(): number {
    return Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  }

  private getEffectivePhi(): number {
    return this.phi + this.pointerOffset / DRAG_SENSITIVITY;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.pointerStartX === null) {
        this.phi += this.autoRotateSpeed;
      }
      this.renderFrame();
      this.animFrameId = requestAnimationFrame(tick);
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  private renderFrame(): void {
    if (this.pointsMat) {
      this.pointsMat.uniforms.uPhi.value = this.getEffectivePhi();
      this.pointsMat.uniforms.uTheta.value = this.theta;
    }
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private onWindowResize = (): void => {
    this.resize();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerStartX = e.clientX - this.pointerOffset;
    if (this.canvas) {
      this.canvas.style.cursor = 'grabbing';
      if (typeof this.canvas.setPointerCapture === 'function') {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback in headless test environments
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerStartX !== null) {
      this.pointerOffset = e.clientX - this.pointerStartX;
    }
  };

  private onPointerUp = (e?: PointerEvent): void => {
    this.pointerStartX = null;
    if (this.canvas) {
      this.canvas.style.cursor = 'grab';
      if (e && typeof this.canvas.releasePointerCapture === 'function') {
        try {
          this.canvas.releasePointerCapture(e.pointerId);
        } catch {
          // Safe fallback
        }
      }
    }
  };

  public destroy(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    window.removeEventListener('resize', this.onWindowResize);

    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointercancel', this.onPointerUp);
      this.canvas.removeEventListener('pointerleave', this.onPointerUp);
      if (this.ownsCanvas && this.canvas.parentElement) {
        this.canvas.parentElement.removeChild(this.canvas);
      }
      this.canvas = null;
      this.ownsCanvas = false;
    }

    this.backdropGeo?.dispose();
    this.backdropGeo = null;
    this.backdropMat?.dispose();
    this.backdropMat = null;

    this.pointsGeo?.dispose();
    this.pointsGeo = null;
    this.pointsMat?.dispose();
    this.pointsMat = null;
    this.colorAttr = null;
    this.accentAttr = null;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.container = null;
    this.dots = [];
    this.pointerStartX = null;
    this.pointerOffset = 0;
    this.phi = this.initialPhi;
  }
}
```

Create `portfolio/src/engines/globe/index.ts`:
```typescript
export { DotGlobeEngine } from './DotGlobeEngine';
export {
  DEFAULT_ACCENT_HEX,
  DEFAULT_BASE_COLOR,
  DEFAULT_GLOW_COLOR,
  computeRingBounds,
  createFibonacciSpherePoints,
  isPointInPolygon,
  latLonToUnitVector,
  parseGlobeColor,
  resolveDotColors,
  unitVectorToLatLon,
} from './geoMath';
export {
  EGYPT_CENTER_LON,
  EGYPT_FOCUS_PHI,
  EGYPT_LAND_POLYGON,
  WORLD_LAND_POLYGONS,
  createEgyptColorRule,
  isLandCoordinate,
  sampleLandDots,
} from './worldLandData';
export {
  GLOBE_BACKDROP_FRAG,
  GLOBE_BACKDROP_VERT,
  GLOBE_DOTS_FRAG,
  GLOBE_DOTS_VERT,
  createGlobeBackdropMaterial,
  createGlobeDotsMaterial,
} from './globeShaders';
export type {
  DotGlobeEngineOptions,
  GeoBounds,
  GeoRing,
  GlobeColorInput,
  GlobeColorRule,
  GlobeDot,
  GlobeRgb,
  PolygonWithBounds,
} from './types';
```

- [ ] **Step 4: Run test to verify it passes (GREEN)**

Run in `portfolio/`:
`npx vitest run src/engines/globe/__tests__/DotGlobeEngine.test.ts`
Expected: PASS (all 9 tests pass).

- [ ] **Step 5: Commit Task 3**

```bash
git add portfolio/src/engines/globe/globeShaders.ts portfolio/src/engines/globe/DotGlobeEngine.ts portfolio/src/engines/globe/index.ts portfolio/src/engines/globe/__tests__/DotGlobeEngine.test.ts
git commit -m "feat(globe): implement Three.js DotGlobeEngine with per-dot color shaders"
```

---

### Task 4: `ProfileGlobeComponent` Integration & Tests (`ProfileGlobe.ts`, `ProfileGlobe.test.ts`)

**Files:**
- Modify: `portfolio/src/components/home/ProfileGlobe.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileGlobe.test.ts`

**Interfaces:**
- Consumes: `DotGlobeEngine`, `createEgyptColorRule`, `DEFAULT_ACCENT_HEX`, `EGYPT_FOCUS_PHI`, `GlobeColorInput`, `GlobeColorRule` from `@/engines/globe`
- Produces: `ProfileGlobeOptions`, `ProfileGlobeComponent`, `ProfileGlobe`

- [ ] **Step 1: Update `portfolio/src/components/home/__tests__/ProfileGlobe.test.ts` first (RED)**

Replace `cobe` mock and assertions in `ProfileGlobe.test.ts` to test `DotGlobeEngine` integration while keeping every DOM, XSS, glow, subtitle, title, alias, pointer, WebGL fallback, and lifecycle assertion:

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { DotGlobeEngine, EGYPT_LAND_POLYGON, EGYPT_FOCUS_PHI } from '@/engines/globe';
import { ProfileGlobeComponent, ProfileGlobe } from '../ProfileGlobe';

describe('ProfileGlobeComponent', () => {
  let container: HTMLElement;

  beforeEach(() => {
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type === 'webgl2' || type === 'webgl') {
        return {} as unknown as WebGLRenderingContext;
      }
      return origGetContext ? origGetContext.apply(this, [type, ...args] as any) : null;
    });
    vi.spyOn(THREE, 'WebGLRenderer').mockImplementation(() => ({
      dispose: vi.fn(),
      setPixelRatio: vi.fn(),
      setSize: vi.fn(),
      setClearColor: vi.fn(),
      render: vi.fn(),
    }) as any);
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    container.remove();
  });

  describe('Exports and Alias', () => {
    it('exports both ProfileGlobeComponent and ProfileGlobe alias', () => {
      expect(ProfileGlobeComponent).toBeDefined();
      expect(ProfileGlobe).toBe(ProfileGlobeComponent);
    });
  });

  describe('DOM Structure and Bento Card Styling', () => {
    it('renders root element with data-bento-globe attribute and bento card classes', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const root = container.querySelector<HTMLElement>('[data-bento-globe="true"]');
      expect(root).toBeTruthy();
      expect(root?.className).toContain('p-5');
      expect(root?.className).toContain('sm:p-6');
      expect(root?.className).toContain('rounded-2xl');
      expect(root?.className).toContain('bg-white/[0.02]');
      expect(root?.className).toContain('border');
      expect(root?.className).toContain('border-white/10');
      expect(root?.className).toContain('backdrop-blur-sm');
      expect(root?.className).toContain('shadow-[0_8px_32px_rgba(0,0,0,0.37)]');
      expect(root?.className).toContain('flex');
      expect(root?.className).toContain('flex-col');
      expect(root?.className).toContain('justify-between');
      expect(root?.className).toContain('h-full');
      expect(root?.className).toContain('select-text');
      expect(root?.className).toContain('group/globe');
      expect(root?.className).toContain('overflow-hidden');
      expect(root?.className).toContain('relative');
      expect(root?.className).toContain('transition-colors');
      expect(root?.className).toContain('duration-200');
      expect(root?.className).toContain('hover:border-white/20');

      globe.destroy();
    });

    it('renders subtitle with exact uppercase tracking and typography', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const subtitle = container.querySelector<HTMLElement>('[data-globe-subtitle]');
      expect(subtitle).toBeTruthy();
      expect(subtitle?.textContent?.trim()).toBe('FLEXIBLE WITH TIMEZONES');
      expect(subtitle?.className).toContain('text-[11px]');
      expect(subtitle?.className).toContain('uppercase');
      expect(subtitle?.className).toContain('tracking-[0.2em]');
      expect(subtitle?.className).toContain('font-semibold');
      expect(subtitle?.className).toContain('text-neutral-400');
      expect(subtitle?.className).toContain('mb-1.5');
      expect(subtitle?.className).toContain('block');

      globe.destroy();
    });

    it('renders dynamic title with default country Egypt when no location is passed', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const title = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(title).toBeTruthy();
      expect(title?.className).toContain('text-base');
      expect(title?.className).toContain('sm:text-lg');
      expect(title?.className).toContain('font-bold');
      expect(title?.className).toContain('text-neutral-100');
      expect(title?.className).toContain('leading-snug');
      expect(title?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">Egypt</span>'
      );
      expect(title?.innerHTML).toContain(
        '<span class="text-neutral-400 font-normal">available globally</span>'
      );

      globe.destroy();
    });

    it('parses location correctly from location strings', () => {
      const globeSF = new ProfileGlobeComponent('San Francisco, CA');
      globeSF.mount(container);

      const titleSF = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(titleSF?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">San Francisco</span>'
      );
      globeSF.destroy();

      const globeTokyo = new ProfileGlobeComponent('Tokyo, Japan');
      globeTokyo.mount(container);

      const titleTokyo = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(titleTokyo?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">Tokyo</span>'
      );
      globeTokyo.destroy();
    });

    it('falls back to Egypt for empty or whitespace-only locations', () => {
      const globeEmpty = new ProfileGlobeComponent('   ');
      globeEmpty.mount(container);

      const title = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(title?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">Egypt</span>'
      );
      globeEmpty.destroy();
    });

    it('escapes unsafe HTML characters in location to prevent XSS', () => {
      const globeXSS = new ProfileGlobeComponent('<img src=x onerror=alert(1)>, Egypt');
      globeXSS.mount(container);

      const title = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(title?.innerHTML).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(title?.querySelector('img')).toBeNull();
      globeXSS.destroy();
    });

    it('renders ambient glow wrapper behind the canvas', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const glow = container.querySelector<HTMLElement>('[data-globe-glow]');
      expect(glow).toBeTruthy();
      expect(glow?.getAttribute('aria-hidden')).toBe('true');
      expect(glow?.innerHTML).toContain('bg-[#ff4421]/15');

      globe.destroy();
    });

    it('renders canvas element with data-globe-canvas attribute and grab cursor classes', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-globe-canvas]');
      expect(canvas).toBeTruthy();
      expect(canvas?.className).toContain('cursor-grab');
      expect(canvas?.className).toContain('active:cursor-grabbing');
      expect(canvas?.className).toContain('touch-none');

      globe.destroy();
    });
  });

  describe('DotGlobeEngine Integration & Egypt Coloring', () => {
    it('configures DotGlobeEngine with Egypt #ff4421 rule, scale 1.2, theta 0.3, and Egypt initialPhi', () => {
      const mountSpy = vi.spyOn(DotGlobeEngine.prototype, 'mount');
      const globe = new ProfileGlobeComponent('Egypt');
      globe.mount(container);

      expect(mountSpy).toHaveBeenCalledTimes(1);
      const engine = globe.getEngine();
      expect(engine).toBeInstanceOf(DotGlobeEngine);
      expect(engine?.getPhi()).toBeCloseTo(EGYPT_FOCUS_PHI, 4);
      expect(engine?.getTheta()).toBeCloseTo(0.3, 4);

      globe.destroy();
    });

    it('supports custom accentColor and custom colorRules via options', () => {
      const setColorRulesSpy = vi.spyOn(DotGlobeEngine.prototype, 'setColorRules');
      const globe = new ProfileGlobeComponent('Egypt', {
        accentColor: '#00ffaa',
      });
      globe.mount(container);

      expect(globe.getEngine()).toBeTruthy();
      globe.setColorRules([
        { type: 'polygon', ring: EGYPT_LAND_POLYGON, color: '#ffffff' },
      ]);
      expect(setColorRulesSpy).toHaveBeenCalledTimes(1);

      globe.destroy();
    });

    it('handles WebGL initialization error gracefully without throwing in mount', () => {
      vi.mocked(THREE.WebGLRenderer).mockImplementationOnce(() => {
        throw new Error('WebGL context lost or unsupported');
      });

      const globe = new ProfileGlobeComponent();
      expect(() => globe.mount(container)).not.toThrow();
      expect(container.querySelector('[data-bento-globe="true"]')).toBeTruthy();
      expect(() => globe.destroy()).not.toThrow();
    });
  });

  describe('Drag Interaction & Resize', () => {
    it('switches cursor style and updates phi on pointer drag', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-globe-canvas]')!;
      const initialPhi = globe.getEngine()!.getPhi();

      canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, pointerId: 1 }));
      expect(canvas.style.cursor).toBe('grabbing');

      canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, pointerId: 1 }));
      expect(globe.getEngine()!.getPhi()).toBeGreaterThan(initialPhi);

      canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: 200, pointerId: 1 }));
      expect(canvas.style.cursor).toBe('grab');

      globe.destroy();
    });

    it('forwards resize() to DotGlobeEngine', () => {
      const resizeSpy = vi.spyOn(DotGlobeEngine.prototype, 'resize');
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      resizeSpy.mockClear();
      globe.resize();
      expect(resizeSpy).toHaveBeenCalledTimes(1);

      globe.destroy();
    });
  });

  describe('Lifecycle and Cleanup', () => {
    it('calls engine.destroy(), cancels rAF, removes listeners, and detaches root DOM on destroy', () => {
      const engineDestroySpy = vi.spyOn(DotGlobeEngine.prototype, 'destroy');
      const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');

      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-globe-canvas]')!;
      const removeSpy = vi.spyOn(canvas, 'removeEventListener');
      const windowRemoveSpy = vi.spyOn(window, 'removeEventListener');

      globe.destroy();

      expect(engineDestroySpy).toHaveBeenCalledTimes(1);
      expect(cancelSpy).toHaveBeenCalled();
      expect(removeSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
      expect(windowRemoveSpy).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(container.querySelector('[data-bento-globe="true"]')).toBeNull();
    });

    it('is safe against multiple sequential destroy calls and supports repeated mount()', () => {
      const engineDestroySpy = vi.spyOn(DotGlobeEngine.prototype, 'destroy');
      const globe = new ProfileGlobeComponent();
      globe.mount(container);
      expect(engineDestroySpy).not.toHaveBeenCalled();

      globe.mount(container);
      expect(engineDestroySpy).toHaveBeenCalledTimes(1);

      expect(() => {
        globe.destroy();
        globe.destroy();
      }).not.toThrow();
      expect(engineDestroySpy).toHaveBeenCalledTimes(2);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails (RED)**

Run in `portfolio/`:
`npx vitest run src/components/home/__tests__/ProfileGlobe.test.ts`
Expected: FAIL — `ProfileGlobe` still imports `cobe` and lacks `getEngine()` / `setColorRules()` / `resize()`.

- [ ] **Step 3: Update `portfolio/src/components/home/ProfileGlobe.ts`**

```typescript
import {
  DEFAULT_ACCENT_HEX,
  DotGlobeEngine,
  EGYPT_FOCUS_PHI,
  createEgyptColorRule,
  type GlobeColorInput,
  type GlobeColorRule,
} from '@/engines/globe';

/** Options configuring ProfileGlobeComponent rendering and dot coloring. */
export interface ProfileGlobeOptions {
  readonly accentColor?: GlobeColorInput;
  readonly baseColor?: GlobeColorInput;
  readonly glowColor?: GlobeColorInput;
  readonly colorRules?: ReadonlyArray<GlobeColorRule>;
  readonly mapSamples?: number;
  readonly autoRotateSpeed?: number;
  readonly initialPhi?: number;
  readonly theta?: number;
  readonly scale?: number;
}

/**
 * Escapes unsafe HTML characters to prevent XSS injection.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * ProfileGlobeComponent
 * Renders an isolated interactive 3D dotted globe powered by `DotGlobeEngine`
 * inside an editorial Bento Card with Egypt's land colored in `#ff4421` by default.
 */
export class ProfileGlobeComponent {
  private location: string;
  private options: ProfileGlobeOptions;
  private rootEl: HTMLElement | null = null;
  private engine: DotGlobeEngine | null = null;

  constructor(location: string = 'Egypt', options: ProfileGlobeOptions = {}) {
    this.location = location || 'Egypt';
    this.options = options;
  }

  private parseCity(locationStr?: string): string {
    if (!locationStr || !locationStr.trim()) {
      return 'Egypt';
    }
    const firstPart = locationStr.split(',')[0]?.trim();
    return firstPart || 'Egypt';
  }

  public getEngine(): DotGlobeEngine | null {
    return this.engine;
  }

  public setColorRules(rules: ReadonlyArray<GlobeColorRule>): void {
    this.engine?.setColorRules(rules);
  }

  public resize(): void {
    this.engine?.resize();
  }

  public mount(container: HTMLElement): void {
    if (this.rootEl) {
      this.destroy();
    }

    const city = this.parseCity(this.location);

    const root = document.createElement('div');
    root.setAttribute('data-bento-globe', 'true');
    root.className =
      'p-5 sm:p-6 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-sm shadow-[0_8px_32px_rgba(0,0,0,0.37)] flex flex-col justify-between h-full select-text group/globe overflow-hidden relative transition-colors duration-200 hover:border-white/20';

    root.innerHTML = `
      <!-- Header Copy -->
      <div class="relative z-10 select-text">
        <span data-globe-subtitle class="text-[11px] uppercase tracking-[0.2em] font-semibold text-neutral-400 mb-1.5 block">FLEXIBLE WITH TIMEZONES</span>
        <h3 data-globe-title class="text-base sm:text-lg font-bold text-neutral-100 leading-snug">
          Based in <span class="text-[#ff4421] font-bold">${escapeHtml(city)}</span>, <span class="text-neutral-400 font-normal">available globally</span>
        </h3>
      </div>

      <!-- Canvas Container with Radial Glow Backdrop -->
      <div data-globe-stage class="relative w-full aspect-square max-w-[320px] sm:max-w-[400px] mx-auto flex items-center justify-center -mb-16 sm:-mb-24 select-none">
        <div data-globe-glow class="absolute inset-0 pointer-events-none flex items-center justify-center" aria-hidden="true">
          <div class="w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-[#ff4421]/15 blur-3xl"></div>
        </div>
        <canvas
          data-globe-canvas
          class="w-full h-full cursor-grab active:cursor-grabbing touch-none relative z-10"
          style="width: 100%; height: 100%;"
        ></canvas>
      </div>
    `;

    container.appendChild(root);
    this.rootEl = root;

    const stage = root.querySelector<HTMLElement>('[data-globe-stage]');
    if (!stage) {
      return;
    }

    const accent = this.options.accentColor ?? DEFAULT_ACCENT_HEX;
    const colorRules = this.options.colorRules ?? [createEgyptColorRule(accent)];

    this.engine = new DotGlobeEngine({
      baseColor: this.options.baseColor ?? [0.3, 0.3, 0.3],
      glowColor: this.options.glowColor ?? [0.15, 0.15, 0.15],
      colorRules,
      mapSamples: this.options.mapSamples ?? 16000,
      scale: this.options.scale ?? 1.2,
      initialPhi: this.options.initialPhi ?? EGYPT_FOCUS_PHI,
      theta: this.options.theta ?? 0.3,
      autoRotateSpeed: this.options.autoRotateSpeed ?? 0.001,
    });
    this.engine.mount(stage);
  }

  public destroy(): void {
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }

    if (this.rootEl) {
      if (this.rootEl.parentElement) {
        this.rootEl.parentElement.removeChild(this.rootEl);
      }
      this.rootEl = null;
    }
  }
}

export { ProfileGlobeComponent as ProfileGlobe };
```

- [ ] **Step 4: Run tests and full build to verify (GREEN)**

Run in `portfolio/`:
`npx vitest run src/components/home/__tests__/ProfileGlobe.test.ts src/components/home/__tests__/ProfileBio.test.ts src/components/home/__tests__/ProfileHeader.test.ts`
`npm test`
`npm run build`
Expected: All tests pass, `tsc && vite build` passes with 0 errors.

- [ ] **Step 5: Commit Task 4**

```bash
git add portfolio/src/components/home/ProfileGlobe.ts portfolio/src/components/home/__tests__/ProfileGlobe.test.ts
git commit -m "feat(home): replace cobe with DotGlobeEngine and highlight Egypt in #ff4421"
```

---

## Atelier Mineral v2 Migration Update (2026-12-20)
- Decoupled `sphereBaseColor` (`#EEF1F6` Light / `#141923` Dark) from `baseColor` (land dot base `#7A8394` Light / `#687282` Dark).
- Added `uniform float uLightMode` (`1.0` Light / `0.0` Dark) to both `GLOBE_BACKDROP_FRAG` (un-premultiplied Light halo to prevent gray soot rings) and `GLOBE_DOTS_VERT` (elevated Light horizon limb luminance).
- Updated `DEFAULT_ACCENT_HEX` to Signal Cobalt `'#1753CB'`, added `setStudioTheme(mode)` in-place updater, paused auto-rotation under `prefers-reduced-motion: reduce`, and connected `ProfileHeader.setTheme -> ProfileBio.setTheme -> ProfileGlobeComponent.setTheme -> DotGlobeEngine.setStudioTheme`.
