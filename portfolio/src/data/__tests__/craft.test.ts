import { describe, it, expect } from 'vitest';
import { PROJECTS } from '../projects';
import { CRAFT_DOMAINS, ENGINEERING_PRINCIPLES } from '../craft';
import {
  LIGHT_STUDIO_PALETTE,
  DARK_STUDIO_PALETTE,
  getStudioPalette,
  resolveProjectAccent,
} from '../studioPalettes';

describe('Domain Data: Systems & Craft Matrix', () => {
  it('defines 4 craft domains (7/5 + 5/7 grid) whose verifiedProjectIds all exist in PROJECTS', () => {
    expect(CRAFT_DOMAINS).toHaveLength(4);
    expect(CRAFT_DOMAINS.map((d) => d.colSpanDesktop)).toEqual([7, 5, 5, 7]);
    const validIds = new Set(PROJECTS.map((p) => p.id));
    for (const domain of CRAFT_DOMAINS) {
      expect(domain.capabilities.length).toBeGreaterThanOrEqual(4);
      expect(domain.verifiedProjectIds.length).toBeGreaterThanOrEqual(1);
      for (const pid of domain.verifiedProjectIds) {
        expect(validIds.has(pid)).toBe(true);
      }
    }
  });

  it('defines 4 numbered engineering principles (01-04)', () => {
    expect(ENGINEERING_PRINCIPLES).toHaveLength(4);
    expect(ENGINEERING_PRINCIPLES.map((p) => p.index)).toEqual(['01', '02', '03', '04']);
    for (const principle of ENGINEERING_PRINCIPLES) {
      expect(principle.title.length).toBeGreaterThan(2);
      expect(principle.description.length).toBeGreaterThan(15);
    }
  });
});

describe('Domain Data: Studio Palettes & Project Accent Resolution', () => {
  it('returns the Light and Dark Atelier Mineral studio palettes', () => {
    expect(getStudioPalette('light')).toBe(LIGHT_STUDIO_PALETTE);
    expect(getStudioPalette('dark')).toBe(DARK_STUDIO_PALETTE);
    expect(LIGHT_STUDIO_PALETTE.canvasBg).toBe('#F9F7F3');
    expect(LIGHT_STUDIO_PALETTE.accentSolid).toBe('#1753CB');
    expect(LIGHT_STUDIO_PALETTE.particleHex).toBe(0x1753cb);
    expect(LIGHT_STUDIO_PALETTE.globe.lightModeFactor).toBe(1);
    expect(DARK_STUDIO_PALETTE.canvasBg).toBe('#0A0C11');
    expect(DARK_STUDIO_PALETTE.accentSolid).toBe('#2966CC');
    expect(DARK_STUDIO_PALETTE.particleHex).toBe(0x77abf7);
    expect(DARK_STUDIO_PALETTE.globe.lightModeFactor).toBe(0);
  });

  it('resolves project accent for light/dark modes with safe fallbacks', () => {
    expect(resolveProjectAccent({ accent: { light: '#4247C0', dark: '#8B9BFE' } }, 'light')).toBe('#4247C0');
    expect(resolveProjectAccent({ accent: { light: '#4247C0', dark: '#8B9BFE' } }, 'dark')).toBe('#8B9BFE');
    expect(resolveProjectAccent({ accentColor: '#046B96' }, 'dark')).toBe('#046B96');
    expect(resolveProjectAccent({}, 'light')).toBe(LIGHT_STUDIO_PALETTE.accentSolid);
    expect(resolveProjectAccent({}, 'dark')).toBe(DARK_STUDIO_PALETTE.accentSolid);
  });
});
