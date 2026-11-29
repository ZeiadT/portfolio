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
