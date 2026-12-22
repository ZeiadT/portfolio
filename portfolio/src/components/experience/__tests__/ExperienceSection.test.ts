import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExperienceEntry } from '@/domain/types';
import { ExperienceSection } from '../ExperienceSection';

const MOCK_ENTRIES: ExperienceEntry[] = [
  {
    id: 'role-a',
    role: 'Mobile Engineer <script>alert(1)</script>',
    company: 'Alpha Labs',
    location: 'Remote',
    period: 'Jan 2025 – Jun 2025',
    summary: 'Built offline-first mobile architecture.',
    highlights: ['Reduced startup time by 40%.'],
    techTags: ['Kotlin', 'Compose'],
  },
  {
    id: 'role-b',
    role: 'Systems Developer',
    company: 'Beta Systems',
    location: 'Cairo, Egypt',
    period: 'Jul 2025 – Dec 2025',
    summary: 'Shipped realtime services.',
    highlights: ['Led SQL tuning.'],
    techTags: ['C#', 'SQL'],
    metric: { label: 'Startup Boost', value: '80%' },
  },
];

describe('ExperienceSection', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
  });

  it('renders open-water milestone cards, escapes unsafe HTML, and includes metric + wave dividers', () => {
    const section = new ExperienceSection(MOCK_ENTRIES, { reducedMotion: true });
    section.mount(host);

    const cards = host.querySelectorAll('[data-experience-card]');
    expect(cards.length).toBe(2);
    expect(host.querySelector('script')).toBeNull();
    expect(host.textContent).toContain('Alpha Labs');
    expect(host.textContent).toContain('80%');
    expect(host.textContent).toContain('Startup Boost');
    expect(host.querySelectorAll('[data-wave-divider]').length).toBe(2);

    // Reduced motion starts cards active immediately
    expect(cards[0].getAttribute('data-active')).toBe('true');
    expect(cards[1].getAttribute('data-active')).toBe('true');

    section.destroy();
    expect(host.children.length).toBe(0);
  });

  it('renders the unboxed Quiet Giant Statement CTA and invokes onReachOut on click', () => {
    const onReachOut = vi.fn();
    const section = new ExperienceSection(MOCK_ENTRIES, { onReachOut, reducedMotion: true });
    section.mount(host);

    const statement = host.querySelector('[data-quiet-statement]');
    expect(statement).not.toBeNull();
    expect(statement?.textContent).toContain('Next Chapter · Unwritten');
    expect(statement?.textContent).toContain('Most apps feel heavy because the thinking was.');

    const cta = host.querySelector<HTMLButtonElement>('[data-experience-cta]');
    expect(cta).not.toBeNull();
    cta?.click();
    expect(onReachOut).toHaveBeenCalledTimes(1);

    section.destroy();
  });

  it('activates cards via IntersectionObserver and tears down observer/listeners on destroy', () => {
    const ioRef: { cb: IntersectionObserverCallback | null } = { cb: null };
    const disconnect = vi.fn();
    const observe = vi.fn();

    class MockIO {
      constructor(cb: IntersectionObserverCallback) {
        ioRef.cb = cb;
      }
      observe = observe;
      disconnect = disconnect;
      unobserve = vi.fn();
      takeRecords = () => [];
      root = null;
      rootMargin = '';
      thresholds = [];
    }

    const origIO = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = MockIO as unknown as typeof IntersectionObserver;
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    try {
      const section = new ExperienceSection(MOCK_ENTRIES, { reducedMotion: false });
      section.mount(host);

      const cards = host.querySelectorAll('[data-experience-card]');
      expect(cards[0].getAttribute('data-active')).toBe('false');
      expect(observe).toHaveBeenCalledTimes(2);

      ioRef.cb?.(
        [{ target: cards[0], isIntersecting: true } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
      expect(cards[0].getAttribute('data-active')).toBe('true');

      section.setTheme('dark');
      section.resize();
      section.destroy();

      expect(disconnect).toHaveBeenCalled();
      expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
    } finally {
      globalThis.IntersectionObserver = origIO;
    }
  });
});
