import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectDetails } from '@/domain/types';
import { ProjectDetailsPage } from '../ProjectDetailsPage';

const MOCK_PROJECTS: ProjectDetails[] = [
  {
    id: 'alpha',
    title: 'Alpha <script>alert(1)</script>',
    subtitle: 'First project subtitle',
    category: 'Android',
    year: '2026',
    tags: ['Kotlin'],
    description: 'Alpha description.',
    longDescription: 'Alpha deep dive overview.',
    links: { github: 'https://github.com/ZeiadT/alpha' },
    media: { thumbnail: '/alpha.png' },
    accent: { light: '#1753CB', dark: '#77ABF7' },
    metrics: [{ label: 'Latency', value: '18ms' }],
  },
  {
    id: 'beta',
    title: 'Beta App',
    subtitle: 'Second project subtitle',
    category: 'Cross-Platform',
    year: '2025',
    tags: ['KMP'],
    description: 'Beta description.',
    links: { live: 'https://example.com/beta' },
    media: { thumbnail: '/beta.png' },
    accent: { light: '#046B96', dark: '#4DB7EE' },
  },
];

describe('ProjectDetailsPage', () => {
  let mainStage: HTMLElement;
  let detailStage: HTMLElement;

  beforeEach(() => {
    mainStage = document.createElement('main');
    mainStage.id = 'app';
    detailStage = document.createElement('div');
    detailStage.id = 'project-detail-stage';
    detailStage.className = 'hidden';
    detailStage.setAttribute('aria-hidden', 'true');
    document.body.append(mainStage, detailStage);
    document.body.style.overflow = 'auto';
  });

  afterEach(() => {
    mainStage.remove();
    detailStage.remove();
    document.body.style.overflow = '';
    vi.restoreAllMocks();
  });

  it('starts hidden, opens full-screen case study with escaped HTML and Prev/Next switcher, and closes cleanly', () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    Object.defineProperty(window, 'scrollY', { value: 420, configurable: true });

    const page = new ProjectDetailsPage({
      projects: MOCK_PROJECTS,
      mainStage,
      initialTheme: 'light',
      reducedMotion: true,
    });
    page.mount(detailStage);

    expect(page.isOpen()).toBe(false);
    expect(detailStage.classList.contains('hidden')).toBe(true);

    page.open(MOCK_PROJECTS[0]);

    expect(page.isOpen()).toBe(true);
    expect(detailStage.classList.contains('hidden')).toBe(false);
    expect(detailStage.getAttribute('aria-hidden')).toBe('false');
    expect(mainStage.getAttribute('aria-hidden')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');

    // XSS protection + full editorial sections
    expect(detailStage.querySelector('script')).toBeNull();
    expect(detailStage.textContent).toContain('Alpha deep dive overview.');
    expect(detailStage.textContent).toContain('18ms');

    // No popup modal dialog semantics
    expect(detailStage.getAttribute('role')).toBeNull();
    expect(detailStage.querySelector('[data-modal-backdrop]')).toBeNull();

    // Prev / Next wrap around
    const prevBtn = detailStage.querySelector<HTMLButtonElement>('[data-project-switch-prev]');
    const nextBtn = detailStage.querySelector<HTMLButtonElement>('[data-project-switch-next]');
    expect(prevBtn?.getAttribute('data-project-switch-prev')).toBe('beta');
    expect(nextBtn?.getAttribute('data-project-switch-next')).toBe('beta');

    // Switch project in place without closing
    detailStage.scrollTop = 250;
    nextBtn?.click();
    expect(page.isOpen()).toBe(true);
    expect(detailStage.scrollTop).toBe(0);
    expect(detailStage.textContent).toContain('Beta App');

    // Close restores main stage, body overflow, and scrollY
    page.close();
    expect(page.isOpen()).toBe(false);
    expect(detailStage.classList.contains('hidden')).toBe(true);
    expect(mainStage.getAttribute('aria-hidden')).toBe('false');
    expect(document.body.style.overflow).toBe('auto');
    expect(scrollToSpy).toHaveBeenCalledWith(0, 420);

    page.destroy();
    expect(detailStage.children.length).toBe(0);
  });

  it('closes on Escape unless a gallery lightbox is currently open', () => {
    const page = new ProjectDetailsPage({
      projects: MOCK_PROJECTS,
      mainStage,
      reducedMotion: true,
    });
    page.mount(detailStage);
    page.open(MOCK_PROJECTS[0]);

    const lightbox = document.createElement('div');
    lightbox.setAttribute('data-gallery-lightbox', 'true');
    document.body.appendChild(lightbox);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(page.isOpen()).toBe(true);

    lightbox.remove();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(page.isOpen()).toBe(false);

    page.destroy();
  });

  it('hot-swaps theme while preserving scrollTop and cleans up listeners on destroy', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const page = new ProjectDetailsPage({
      projects: MOCK_PROJECTS,
      mainStage,
      initialTheme: 'light',
      reducedMotion: true,
    });
    page.mount(detailStage);
    page.open(MOCK_PROJECTS[0]);

    detailStage.scrollTop = 180;
    page.setTheme('dark');
    expect(detailStage.scrollTop).toBe(180);

    const closeBtn = detailStage.querySelector<HTMLButtonElement>('[data-close-button]');
    expect(closeBtn).not.toBeNull();
    closeBtn?.click();
    expect(page.isOpen()).toBe(false);

    page.destroy();
    page.destroy();
    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
  });
});
