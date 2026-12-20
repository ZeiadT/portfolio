import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EditorialFooterSection } from '../EditorialFooterSection';
import { PROFILE_DATA } from '@/data/profile';

describe('EditorialFooterSection Component', () => {
  let container: HTMLElement;
  let footer: EditorialFooterSection | null = null;
  let originalClipboard: PropertyDescriptor | undefined;
  let originalMatchMedia: typeof window.matchMedia | undefined;

  const flushPromises = async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  };

  beforeEach(() => {
    container = document.createElement('footer');
    document.body.appendChild(container);
    originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    originalMatchMedia = window.matchMedia;
  });

  afterEach(() => {
    if (footer) {
      footer.destroy();
      footer = null;
    }
    container.remove();
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        configurable: true,
        writable: true,
      });
    }
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        value: originalMatchMedia,
        configurable: true,
        writable: true,
      });
    }
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders 28px finale monolith with Cairo live clock, primary mailto CTA, copy keycap, resume, social colophon, and back-to-top', () => {
    footer = new EditorialFooterSection({ profile: PROFILE_DATA });
    expect(footer.id).toBe('editorial-footer');
    footer.mount(container);

    const monolith = container.querySelector<HTMLElement>('[data-footer-monolith]');
    expect(monolith).toBeTruthy();
    expect(monolith?.className).toContain('rounded-[28px]');
    expect(monolith?.className).toContain('bg-surface-1');
    expect(monolith?.className).toContain('p-7');
    expect(monolith?.className).toContain('sm:p-10');
    expect(monolith?.className).toContain('lg:p-12');
    expect(monolith?.className).toContain('shadow-card');

    expect(container.innerHTML).toContain('bg-signal-live');
    const clock = container.querySelector<HTMLElement>('[data-footer-clock]');
    expect(clock).toBeTruthy();
    expect(clock?.className).toContain('tabular-nums');
    expect(clock?.textContent?.trim().length).toBeGreaterThan(0);

    const mailto = container.querySelector<HTMLAnchorElement>('a[data-footer-mailto]');
    expect(mailto).toBeTruthy();
    expect(mailto?.getAttribute('href')).toBe(`mailto:${PROFILE_DATA.contact.email}`);
    expect(mailto?.className).toContain('bg-accent-solid');
    expect(mailto?.className).toContain('text-white');
    expect(mailto?.className).toContain('rounded-[12px]');
    expect(mailto?.className).toContain('min-h-[44px]');
    expect(mailto?.className).toContain('active:scale-[0.96]');

    const copyBtn = container.querySelector<HTMLButtonElement>('button[data-footer-copy-email]');
    expect(copyBtn).toBeTruthy();
    expect(copyBtn?.className).toContain('bg-surface-2');
    expect(copyBtn?.className).toContain('shadow-control');
    expect(copyBtn?.className).not.toContain('border-border-subtle');
    expect(copyBtn?.className).toContain('min-h-[44px]');

    const checkIcon = copyBtn?.querySelector<SVGElement>('[data-icon-check]');
    expect(checkIcon?.getAttribute('class') || '').toContain('text-accent-text');
    expect(checkIcon?.getAttribute('class') || '').not.toContain('text-signal-live');

    const resumeLink = container.querySelector<HTMLAnchorElement>('a[data-footer-resume]');
    expect(resumeLink).toBeTruthy();
    expect(resumeLink?.getAttribute('href')).toBe(PROFILE_DATA.resumeUrl);
    expect(resumeLink?.getAttribute('target')).toBe('_blank');
    expect(resumeLink?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(resumeLink?.className).toContain('shadow-control');
    expect(resumeLink?.className).not.toContain('border-border-subtle');

    PROFILE_DATA.links.forEach((link) => {
      const anchor = container.querySelector(`a[href="${link.url}"]`);
      expect(anchor).toBeTruthy();
    });

    const backToTop = container.querySelector<HTMLButtonElement>('button[data-footer-back-to-top]');
    expect(backToTop).toBeTruthy();
    expect(backToTop?.className).toContain('rounded-full');
    expect(backToTop?.className).toContain('shadow-control');
    expect(backToTop?.className).not.toContain('border-border-subtle');
    expect(backToTop?.className).toContain('active:scale-[0.96]');
  });

  it('respects prefers-reduced-motion when scrolling back to top', () => {
    const scrollToSpy = vi.fn();
    window.scrollTo = scrollToSpy;
    const onScrollTop = vi.fn();

    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({ matches: false }),
      configurable: true,
      writable: true,
    });

    footer = new EditorialFooterSection({ profile: PROFILE_DATA, onScrollTop });
    footer.mount(container);

    const backToTop = container.querySelector<HTMLButtonElement>('button[data-footer-back-to-top]');
    backToTop?.click();
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    expect(onScrollTop).toHaveBeenCalledTimes(1);

    scrollToSpy.mockClear();
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({ matches: true }),
      configurable: true,
      writable: true,
    });

    backToTop?.click();
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    expect(onScrollTop).toHaveBeenCalledTimes(2);
  });

  it('handles copy email cross-fade, clipboard rejection/missing gracefully, and clears timeout & clock interval on destroy()', async () => {
    vi.useFakeTimers();
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    footer = new EditorialFooterSection({ profile: PROFILE_DATA });
    footer.mount(container);

    const copyBtn = container.querySelector<HTMLButtonElement>('button[data-footer-copy-email]')!;
    const copyIcon = copyBtn.querySelector<HTMLElement>('[data-icon-copy]')!;
    const checkIcon = copyBtn.querySelector<HTMLElement>('[data-icon-check]')!;

    copyBtn.click();
    await flushPromises();

    expect(writeTextMock).toHaveBeenCalledWith(PROFILE_DATA.contact.email);
    expect(copyIcon.className).toContain('opacity-0');
    expect(checkIcon.className).toContain('opacity-100');

    // Destroy mid-animation must clear both the 1500ms timeout and 30s interval
    footer.destroy();
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(clearIntervalSpy).toHaveBeenCalled();
    expect(container.children).toHaveLength(0);
    expect(() => footer?.destroy()).not.toThrow();

    // Test clipboard reset after 1500ms on fresh mount
    footer = new EditorialFooterSection({ profile: PROFILE_DATA });
    footer.mount(container);
    const freshBtn = container.querySelector<HTMLButtonElement>('button[data-footer-copy-email]')!;
    const freshCopyIcon = freshBtn.querySelector<HTMLElement>('[data-icon-copy]')!;
    const freshCheckIcon = freshBtn.querySelector<HTMLElement>('[data-icon-check]')!;

    freshBtn.click();
    await flushPromises();
    expect(freshCheckIcon.className).toContain('opacity-100');
    vi.advanceTimersByTime(1501);
    expect(freshCopyIcon.className).toContain('opacity-100');
    expect(freshCheckIcon.className).toContain('opacity-0');

    // Rejected clipboard must not emit unhandled rejection
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
      writable: true,
    });
    expect(() => freshBtn.click()).not.toThrow();
    await flushPromises();

    // Missing clipboard must not throw
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    expect(() => freshBtn.click()).not.toThrow();
    await flushPromises();
  });

  it('omits legacy vermilion, transition-all, and active:scale-95 classes', () => {
    footer = new EditorialFooterSection({ profile: PROFILE_DATA });
    footer.mount(container);

    expect(container.innerHTML).not.toContain('#ff4421');
    expect(container.innerHTML).not.toContain('transition-all');
    expect(container.innerHTML).not.toContain('active:scale-95');
  });
});
