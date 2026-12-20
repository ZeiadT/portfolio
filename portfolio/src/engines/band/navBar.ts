import { gsap } from 'gsap';
import type { ThemeMode } from '@/domain/types';
import { NAV_DIMENSIONS, TRANSITION_TIMINGS } from './constants';
import { createWordmarkHtml } from './wordmark';

export type BarMode = 'landing' | 'nav';

export interface NavBarOptions {
  container: HTMLElement;
  initialTheme?: ThemeMode;
  onHomeClick?: () => void;
  onThemeToggle?: () => void;
}

const SUN_SVG = `
  <svg data-theme-icon="sun" class="w-4 h-4 transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4"></circle>
    <path d="M12 2v2"></path>
    <path d="M12 20v2"></path>
    <path d="m4.93 4.93 1.41 1.41"></path>
    <path d="m17.66 17.66 1.41 1.41"></path>
    <path d="M2 12h2"></path>
    <path d="M20 12h2"></path>
    <path d="m6.34 17.66-1.41 1.41"></path>
    <path d="m19.07 4.93-1.41 1.41"></path>
  </svg>
`;

const MOON_SVG = `
  <svg data-theme-icon="moon" class="w-4 h-4 transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
  </svg>
`;

function formatCairoTime(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    const h = String(date.getUTCHours()).padStart(2, '0');
    const m = String(date.getUTCMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

/**
 * NavBarController
 * Manages the dual-mode header bar structure (landing marquee vs tab-free docked header).
 * Right cluster renders a live Cairo availability status chip and a Light/Dark theme toggle.
 */
export class NavBarController {
  private container: HTMLElement;
  private mode: BarMode = 'landing';
  private themeMode: ThemeMode = 'light';
  private anchorEl: HTMLElement | null = null;
  private clusterEl: HTMLElement | null = null;
  private homeLink: HTMLElement | null = null;
  private clockEl: HTMLElement | null = null;
  private themeToggleBtn: HTMLButtonElement | null = null;
  private sunWrapper: HTMLElement | null = null;
  private moonWrapper: HTMLElement | null = null;
  private clockIntervalId: ReturnType<typeof setInterval> | null = null;
  private onHomeClick?: () => void;
  private onThemeToggle?: () => void;
  private boundHomeClick: ((e: Event) => void) | null = null;
  private boundToggleClick: (() => void) | null = null;

  constructor(options: NavBarOptions) {
    this.container = options.container;
    this.themeMode = options.initialTheme ?? 'light';
    this.onHomeClick = options.onHomeClick;
    this.onThemeToggle = options.onThemeToggle;

    this.mountElements();
    this.setTheme(this.themeMode);
    this.setMode('landing');
    this.startClock();
  }

  private mountElements(): void {
    // 1. Create or query nav-anchor
    let anchor = this.container.querySelector<HTMLElement>('[data-nav-anchor]');
    if (!anchor) {
      anchor = document.createElement('div');
      anchor.setAttribute('data-nav-anchor', 'true');
      anchor.className = 'nav-anchor flex items-center select-none z-50';
      anchor.innerHTML = `
        <a href="#top" data-nav-home="true" class="inline-flex items-center text-ink-primary transition-opacity duration-200 hover:opacity-80">
          ${createWordmarkHtml(false, 'nav')}
        </a>
      `;
      this.container.appendChild(anchor);
    }
    this.anchorEl = anchor;
    this.homeLink = anchor.querySelector('[data-nav-home]');
    if (this.homeLink) {
      this.boundHomeClick = (e: Event) => {
        e.preventDefault();
        if (this.onHomeClick) {
          this.onHomeClick();
        } else if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          const prefersReduced =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
        }
      };
      this.homeLink.addEventListener('click', this.boundHomeClick);
    }

    // 2. Create or query tab-free right cluster (Cairo status chip + Theme Toggle)
    let cluster = this.container.querySelector<HTMLElement>('[data-nav-cluster]');
    if (!cluster) {
      cluster = document.createElement('div');
      cluster.setAttribute('data-nav-cluster', 'true');
      cluster.className = 'nav-cluster items-center gap-2 sm:gap-3 select-none z-50';
      cluster.innerHTML = `
        <div
          data-nav-status="true"
          class="hidden sm:inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-[11px] font-mono font-medium tracking-[0.06em] text-ink-secondary shadow-control"
        >
          <span class="relative flex h-2 w-2" aria-hidden="true">
            <span class="inline-flex h-2 w-2 rounded-full bg-signal-live"></span>
          </span>
          <span>Cairo</span>
          <span class="text-border-strong" aria-hidden="true">·</span>
          <span data-nav-clock="true" class="tabular-nums text-ink-primary">${formatCairoTime()}</span>
        </div>
        <button
          type="button"
          data-theme-toggle="true"
          aria-label="Switch to dark mode"
          class="relative inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-full bg-surface-2 hover:bg-surface-3 text-ink-primary shadow-control hover:shadow-control-hover cursor-pointer transition-[background-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <span data-theme-icon-wrap="sun" class="absolute inset-0 flex items-center justify-center transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]">
            ${SUN_SVG}
          </span>
          <span data-theme-icon-wrap="moon" class="absolute inset-0 flex items-center justify-center transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]">
            ${MOON_SVG}
          </span>
        </button>
      `;
      this.container.appendChild(cluster);
    }
    this.clusterEl = cluster;
    this.clockEl = cluster.querySelector<HTMLElement>('[data-nav-clock]');
    this.themeToggleBtn = cluster.querySelector<HTMLButtonElement>('button[data-theme-toggle]');
    this.sunWrapper = cluster.querySelector<HTMLElement>('[data-theme-icon-wrap="sun"]');
    this.moonWrapper = cluster.querySelector<HTMLElement>('[data-theme-icon-wrap="moon"]');

    if (this.themeToggleBtn) {
      this.boundToggleClick = () => {
        this.onThemeToggle?.();
      };
      this.themeToggleBtn.addEventListener('click', this.boundToggleClick);
    }
  }

  private startClock(): void {
    this.updateClock();
    this.clockIntervalId = setInterval(() => this.updateClock(), 30_000);
  }

  private updateClock(): void {
    if (this.clockEl) {
      this.clockEl.textContent = formatCairoTime();
    }
  }

  public setTheme(mode: ThemeMode): void {
    this.themeMode = mode;
    const isDark = mode === 'dark';

    if (this.themeToggleBtn) {
      this.themeToggleBtn.setAttribute(
        'aria-label',
        isDark ? 'Switch to light mode' : 'Switch to dark mode'
      );
      this.themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    }

    // Contextual icon cross-fade: in Light mode show Moon (target action), in Dark mode show Sun
    if (this.moonWrapper) {
      if (isDark) {
        this.moonWrapper.classList.add('scale-[0.25]', 'opacity-0', 'blur-[4px]');
        this.moonWrapper.classList.remove('scale-100', 'opacity-100', 'blur-0');
      } else {
        this.moonWrapper.classList.remove('scale-[0.25]', 'opacity-0', 'blur-[4px]');
        this.moonWrapper.classList.add('scale-100', 'opacity-100', 'blur-0');
      }
    }

    if (this.sunWrapper) {
      if (isDark) {
        this.sunWrapper.classList.remove('scale-[0.25]', 'opacity-0', 'blur-[4px]');
        this.sunWrapper.classList.add('scale-100', 'opacity-100', 'blur-0');
      } else {
        this.sunWrapper.classList.add('scale-[0.25]', 'opacity-0', 'blur-[4px]');
        this.sunWrapper.classList.remove('scale-100', 'opacity-100', 'blur-0');
      }
    }
  }

  public getTheme(): ThemeMode {
    return this.themeMode;
  }

  public getMode(): BarMode {
    return this.mode;
  }

  public getNavHeight(windowWidth?: number): number {
    const width = windowWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1200);
    return width >= NAV_DIMENSIONS.breakpointDesktop
      ? NAV_DIMENSIONS.desktopHeight
      : NAV_DIMENSIONS.mobileHeight;
  }

  public getNavLogoRect(): DOMRect {
    if (this.anchorEl) {
      return this.anchorEl.getBoundingClientRect();
    }
    return this.container.getBoundingClientRect();
  }

  public setMode(mode: BarMode): void {
    this.mode = mode;
    this.container.setAttribute('data-bar-mode', mode);

    if (mode === 'landing') {
      if (this.anchorEl) {
        this.anchorEl.classList.add('invisible', 'pointer-events-none', 'absolute', 'opacity-0');
        this.anchorEl.classList.remove('visible', 'opacity-100', 'relative');
      }
      if (this.clusterEl) {
        this.clusterEl.classList.add('hidden', 'opacity-0', 'pointer-events-none');
        this.clusterEl.classList.remove('flex', 'opacity-100');
      }
    } else {
      if (this.anchorEl) {
        this.anchorEl.classList.remove('invisible', 'pointer-events-none', 'absolute', 'opacity-0');
        this.anchorEl.classList.add('visible', 'opacity-100', 'relative');
      }
      if (this.clusterEl) {
        this.clusterEl.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
        this.clusterEl.classList.add('flex', 'opacity-100');
      }
    }
  }

  public revealNavCluster(): gsap.core.Timeline {
    const tl = gsap.timeline();
    if (!this.clusterEl) return tl;

    this.clusterEl.classList.remove('hidden', 'pointer-events-none');
    this.clusterEl.classList.add('flex');

    const children = Array.from(this.clusterEl.children) as HTMLElement[];
    tl.fromTo(
      children,
      { opacity: 0, y: 6 },
      {
        opacity: 1,
        y: 0,
        stagger: TRANSITION_TIMINGS.navTabsStagger,
        duration: TRANSITION_TIMINGS.navTabsDuration,
        ease: 'power2.out',
      }
    );
    return tl;
  }

  public destroy(): void {
    if (this.clockIntervalId !== null) {
      clearInterval(this.clockIntervalId);
      this.clockIntervalId = null;
    }
    if (this.homeLink && this.boundHomeClick) {
      this.homeLink.removeEventListener('click', this.boundHomeClick);
      this.boundHomeClick = null;
    }
    if (this.themeToggleBtn && this.boundToggleClick) {
      this.themeToggleBtn.removeEventListener('click', this.boundToggleClick);
      this.boundToggleClick = null;
    }
    if (this.anchorEl) {
      this.anchorEl.remove();
      this.anchorEl = null;
    }
    if (this.clusterEl) {
      this.clusterEl.remove();
      this.clusterEl = null;
    }
    this.homeLink = null;
    this.clockEl = null;
    this.themeToggleBtn = null;
    this.sunWrapper = null;
    this.moonWrapper = null;
  }
}
