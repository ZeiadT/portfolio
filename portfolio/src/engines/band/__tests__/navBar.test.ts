import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NavBarController } from '../navBar';
import { NAV_DIMENSIONS } from '../constants';

describe('NavBarController (Atelier Mineral v2)', () => {
  let container: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    container.id = 'brand-bar';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    container.remove();
  });

  it('initializes in landing mode by default with zero top nav tabs', () => {
    const nav = new NavBarController({ container });
    expect(nav.getMode()).toBe('landing');
    expect(container.getAttribute('data-bar-mode')).toBe('landing');
    const anchor = container.querySelector('[data-nav-anchor]');
    expect(anchor).toBeTruthy();
    expect(anchor?.classList.contains('invisible')).toBe(true);
    expect(container.querySelectorAll('[data-nav-link]').length).toBe(0);
    nav.destroy();
  });

  it('calculates updated 48px desktop and 56px mobile nav heights', () => {
    const nav = new NavBarController({ container });
    expect(NAV_DIMENSIONS.desktopHeight).toBe(48);
    expect(NAV_DIMENSIONS.mobileHeight).toBe(56);
    expect(nav.getNavHeight(1280)).toBe(48);
    expect(nav.getNavHeight(800)).toBe(56);
    nav.destroy();
  });

  it('switches to nav mode and exposes live Cairo status chip and theme toggle', () => {
    const onThemeToggle = vi.fn();
    const nav = new NavBarController({ container, initialTheme: 'light', onThemeToggle });
    nav.setMode('nav');
    expect(nav.getMode()).toBe('nav');
    expect(container.getAttribute('data-bar-mode')).toBe('nav');

    const anchor = container.querySelector('[data-nav-anchor]');
    expect(anchor?.classList.contains('invisible')).toBe(false);

    const status = container.querySelector('[data-nav-status]');
    expect(status).toBeTruthy();
    expect(status?.textContent).toContain('Cairo');
    expect(status?.querySelector('.bg-signal-live')).toBeTruthy();
    expect(status?.querySelector('.tabular-nums')?.textContent).toMatch(/\d{2}:\d{2}/);

    const toggleBtn = container.querySelector<HTMLButtonElement>('button[data-theme-toggle]');
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Switch to dark mode');
    expect(toggleBtn?.classList.contains('rounded-full')).toBe(true);
    expect(toggleBtn?.classList.contains('active:scale-[0.96]')).toBe(true);
    expect(toggleBtn?.classList.contains('w-11')).toBe(true);
    expect(toggleBtn?.classList.contains('lg:w-10')).toBe(true);

    toggleBtn?.click();
    expect(onThemeToggle).toHaveBeenCalledTimes(1);

    nav.setTheme('dark');
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Switch to light mode');

    nav.destroy();
  });

  it('returns valid geometry for nav logo anchor', () => {
    const nav = new NavBarController({ container });
    const rect = nav.getNavLogoRect();
    expect(rect).toBeDefined();
    expect(typeof rect.top).toBe('number');
    expect(typeof rect.left).toBe('number');
    expect(typeof rect.height).toBe('number');
    nav.destroy();
  });

  it('renders shared inline SVG wordmark with text-ink-primary and smooth-scrolls to top on default click', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const nav = new NavBarController({ container });

    const homeLink = container.querySelector<HTMLAnchorElement>('[data-nav-anchor] a[data-nav-home="true"]');
    expect(homeLink).toBeTruthy();
    expect(homeLink?.classList.contains('text-ink-primary')).toBe(true);
    expect(homeLink?.classList.contains('text-white')).toBe(false);

    const svg = homeLink?.querySelector('svg[data-drawable="wordmark"]');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('fill')).toBe('currentColor');
    expect(homeLink?.querySelectorAll('path').length).toBe(14);

    homeLink?.click();
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    nav.destroy();
  });

  it('invokes custom onHomeClick callback instead of default scroll when provided', () => {
    const onHomeClick = vi.fn();
    const nav = new NavBarController({ container, onHomeClick });
    const homeLink = container.querySelector<HTMLAnchorElement>('[data-nav-anchor] a[data-nav-home="true"]');
    homeLink?.click();
    expect(onHomeClick).toHaveBeenCalledTimes(1);
    nav.destroy();
  });

  it('clears DOM, listeners, and live clock interval on destroy', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearInterval');
    const nav = new NavBarController({ container });
    nav.destroy();
    expect(clearSpy).toHaveBeenCalled();
    expect(container.querySelector('[data-nav-anchor]')).toBeNull();
    expect(container.querySelector('[data-nav-cluster]')).toBeNull();
    expect(() => nav.destroy()).not.toThrow();
  });
});
