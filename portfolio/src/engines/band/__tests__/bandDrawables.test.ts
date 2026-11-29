import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  BAND_DRAWABLES,
  WORDMARK_GLYPHS,
  renderDrawableSvgHtml,
  getDrawablePath2D,
  type BandDrawableId,
} from '../bandDrawables';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('bandDrawables', () => {
  const allIds: BandDrawableId[] = [
    'wordmark',
    'phrase1',
    'symbol1',
    'phrase2',
    'symbol2',
    'action',
  ];

  it('defines all 6 vector drawables with positive dimensions and valid SVG paths', () => {
    for (const id of allIds) {
      const def = BAND_DRAWABLES[id];
      expect(def.id).toBe(id);
      expect(def.width).toBeGreaterThan(0);
      expect(def.height).toBeGreaterThan(0);
      expect(def.label.length).toBeGreaterThan(0);
      expect(def.paths.length).toBeGreaterThan(0);
      for (const p of def.paths) {
        expect(p).toMatch(/^M[-0-9.]/);
        expect(p).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });

  it('aligns phrase1, phrase2, and action to identical viewBox height for baseline parity', () => {
    expect(BAND_DRAWABLES.phrase1.height).toBe(BAND_DRAWABLES.phrase2.height);
    expect(BAND_DRAWABLES.action.height).toBe(BAND_DRAWABLES.phrase1.height);
  });

  it('defines 14 wordmark glyphs (13 letters + 1 trademark) with exact indices', () => {
    expect(WORDMARK_GLYPHS.length).toBe(14);
    expect(WORDMARK_GLYPHS.map((g) => g.index)).toEqual([
      0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    ]);
    expect(WORDMARK_GLYPHS.filter((g) => g.isTrademark).length).toBe(1);
    expect(WORDMARK_GLYPHS[WORDMARK_GLYPHS.length - 1].char).toBe('®');
    expect(WORDMARK_GLYPHS[WORDMARK_GLYPHS.length - 1].isTrademark).toBe(true);
  });

  it('renders accessible inline SVG with fill="currentColor" and escaped XML entities', () => {
    const html = renderDrawableSvgHtml('phrase1', { className: 'h-[18px] w-auto' });
    expect(html).toContain('data-drawable="phrase1"');
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('viewBox="0 0 228.1 18"');
    expect(html).toContain('MOBILE ARCHITECTURE &amp; MOTION');
    expect(html).toContain('role="img"');

    const div = document.createElement('div');
    div.innerHTML = html;
    expect(div.textContent).toBe('MOBILE ARCHITECTURE & MOTION');
  });

  it('omits title and marks aria-hidden when decorative is true', () => {
    const html = renderDrawableSvgHtml('phrase2', { decorative: true });
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('<title>');
    expect(html).not.toContain('role="img"');
  });

  it('wraps each wordmark glyph in a <g> when charClass is provided and emits flat paths otherwise', () => {
    const animatedHtml = renderDrawableSvgHtml('wordmark', { charClass: 'hero-char' });
    const animatedDiv = document.createElement('div');
    animatedDiv.innerHTML = animatedHtml;
    const chars = animatedDiv.querySelectorAll('.hero-char');
    expect(chars.length).toBe(14);
    expect(chars[0].getAttribute('data-index')).toBe('0');
    expect(chars[13].getAttribute('data-index')).toBe('14');
    expect(animatedDiv.querySelectorAll('.trademark-char').length).toBe(1);

    const flatHtml = renderDrawableSvgHtml('wordmark');
    const flatDiv = document.createElement('div');
    flatDiv.innerHTML = flatHtml;
    expect(flatDiv.querySelectorAll('g').length).toBe(0);
    expect(flatDiv.querySelectorAll('path').length).toBe(14);
  });

  it('escapes special HTML characters in className and charClass options', () => {
    const html = renderDrawableSvgHtml('wordmark', {
      className: 'nav" ><bad',
      charClass: 'char" &cls',
    });
    expect(html).toContain('class="nav&quot; &gt;&lt;bad"');
    expect(html).toContain('class="char&quot; &amp;cls will-change-transform"');
    expect(html).not.toContain('<bad');
  });

  it('throws an explicit error for unknown drawable ids', () => {
    const badId = 'nonexistent' as BandDrawableId;
    const protoId = 'toString' as BandDrawableId;
    expect(() => renderDrawableSvgHtml(badId)).toThrow(/Unknown band drawable id/);
    expect(() => renderDrawableSvgHtml(protoId)).toThrow(/Unknown band drawable id/);
    expect(() => getDrawablePath2D(badId)).toThrow(/Unknown band drawable id/);
    expect(() => getDrawablePath2D(protoId)).toThrow(/Unknown band drawable id/);
  });

  it('returns empty array safely when Path2D is unavailable and caches when available', () => {
    vi.stubGlobal('Path2D', undefined);
    expect(getDrawablePath2D('symbol1')).toEqual([]);

    const constructed: string[] = [];
    class MockPath2D {
      constructor(d: string) {
        constructed.push(d);
      }
    }
    vi.stubGlobal('Path2D', MockPath2D);

    const first = getDrawablePath2D('symbol1');
    const second = getDrawablePath2D('symbol1');
    expect(first.length).toBe(1);
    expect(second).toBe(first);
    expect(constructed.length).toBe(1);
  });

  it('isolates cached Path2D instances per Path2D constructor and compiles multi-path drawables', () => {
    class MockPath2DA {
      public readonly d: string;
      constructor(d: string) {
        this.d = d;
      }
    }
    class MockPath2DB {
      public readonly d: string;
      constructor(d: string) {
        this.d = d;
      }
    }

    vi.stubGlobal('Path2D', MockPath2DA);
    const pathsA = getDrawablePath2D('wordmark');
    expect(pathsA.length).toBe(14);
    expect(pathsA[0]).toBeInstanceOf(MockPath2DA);

    vi.stubGlobal('Path2D', MockPath2DB);
    const pathsB = getDrawablePath2D('wordmark');
    expect(pathsB.length).toBe(14);
    expect(pathsB[0]).toBeInstanceOf(MockPath2DB);
    expect(pathsB).not.toBe(pathsA);
  });
});
