import type { Project, StudioThemePalette, ThemeMode } from '@/domain/types';

export const LIGHT_STUDIO_PALETTE: StudioThemePalette = {
  mode: 'light',
  canvasBg: '#F9F7F3',
  navBg: 'rgba(249, 247, 243, 0.84)',
  surface1: '#FFFFFF',
  surface2: '#F1EFEB',
  inkPrimary: '#0F1319',
  inkSecondary: '#4A525C',
  inkMuted: '#626871',
  bandSplashBg: '#0F1319',
  bandSplashInk: '#F9F7F3',
  accentSolid: '#1753CB',
  accentText: '#104BBE',
  particleHex: 0x1753cb,
  foilBrass: '#94680F',
  globe: {
    sphereBase: '#EEF1F6',
    rimGlow: '#C7D8FF',
    landDot: '#7A8394',
    egyptDot: '#1753CB',
    lightModeFactor: 1,
  },
  cardPlate: {
    gradStart: '#FFFFFF',
    gradEnd: '#F3F4F7',
    outerBorder: 'rgba(15, 19, 25, 0.10)',
    innerHighlight: 'rgba(255, 255, 255, 0.90)',
    chipFill: '#F1EFEB',
    chipBorder: 'rgba(15, 19, 25, 0.10)',
  },
  horizonTide: {
    deep: '#1753CB',
    mid: '#6B9BF1',
    crest: '#C7D8FF',
    alphaScale: 0.42,
    floorBaseAlpha: 0.14,
    lightModeFactor: 1,
  },
};

export const DARK_STUDIO_PALETTE: StudioThemePalette = {
  mode: 'dark',
  canvasBg: '#0A0C11',
  navBg: 'rgba(10, 12, 17, 0.82)',
  surface1: '#12161B',
  surface2: '#1B1F26',
  inkPrimary: '#F1EFEB',
  inkSecondary: '#ABB2BB',
  inkMuted: '#8E949D',
  bandSplashBg: '#F1EFEB',
  bandSplashInk: '#0A0C11',
  accentSolid: '#2966CC',
  accentText: '#77ABF7',
  particleHex: 0x77abf7,
  foilBrass: '#DEAF56',
  globe: {
    sphereBase: '#141923',
    rimGlow: '#2966CC',
    landDot: '#687282',
    egyptDot: '#77ABF7',
    lightModeFactor: 0,
  },
  cardPlate: {
    gradStart: '#141820',
    gradEnd: '#0E1117',
    outerBorder: 'rgba(255, 255, 255, 0.10)',
    innerHighlight: 'rgba(255, 255, 255, 0.16)',
    chipFill: '#1B1F26',
    chipBorder: 'rgba(255, 255, 255, 0.12)',
  },
  horizonTide: {
    deep: '#132C61',
    mid: '#2966CC',
    crest: '#77ABF7',
    alphaScale: 0.92,
    floorBaseAlpha: 0.32,
    lightModeFactor: 0,
  },
};

export function getStudioPalette(mode: ThemeMode): StudioThemePalette {
  return mode === 'dark' ? DARK_STUDIO_PALETTE : LIGHT_STUDIO_PALETTE;
}

export function resolveProjectAccent(
  project: Pick<Project, 'accent' | 'accentColor'>,
  mode: ThemeMode
): string {
  return project.accent?.[mode] ?? project.accentColor ?? getStudioPalette(mode).accentSolid;
}
