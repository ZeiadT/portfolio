import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SystemsCraftSection } from '../SystemsCraftSection';
import { CRAFT_DOMAINS, ENGINEERING_PRINCIPLES } from '@/data/craft';
import { PROJECTS } from '@/data/projects';
import type { CraftDomain } from '@/domain/types';

describe('SystemsCraftSection Component', () => {
  let container: HTMLElement;
  let section: SystemsCraftSection | null = null;

  beforeEach(() => {
    container = document.createElement('section');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (section) {
      section.destroy();
      section = null;
    }
    container.remove();
    vi.restoreAllMocks();
  });

  it('mounts 4 craft domain modules (7/5 + 5/7) with concentric radii and 4-item standards ledger', () => {
    section = new SystemsCraftSection();
    expect(section.id).toBe('systems-craft');
    section.mount(container);

    const modules = container.querySelectorAll<HTMLElement>('[data-craft-domain]');
    expect(modules).toHaveLength(CRAFT_DOMAINS.length);
    expect(modules).toHaveLength(4);

    const expectedSpans = ['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-5', 'lg:col-span-7'];
    modules.forEach((mod, idx) => {
      expect(mod.className).toContain(expectedSpans[idx]);
      expect(mod.className).toContain('rounded-[24px]');
      expect(mod.className).toContain('bg-surface-1');
      expect(mod.className).toContain('p-4');
      expect(mod.className).toContain('shadow-card');

      const chips = mod.querySelectorAll<HTMLElement>('[data-capability-chip]');
      expect(chips.length).toBeGreaterThan(0);
      expect(chips[0].className).toContain('rounded-[8px]');
      expect(chips[0].className).toContain('bg-surface-2');
    });

    const indexBadges = container.querySelectorAll<HTMLElement>('[data-domain-index]');
    expect(indexBadges).toHaveLength(4);
    expect(indexBadges[0].className).toContain('tabular-nums');
    expect(indexBadges[0].textContent?.trim()).toBe('01');

    const ledger = container.querySelector('[data-standards-ledger]');
    expect(ledger).toBeTruthy();
    const principles = ledger?.querySelectorAll('[data-standard-item]');
    expect(principles).toHaveLength(ENGINEERING_PRINCIPLES.length);
    expect(principles).toHaveLength(4);
  });

  it('invokes onSelectProject with the exact ProjectDetails when a proof button is clicked', () => {
    const onSelectProject = vi.fn();
    section = new SystemsCraftSection({ onSelectProject });
    section.mount(container);

    const cargoBtn = container.querySelector<HTMLButtonElement>('button[data-proof-project="cargo"]');
    expect(cargoBtn).toBeTruthy();
    expect(cargoBtn?.getAttribute('type')).toBe('button');
    expect(cargoBtn?.className).toContain('min-h-[44px]');
    expect(cargoBtn?.className).toContain('sm:min-h-[40px]');
    expect(cargoBtn?.className).toContain('active:scale-[0.96]');

    cargoBtn?.click();

    const cargoProject = PROJECTS.find((p) => p.id === 'cargo');
    expect(cargoProject).toBeTruthy();
    expect(onSelectProject).toHaveBeenCalledTimes(1);
    expect(onSelectProject).toHaveBeenCalledWith(cargoProject);
  });

  it('filters out unknown/dangling verifiedProjectIds safely and handles empty arrays', () => {
    const onSelectProject = vi.fn();
    const customDomain: CraftDomain = {
      id: 'custom-domain',
      index: '01',
      title: 'Custom Domain',
      thesis: 'Testing dangling references',
      capabilities: ['Testing'],
      verifiedProjectIds: ['non-existent-id', 'dusk'],
      colSpanDesktop: 7,
    };

    section = new SystemsCraftSection({
      domains: [customDomain],
      principles: [],
      projects: PROJECTS,
      onSelectProject,
    });
    section.mount(container);

    const proofButtons = container.querySelectorAll<HTMLButtonElement>('button[data-proof-project]');
    expect(proofButtons).toHaveLength(1);
    expect(proofButtons[0].getAttribute('data-proof-project')).toBe('dusk');

    proofButtons[0].click();
    expect(onSelectProject).toHaveBeenCalledTimes(1);
    expect(onSelectProject).toHaveBeenCalledWith(PROJECTS.find((p) => p.id === 'dusk'));
    expect(onSelectProject).not.toHaveBeenCalledWith(undefined);

    section.destroy();

    const emptySection = new SystemsCraftSection({
      domains: [],
      principles: [],
      projects: [],
    });
    expect(() => emptySection.mount(container)).not.toThrow();
    expect(container.querySelectorAll('[data-craft-domain]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-standard-item]')).toHaveLength(0);
    emptySection.destroy();
    section = null;
  });

  it('cleans up listeners and DOM on destroy(), supports double destroy, and omits legacy tokens', () => {
    const onSelectProject = vi.fn();
    section = new SystemsCraftSection({ onSelectProject });
    section.mount(container);

    expect(container.innerHTML).not.toContain('#ff4421');
    expect(container.innerHTML).not.toContain('transition-all');
    expect(container.innerHTML).not.toContain('active:scale-95');

    const cargoBtn = container.querySelector<HTMLButtonElement>('button[data-proof-project="cargo"]');
    expect(cargoBtn).toBeTruthy();

    section.destroy();
    expect(container.children).toHaveLength(0);

    // Clicking detached button must not fire callback
    cargoBtn?.click();
    expect(onSelectProject).not.toHaveBeenCalled();

    expect(() => section?.destroy()).not.toThrow();
    section = null;
  });
});
