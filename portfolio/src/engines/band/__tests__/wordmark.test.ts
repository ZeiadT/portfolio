import { describe, it, expect } from 'vitest';
import { createWordmarkHtml, calculateHeroScale } from '../wordmark';

describe('Band Wordmark Module', () => {
  describe('createWordmarkHtml', () => {
    it('renders inline SVG wordmark with 14 .hero-char <g> elements and accessible title', () => {
      const html = createWordmarkHtml(true);
      const div = document.createElement('div');
      div.innerHTML = html;

      const wrapper = div.querySelector('.track-render-item.wordmark-label');
      expect(wrapper).not.toBeNull();
      expect(wrapper?.classList.contains('text-[var(--ink-on-band)]')).toBe(true);
      expect(wrapper?.classList.contains('text-[#0d0d0d]')).toBe(false);

      const svg = wrapper?.querySelector('svg[data-drawable="wordmark"]');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('fill')).toBe('currentColor');
      expect(svg?.getAttribute('role')).toBe('img');
      expect(svg?.getAttribute('aria-label')).toBe('ZEIAD MOHAMMED ®');
      expect(svg?.getAttribute('aria-hidden')).toBeNull();
      expect(svg?.classList.contains('overflow-visible')).toBe(true);
      expect(svg?.classList.contains('h-[22px]')).toBe(true);

      expect(div.querySelectorAll('g.hero-char').length).toBe(14);
      expect(div.querySelectorAll('g.hero-char.trademark-char').length).toBe(1);
      expect(div.querySelectorAll('.static-char').length).toBe(0);
      expect(div.textContent).toContain('ZEIAD');
      expect(div.textContent).toContain('MOHAMMED');
      expect(div.textContent).toContain('®');
    });

    it('generates static markup with 14 .static-char <g> elements and aria-hidden for non-hero items', () => {
      const html = createWordmarkHtml(false);
      const div = document.createElement('div');
      div.innerHTML = html;

      const wrapper = div.querySelector('.track-render-item.wordmark-label');
      expect(wrapper).not.toBeNull();

      const svg = wrapper?.querySelector('svg[data-drawable="wordmark"]');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.querySelector('title')).toBeNull();
      expect(svg?.getAttribute('role')).toBeNull();

      expect(div.querySelectorAll('g.static-char').length).toBe(14);
      expect(div.querySelectorAll('g.static-char.trademark-char').length).toBe(1);
      expect(div.querySelectorAll('.hero-char').length).toBe(0);
    });

    it('does not apply artificial tracking to wordmark wrapper ensuring natural character metrics', () => {
      const html = createWordmarkHtml(true);
      expect(html).not.toContain('tracking-[-0.02em]');
    });

    it('renders bare nav variant SVG without track-render-item or text-[#0d0d0d]', () => {
      for (const isHero of [false, true]) {
        const html = createWordmarkHtml(isHero, 'nav');
        const div = document.createElement('div');
        div.innerHTML = html;

        const svg = div.querySelector('svg[data-drawable="wordmark"]');
        expect(svg).not.toBeNull();
        expect(svg?.getAttribute('fill')).toBe('currentColor');
        expect(svg?.getAttribute('role')).toBe('img');
        expect(svg?.getAttribute('aria-label')).toBe('ZEIAD MOHAMMED ®');
        expect(html).toContain('h-[12px]');
        expect(html).toContain('sm:h-[14px]');
        expect(html).not.toContain('track-render-item');
        expect(html).not.toContain('text-[#0d0d0d]');
        expect(div.querySelectorAll('.hero-char, .static-char').length).toBe(0);
        expect(div.querySelectorAll('path').length).toBe(14);
      }
    });
  });

  describe('calculateHeroScale', () => {
    const baseWidth = 300;

    it('uses the reduced 10% targetRatio (0.792) by default for desktop (1440px)', () => {
      const scale = calculateHeroScale(1440, baseWidth);
      // (0.792 * 1440) / 300 = 1140.48 / 300 = 3.8016
      expect(scale).toBeCloseTo(3.8016, 2);
    });

    it('calculates the correct proportional scale for standard desktop (1440px) with custom ratio', () => {
      const scale = calculateHeroScale(1440, baseWidth, 0.792);
      expect(scale).toBeCloseTo(3.8016, 2);
    });

    it('calculates the scale for standard tablet (800px)', () => {
      const scale = calculateHeroScale(800, baseWidth);
      // (0.792 * 800) / 300 = 633.6 / 300 = 2.112
      expect(scale).toBeCloseTo(2.112, 2);
    });

    it('clamps to min scale (1.5) on very small screens', () => {
      const scale = calculateHeroScale(320, baseWidth);
      // (0.792 * 320) / 300 = 253.44 / 300 = 0.8448 -> clamped to min 1.5
      expect(scale).toBe(1.5);
    });

    it('handles invalid or zero wordmark width safely without returning Infinity or NaN', () => {
      expect(calculateHeroScale(1000, 0)).toBe(1.5);
      expect(calculateHeroScale(1000, -100)).toBe(1.5);
      expect(calculateHeroScale(0, 300)).toBe(1.5);
    });
  });
});
