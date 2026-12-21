import type { ThemeMode } from '@/domain/types';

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
  readonly theme?: ThemeMode;
  readonly sphereBaseColor?: GlobeColorInput;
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
