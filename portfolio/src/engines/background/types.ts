/**
 * Ascii / Technical Matrix Background Grid Types & Contracts
 */

export interface TopographicTier {
  threshold: number; // Upper bound elevation (0.0 to 1.0)
  name: string;
  colorRgb: [number, number, number]; // [r, g, b]
  baseOpacity: number;
  glyphs: string[];
}

export const LIGHT_TOPOGRAPHIC_TIERS: TopographicTier[] = [
  {
    threshold: 0.20,
    name: 'Abyss',
    colorRgb: [148, 163, 184], // Slate
    baseOpacity: 0.28,
    glyphs: ['0', '1'],
  },
  {
    threshold: 0.40,
    name: 'Slope',
    colorRgb: [100, 140, 210], // Muted cobalt slate
    baseOpacity: 0.40,
    glyphs: ['0', '1'],
  },
  {
    threshold: 0.60,
    name: 'Current',
    colorRgb: [59, 130, 246], // Azure
    baseOpacity: 0.54,
    glyphs: ['0', '1'],
  },
  {
    threshold: 0.80,
    name: 'Plateau',
    colorRgb: [23, 83, 203], // Signal Cobalt
    baseOpacity: 0.68,
    glyphs: ['0', '1'],
  },
  {
    threshold: 1.00,
    name: 'Crest',
    colorRgb: [15, 19, 25], // Deep Graphite Ink
    baseOpacity: 0.82,
    glyphs: ['0', '1'],
  },
];

export const DARK_TOPOGRAPHIC_TIERS: TopographicTier[] = [
  {
    threshold: 0.20,
    name: 'Abyss',
    colorRgb: [19, 35, 58], // Deep midnight slate
    baseOpacity: 0.18,
    glyphs: ['0', '1'],
  },
  {
    threshold: 0.40,
    name: 'Slope',
    colorRgb: [29, 78, 180], // Deep cobalt
    baseOpacity: 0.30,
    glyphs: ['0', '1'],
  },
  {
    threshold: 0.60,
    name: 'Current',
    colorRgb: [37, 99, 235], // Electric cobalt
    baseOpacity: 0.46,
    glyphs: ['0', '1'],
  },
  {
    threshold: 0.80,
    name: 'Plateau',
    colorRgb: [186, 230, 253], // Luminous ice
    baseOpacity: 0.58,
    glyphs: ['0', '1'],
  },
  {
    threshold: 1.00,
    name: 'Crest',
    colorRgb: [241, 239, 235], // Warm chalk
    baseOpacity: 0.74,
    glyphs: ['0', '1'],
  },
];

export const TOPOGRAPHIC_TIERS: TopographicTier[] = DARK_TOPOGRAPHIC_TIERS;

export const SECONDARY_COLOR_CYAN = '#6eb9cd'; // Muted slate cyan

export interface AsciiCell {
  char: string;
  glyphIndex: number;
  baseX: number;
  baseY: number;
  dispX: number;
  dispY: number;
  velX: number;
  velY: number;
  opacity: number;
  ambientEnergy: number;
  twinklePhase: number;
  twinkleSpeed: number;
  elevation: number;
  tierIndex: number;
  isRidge: boolean;
}

export interface AsciiGridConfig {
  cellWidth: number;
  cellHeight: number;
  font: string;
  glyphs: string[];
  spring: number;
  damping: number;
  maxDisplacement: number;
  rippleSpeed: number;
  mouseMoveStrength: number;
  mouseClickStrength: number;
  flowSpeed: number;
  warpStrength: number;
  vortexCenter: [number, number];
}
