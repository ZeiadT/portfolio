import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SKILL_CATEGORIES } from '@/data/skills';
import { SkillsSection } from '../SkillsSection';

describe('SkillsSection', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
  });

  it('mounts matrix view by default and switches cleanly to categories view preserving fixed slots', () => {
    const section = new SkillsSection(SKILL_CATEGORIES, { reducedMotion: true });
    section.mount(host);

    expect(section.getLayout()).toBe('matrix');
    expect(host.querySelectorAll('[data-skill-card]').length).toBeGreaterThan(10);
    expect(host.querySelector('[data-skill-category]')).toBeNull();

    const categoriesTab = host.querySelector<HTMLButtonElement>('[data-skills-tab="categories"]');
    expect(categoriesTab).not.toBeNull();
    categoriesTab?.click();

    expect(section.getLayout()).toBe('categories');
    expect(host.querySelectorAll('[data-skill-category]').length).toBe(SKILL_CATEGORIES.length);

    section.setTheme('dark');
    section.destroy();
    expect(host.children.length).toBe(0);
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    const section = new SkillsSection(SKILL_CATEGORIES, { reducedMotion: true });
    section.mount(host);

    const tablist = host.querySelector<HTMLElement>('[role="tablist"]');
    const matrixTab = host.querySelector<HTMLButtonElement>('[data-skills-tab="matrix"]');
    const categoriesTab = host.querySelector<HTMLButtonElement>('[data-skills-tab="categories"]');

    matrixTab?.focus();
    tablist?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(section.getLayout()).toBe('categories');
    expect(categoriesTab?.getAttribute('aria-selected')).toBe('true');

    tablist?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(section.getLayout()).toBe('matrix');

    tablist?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(section.getLayout()).toBe('categories');

    tablist?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(section.getLayout()).toBe('matrix');

    section.destroy();
  });

  it('animates stage height with GSAP when switching layouts with motion enabled', async () => {
    const gsapMod = await import('gsap');
    const toSpy = vi.spyOn(gsapMod.gsap, 'to');

    const section = new SkillsSection(SKILL_CATEGORIES, { reducedMotion: false });
    section.mount(host);

    const categoriesTab = host.querySelector<HTMLButtonElement>('[data-skills-tab="categories"]');
    categoriesTab?.click();

    // Wait for sink timeline completion (0.2s) so height tween fires
    await vi.waitFor(
      () => {
        expect(toSpy).toHaveBeenCalledWith(
          expect.any(HTMLElement),
          expect.objectContaining({
            duration: 0.45,
            ease: 'power3.out',
          })
        );
      },
      { timeout: 1500 }
    );
    expect(section.getLayout()).toBe('categories');

    section.destroy();
  });
});
