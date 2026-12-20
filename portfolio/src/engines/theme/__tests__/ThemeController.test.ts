import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ThemeController, THEME_STORAGE_KEY } from '../ThemeController';
import { LIGHT_STUDIO_PALETTE, DARK_STUDIO_PALETTE } from '@/data/studioPalettes';

describe('ThemeController', () => {
  let controller: ThemeController | null = null;

  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.clear();
  });

  afterEach(() => {
    controller?.destroy();
    controller = null;
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults strictly to light mode when storage is empty or holds an invalid value', () => {
    controller = new ThemeController();
    expect(controller.init()).toBe('light');
    expect(controller.getMode()).toBe('light');
    expect(controller.getPalette()).toBe(LIGHT_STUDIO_PALETTE);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    localStorage.setItem(THEME_STORAGE_KEY, 'neon-red');
    controller.destroy();
    controller = new ThemeController();
    expect(controller.init()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('restores dark mode from persisted storage', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    controller = new ThemeController();
    expect(controller.init()).toBe('dark');
    expect(controller.getMode()).toBe('dark');
    expect(controller.getPalette()).toBe(DARK_STUDIO_PALETTE);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('toggles light -> dark -> light, persists state, and avoids redundant subscriber calls', () => {
    controller = new ThemeController();
    controller.init();

    const listener = vi.fn();
    controller.subscribe(listener);

    // No-op when setting the same mode
    controller.setMode('light');
    expect(listener).not.toHaveBeenCalled();

    expect(controller.toggle()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(controller.getPalette()).toBe(DARK_STUDIO_PALETTE);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith('dark', DARK_STUDIO_PALETTE);

    expect(controller.toggle()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(controller.getPalette()).toBe(LIGHT_STUDIO_PALETTE);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith('light', LIGHT_STUDIO_PALETTE);
  });

  it('falls back cleanly to in-memory light mode when localStorage throws SecurityError', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Access denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Access denied', 'SecurityError');
    });

    controller = new ThemeController();
    expect(() => controller!.init()).not.toThrow();
    expect(controller.getMode()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    expect(() => controller!.setMode('dark')).not.toThrow();
    expect(controller.getMode()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    expect(() => controller!.toggle()).not.toThrow();
    expect(controller.getMode()).toBe('light');
  });

  it('detaches listeners via unsubscribe callback and destroy()', () => {
    controller = new ThemeController();
    controller.init();

    const listenerA = vi.fn();
    const listenerB = vi.fn();
    const unsubA = controller.subscribe(listenerA);
    controller.subscribe(listenerB);

    unsubA();
    controller.setMode('dark');
    expect(listenerA).not.toHaveBeenCalled();
    expect(listenerB).toHaveBeenCalledTimes(1);

    controller.destroy();
    controller.setMode('light');
    expect(listenerB).toHaveBeenCalledTimes(1);
  });
});
