import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CairoAvailabilityBadge } from '../CairoAvailabilityBadge';

describe('CairoAvailabilityBadge', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    vi.useFakeTimers();
  });

  afterEach(() => {
    host.remove();
    vi.useRealTimers();
  });

  it('displays Available during Cairo daytime hours (09:00..22:59)', () => {
    // 10:15 UTC = 12:15 Africa/Cairo (winter UTC+2)
    const badge = new CairoAvailabilityBadge({
      nowProvider: () => new Date('2026-12-21T10:15:00Z'),
    });
    badge.mount(host);

    expect(host.textContent).toContain('Cairo');
    expect(host.textContent).toContain('12:15');
    expect(host.querySelector('[data-cairo-status]')?.textContent).toBe('Available');

    badge.destroy();
    expect(host.children.length).toBe(0);
  });

  it('displays Recharging during Cairo night hours (23:00..08:59) and clears interval on destroy', () => {
    // 02:30 UTC = 04:30 Africa/Cairo
    const clearSpy = vi.spyOn(window, 'clearInterval');
    const badge = new CairoAvailabilityBadge({
      nowProvider: () => new Date('2026-12-21T02:30:00Z'),
    });
    badge.mount(host);

    expect(host.textContent).toContain('04:30');
    expect(host.querySelector('[data-cairo-status]')?.textContent).toBe('Recharging');

    badge.destroy();
    expect(clearSpy).toHaveBeenCalled();
  });
});
