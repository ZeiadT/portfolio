import type { Engine, ExperienceEntry, ThemeMode } from '@/domain/types';
import { WaveDividerCanvas } from './WaveDividerCanvas';

export interface ExperienceSectionOptions {
  initialTheme?: ThemeMode;
  onReachOut?: () => void;
  reducedMotion?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Zone 2: Work Experience — Surface Drift & Caustics + Quiet Giant Statement.
 * Wide open-water milestone bands separated by scroll-velocity-reactive wave hairlines,
 * opening into an unboxed editorial keynote statement that scrolls into the Horizon Tide.
 */
export class ExperienceSection implements Engine {
  public readonly id = 'experience-section';

  private readonly entries: readonly ExperienceEntry[];
  private readonly onReachOut?: () => void;
  private readonly reducedMotionOverride?: boolean;
  private theme: ThemeMode;

  private rootEl: HTMLElement | null = null;
  private cardEls: HTMLElement[] = [];
  private dividers: WaveDividerCanvas[] = [];
  private ctaBtn: HTMLButtonElement | null = null;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private animFrameId: number | null = null;

  private reducedMotion = false;
  private startTime = 0;
  private lastScrollY = 0;
  private lastScrollTime = 0;
  private scrollVelocity = 0;

  constructor(
    entries: readonly ExperienceEntry[],
    options: ExperienceSectionOptions = {}
  ) {
    this.entries = entries;
    this.theme = options.initialTheme ?? 'light';
    this.onReachOut = options.onReachOut;
    this.reducedMotionOverride = options.reducedMotion;
  }

  public mount(container: HTMLElement): void {
    this.destroy();

    this.reducedMotion =
      this.reducedMotionOverride ??
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);

    const section = document.createElement('section');
    section.id = this.id;
    section.setAttribute('data-experience-section', 'true');
    section.setAttribute('aria-labelledby', 'experience-section-heading');
    section.className = 'w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-22';

    const header = document.createElement('header');
    header.className =
      'flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-border-subtle mb-12 sm:mb-14';
    header.innerHTML = `
      <div>
        <div class="inline-flex items-center gap-2 text-xs font-mono font-semibold tracking-[0.12em] uppercase text-ink-muted">
          <span class="w-1.5 h-1.5 rounded-full bg-accent-solid" aria-hidden="true"></span>
          <span>Experience · The Journey</span>
        </div>
        <h2
          id="experience-section-heading"
          class="mt-2 text-[clamp(1.375rem,1.15rem+0.8vw,1.875rem)] font-medium tracking-[-0.02em] leading-[1.22] text-ink-primary text-balance"
        >
          Chapters Shaped by Craft
        </h2>
      </div>
      <p class="text-sm text-ink-muted max-w-[42ch] leading-relaxed text-pretty">
        Production systems built across mobile tracking, internal software, and database engineering.
      </p>
    `;

    const stage = document.createElement('div');
    stage.className = 'max-w-[920px] mx-auto flex flex-col gap-6';

    this.cardEls = [];
    this.dividers = [];

    this.entries.forEach((entry, index) => {
      const card = this.buildMilestoneCard(entry);
      stage.appendChild(card);
      this.cardEls.push(card);

      const dividerHost = document.createElement('div');
      dividerHost.className = 'w-full py-1';
      stage.appendChild(dividerHost);

      const divider = new WaveDividerCanvas({
        phaseOffset: index * 1.35,
        initialTheme: this.theme,
        reducedMotion: this.reducedMotion,
      });
      divider.mount(dividerHost);
      this.dividers.push(divider);
    });

    const quietStatement = document.createElement('div');
    quietStatement.setAttribute('data-quiet-statement', 'true');
    quietStatement.className =
      'w-full max-w-[820px] mx-auto text-center pt-14 sm:pt-20 pb-4 flex flex-col items-center';
    quietStatement.innerHTML = `
      <p class="inline-flex items-center gap-2 text-xs font-mono font-semibold tracking-[0.12em] uppercase text-ink-muted">
        <span class="w-1.5 h-1.5 rounded-full bg-accent-solid" aria-hidden="true"></span>
        <span>Next Chapter · Unwritten</span>
      </p>
      <p class="mt-6 text-[clamp(1.875rem,1.25rem+2.6vw,3.25rem)] font-normal tracking-[-0.03em] leading-[1.16] text-ink-primary text-balance">
        Most apps feel heavy because the thinking was.
        <span class="text-ink-secondary block mt-1">Let’s build something that feels calm.</span>
      </p>
      <button
        type="button"
        data-experience-cta="true"
        class="mt-9 inline-flex items-center justify-center gap-2 min-h-[44px] pl-6 pr-5 rounded-[12px] bg-accent-solid hover:bg-accent-hover text-white text-sm font-medium active:scale-[0.96] transition-[background-color,transform] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
      >
        <span>Start a conversation</span>
        <span aria-hidden="true">↓</span>
      </button>
    `;

    const cta = quietStatement.querySelector<HTMLButtonElement>('[data-experience-cta="true"]');
    if (cta) {
      cta.addEventListener('click', this.handleCtaClick);
      this.ctaBtn = cta;
    }

    section.append(header, stage, quietStatement);
    container.appendChild(section);
    this.rootEl = section;

    this.setupActivationObserver();
    this.setupScrollAndLoop();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(stage);
    }
  }

  public setTheme(mode: ThemeMode): void {
    this.theme = mode;
    for (const divider of this.dividers) {
      divider.setTheme(mode);
      divider.draw(this.getElapsedSeconds());
    }
  }

  public resize(): void {
    const elapsed = this.getElapsedSeconds();
    for (const divider of this.dividers) {
      divider.resize();
      divider.draw(elapsed);
    }
  }

  public destroy(): void {
    if (this.animFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    window.removeEventListener('scroll', this.handleScroll);

    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.ctaBtn) {
      this.ctaBtn.removeEventListener('click', this.handleCtaClick);
      this.ctaBtn = null;
    }

    for (const divider of this.dividers) {
      divider.destroy();
    }
    this.dividers = [];
    this.cardEls = [];

    if (this.rootEl?.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
    this.rootEl = null;
    this.scrollVelocity = 0;
  }

  private buildMilestoneCard(entry: ExperienceEntry): HTMLElement {
    const card = document.createElement('article');
    card.setAttribute('data-experience-card', entry.id);
    card.setAttribute('data-active', this.reducedMotion ? 'true' : 'false');
    card.className =
      'surface-drift-card relative overflow-hidden rounded-[24px] bg-surface-1/92 p-4 shadow-card hover:shadow-card-hover transition-[box-shadow,transform,opacity] duration-300 ease-out';

    const metricHtml = entry.metric
      ? `
        <div class="inline-flex items-baseline gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-surface-2 self-start">
          <span class="font-mono text-xl font-semibold tracking-[-0.02em] text-accent-text tabular-nums">${escapeHtml(entry.metric.value)}</span>
          <span class="font-mono text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-muted">${escapeHtml(entry.metric.label)}</span>
        </div>
      `
      : '';

    const highlightsHtml = entry.highlights
      .map(
        (item) => `
          <li class="relative pl-4 text-sm leading-relaxed text-ink-secondary">
            <span class="absolute left-0 top-[0.6em] w-1.5 h-1.5 rounded-full bg-border-strong surface-drift-bullet transition-[background-color] duration-200" aria-hidden="true"></span>
            ${escapeHtml(item)}
          </li>
        `
      )
      .join('');

    const chipsHtml = entry.techTags
      .map(
        (tag) =>
          `<span class="px-2.5 py-1 rounded-[8px] bg-surface-2 text-ink-primary font-mono text-[11px] font-medium tracking-[0.03em]">${escapeHtml(tag)}</span>`
      )
      .join('');

    card.innerHTML = `
      <div class="surface-drift-caustic pointer-events-none absolute inset-0" aria-hidden="true"></div>
      <div class="relative z-10 flex flex-col gap-3.5 p-2 sm:p-3">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 class="text-xl font-medium tracking-[-0.015em] text-ink-primary">${escapeHtml(entry.role)}</h3>
            <p class="mt-1 text-sm text-ink-secondary">${escapeHtml(entry.company)} · ${escapeHtml(entry.location)}</p>
          </div>
          <span class="inline-flex items-center px-2.5 py-1 rounded-[8px] bg-surface-2 text-ink-muted font-mono text-[11px] font-semibold tracking-[0.06em] uppercase tabular-nums whitespace-nowrap">
            ${escapeHtml(entry.period)}
          </span>
        </div>
        <p class="text-[15px] leading-[1.6] text-ink-secondary max-w-[62ch] text-pretty">
          ${escapeHtml(entry.summary)}
        </p>
        ${metricHtml}
        <ul class="flex flex-col gap-2 list-none p-0 m-0">
          ${highlightsHtml}
        </ul>
        <div class="flex flex-wrap gap-1.5 pt-3 border-t border-border-subtle">
          ${chipsHtml}
        </div>
      </div>
    `;

    return card;
  }

  private setupActivationObserver(): void {
    if (this.reducedMotion) return;

    if (typeof IntersectionObserver === 'undefined') {
      for (const card of this.cardEls) {
        card.setAttribute('data-active', 'true');
      }
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-active', 'true');
          }
        }
      },
      { threshold: 0.18 }
    );

    for (const card of this.cardEls) {
      this.observer.observe(card);
    }
  }

  private setupScrollAndLoop(): void {
    if (this.reducedMotion) return;

    this.startTime = performance.now();
    this.lastScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.lastScrollTime = this.startTime;
    window.addEventListener('scroll', this.handleScroll, { passive: true });

    if (typeof requestAnimationFrame !== 'undefined') {
      this.animFrameId = requestAnimationFrame(this.tick);
    }
  }

  private handleScroll = (): void => {
    const now = performance.now();
    const dt = Math.max(8, now - this.lastScrollTime);
    const dy = window.scrollY - this.lastScrollY;
    this.scrollVelocity = this.scrollVelocity * 0.6 + (dy / dt) * 16 * 0.4;
    this.lastScrollY = window.scrollY;
    this.lastScrollTime = now;
  };

  private handleCtaClick = (): void => {
    this.onReachOut?.();
  };

  private getElapsedSeconds(): number {
    if (this.reducedMotion || this.startTime === 0) return 0;
    return (performance.now() - this.startTime) / 1000;
  }

  private tick = (): void => {
    this.animFrameId = null;
    if (!this.rootEl) return;

    const elapsed = this.getElapsedSeconds();
    this.scrollVelocity *= 0.9;

    this.cardEls.forEach((card, index) => {
      const cx = 50 + Math.sin(elapsed * 0.55 + index * 2.1) * 32;
      card.style.setProperty('--cx', `${cx.toFixed(1)}%`);
    });

    for (const divider of this.dividers) {
      divider.setScrollVelocity(this.scrollVelocity);
      divider.draw(elapsed);
    }

    if (typeof requestAnimationFrame !== 'undefined') {
      this.animFrameId = requestAnimationFrame(this.tick);
    }
  };
}
