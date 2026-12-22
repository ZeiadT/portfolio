import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProfileLink } from '@/domain/types';
import { SiteFooterSection } from '../SiteFooterSection';

const MOCK_LINKS: ProfileLink[] = [
  { label: 'GitHub', url: 'https://github.com/ZeiadT', icon: 'github', ariaLabel: 'GitHub' },
  { label: 'LinkedIn', url: 'https://linkedin.com/in/zeiad-mohammed', icon: 'linkedin', ariaLabel: 'LinkedIn' },
];

describe('SiteFooterSection', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
  });

  it('mounts footer nav (without Contact/Wall, clock, or trademark), social links, and seamless bottom-docked shader host', () => {
    const onNavigateSection = vi.fn();
    const onBackToTop = vi.fn();
    const footer = new SiteFooterSection({
      links: MOCK_LINKS,
      initialTheme: 'light',
      onNavigateSection,
      onBackToTop,
    });
    footer.mount(host);

    const footerEl = host.querySelector<HTMLElement>('[data-site-footer]');
    expect(footerEl?.className).not.toContain('overflow-hidden');

    const shaderLayer = host.querySelector<HTMLElement>('[data-horizon-tide-layer]');
    expect(shaderLayer).not.toBeNull();
    expect(shaderLayer?.className).toContain('bottom-0');
    expect(shaderLayer?.className).toContain('absolute');

    expect(host.textContent).toContain('Zeiad Mohammed');
    expect(host.querySelector('[data-footer-logo]')).not.toBeNull();
    expect(host.textContent).not.toContain('©');
    expect(host.querySelector('[data-cairo-badge]')).toBeNull();

    const navIds = Array.from(host.querySelectorAll('[data-footer-section]')).map((el) =>
      el.getAttribute('data-footer-section')
    );
    expect(navIds).toEqual(['home', 'experience', 'projects', 'skills']);

    host.querySelector<HTMLButtonElement>('[data-footer-section="skills"]')?.click();
    expect(onNavigateSection).toHaveBeenCalledWith('skills');

    host.querySelector<HTMLButtonElement>('[data-footer-back-to-top]')?.click();
    expect(onBackToTop).toHaveBeenCalledTimes(1);

    expect(host.querySelectorAll('[data-footer-social]').length).toBe(2);

    footer.setTheme('dark');
    footer.triggerShaderPulse(0.8);
    footer.resize();
    footer.destroy();
    expect(host.children.length).toBe(0);
  });
});
