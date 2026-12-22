import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WaveDividerCanvas } from '../WaveDividerCanvas';

describe('WaveDividerCanvas', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    Object.defineProperty(host, 'getBoundingClientRect', {
      value: () => ({ width: 900, height: 36, top: 0, left: 0, right: 900, bottom: 36 }),
      configurable: true,
    });
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
  });

  it('mounts a decorative canvas, updates theme/velocity, and removes DOM on destroy', () => {
    const divider = new WaveDividerCanvas({ phaseOffset: 1.2, initialTheme: 'light' });
    divider.mount(host);

    const canvas = host.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');

    divider.setTheme('dark');
    divider.setScrollVelocity(18);
    divider.resize();
    divider.draw(1.5);

    divider.destroy();
    expect(host.querySelector('canvas')).toBeNull();
  });

  it('safely handles environments without 2D canvas context', () => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as typeof HTMLCanvasElement.prototype.getContext;
    try {
      const divider = new WaveDividerCanvas({ reducedMotion: true });
      expect(() => divider.mount(host)).not.toThrow();
      expect(() => divider.draw(0.5)).not.toThrow();
      expect(() => divider.destroy()).not.toThrow();
    } finally {
      HTMLCanvasElement.prototype.getContext = orig;
    }
  });
});
