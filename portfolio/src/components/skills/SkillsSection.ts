import { gsap } from 'gsap';
import type { Engine, SkillCategory, SkillItem, ThemeMode } from '@/domain/types';
import { SKILL_CATEGORIES } from '@/data/skills';
import { getSkillIconSvg } from './skillIcons';
import {
  SKILLS_REVEAL_TIMINGS,
  SkillsRevealAnimator,
  computeAdaptiveStaggerStep,
} from './SkillsRevealAnimator';

export type SkillsLayoutMode = 'matrix' | 'categories';

export interface SkillsSectionOptions {
  initialLayout?: SkillsLayoutMode;
  initialTheme?: ThemeMode;
  rng?: () => number;
  reducedMotion?: boolean;
}

const BENTO_CATEGORY_SPANS: Readonly<Record<string, string>> = {
  languages: 'md:col-span-3 lg:col-span-3',
  'android-sdk': 'md:col-span-3 lg:col-span-5',
  'cross-platform': 'md:col-span-3 lg:col-span-4',
  'architecture-cs': 'md:col-span-3 lg:col-span-5',
  'async-network-storage': 'md:col-span-3 lg:col-span-4',
  'di-testing': 'md:col-span-3 lg:col-span-3',
  'backend-cloud-ai': 'md:col-span-3 lg:col-span-5',
  'tooling-commerce': 'md:col-span-3 lg:col-span-4',
  'soft-skills': 'md:col-span-6 lg:col-span-3',
};

const DEFAULT_BENTO_SPAN = 'md:col-span-3 lg:col-span-4';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ACTIVE_TAB_CLASSES = 'bg-surface-1 text-ink-primary shadow-control';
const INACTIVE_TAB_CLASSES = 'bg-transparent text-ink-secondary hover:text-ink-primary shadow-none';
const BASE_TAB_CLASSES =
  'min-h-[36px] px-4 py-1.5 rounded-[8px] text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer select-none active:scale-[0.96] transition-[color,background-color,box-shadow,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';

/**
 * Zone 4: Dual-Layout Engineering Stack & Capabilities Matrix.
 * - 'matrix' (default): flagship highlight icon+name cards
 * - 'categories': 12-column Bento grid of all 9 CV categories
 * Fixed DOM slot order with ocean-surface reveal choreography.
 */
export class SkillsSection implements Engine {
  public readonly id = 'skills-section';

  private readonly categories: readonly SkillCategory[];
  private readonly options: SkillsSectionOptions;
  private readonly animator: SkillsRevealAnimator;

  private currentLayout: SkillsLayoutMode;
  private rootEl: HTMLElement | null = null;
  private stageEl: HTMLElement | null = null;
  private toggleEl: HTMLElement | null = null;
  private matrixTabEl: HTMLButtonElement | null = null;
  private categoriesTabEl: HTMLButtonElement | null = null;
  private observer: IntersectionObserver | null = null;
  private heightTween: gsap.core.Tween | null = null;
  private hasRevealed = false;
  private isMounted = false;
  private isReducedMotion = false;

  constructor(
    categories: readonly SkillCategory[] = SKILL_CATEGORIES,
    options: SkillsSectionOptions = {}
  ) {
    this.categories = categories;
    this.options = options;
    this.currentLayout = options.initialLayout ?? 'matrix';
    this.animator = new SkillsRevealAnimator();
  }

  public getLayout(): SkillsLayoutMode {
    return this.currentLayout;
  }

  public mount(container: HTMLElement): void {
    this.destroy();

    this.isMounted = true;
    this.hasRevealed = false;
    this.currentLayout = this.options.initialLayout ?? 'matrix';
    this.isReducedMotion =
      this.options.reducedMotion ??
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);

    const section = document.createElement('section');
    section.id = this.id;
    section.setAttribute('data-skills-section', 'true');
    section.setAttribute('aria-labelledby', 'skills-section-heading');
    section.className = 'w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-22';

    section.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-5 border-b border-border-subtle mb-10">
        <div class="space-y-2">
          <p class="inline-flex items-center gap-2 text-xs font-mono font-semibold tracking-[0.12em] uppercase text-ink-muted">
            <span class="w-1.5 h-1.5 rounded-full bg-accent-solid" aria-hidden="true"></span>
            <span>Skills · Technical Stack</span>
          </p>
          <h2
            id="skills-section-heading"
            class="text-[clamp(1.375rem,1.15rem+0.8vw,1.875rem)] font-medium tracking-[-0.02em] leading-[1.22] text-ink-primary text-balance"
          >
            Engineering Stack &amp; Capabilities
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Skills view layout"
          data-skills-tablist="true"
          class="inline-flex self-start sm:self-auto items-center gap-1 p-1 rounded-[12px] bg-surface-2 shadow-control"
        >
          <button
            type="button"
            role="tab"
            id="skills-tab-matrix"
            aria-controls="skills-stage-panel"
            data-skills-tab="matrix"
            class="${BASE_TAB_CLASSES}"
          >
            Matrix
          </button>
          <button
            type="button"
            role="tab"
            id="skills-tab-categories"
            aria-controls="skills-stage-panel"
            data-skills-tab="categories"
            class="${BASE_TAB_CLASSES}"
          >
            Categories
          </button>
        </div>
      </div>

      <div
        id="skills-stage-panel"
        role="tabpanel"
        data-skills-stage="true"
        class="w-full"
      ></div>
    `;

    container.appendChild(section);
    this.rootEl = section;
    this.stageEl = section.querySelector<HTMLElement>('[data-skills-stage="true"]');
    this.toggleEl = section.querySelector<HTMLElement>('[data-skills-tablist="true"]');
    this.matrixTabEl = section.querySelector<HTMLButtonElement>('[data-skills-tab="matrix"]');
    this.categoriesTabEl = section.querySelector<HTMLButtonElement>('[data-skills-tab="categories"]');

    this.matrixTabEl?.addEventListener('click', this.onMatrixClick);
    this.categoriesTabEl?.addEventListener('click', this.onCategoriesClick);
    this.toggleEl?.addEventListener('keydown', this.onTablistKeyDown);

    this.syncTabStates();
    this.renderCurrentLayout();

    if (this.isReducedMotion || typeof IntersectionObserver === 'undefined') {
      this.hasRevealed = true;
      this.revealCurrentItems();
    } else {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting) && !this.hasRevealed) {
            this.hasRevealed = true;
            this.revealCurrentItems();
            this.observer?.disconnect();
            this.observer = null;
          }
        },
        { threshold: 0.12 }
      );
      this.observer.observe(section);
    }
  }

  public setTheme(_mode: ThemeMode): void {
    // Styling resolves cleanly via Atelier Mineral v2 CSS tokens.
  }

  public destroy(): void {
    this.isMounted = false;
    this.animator.destroy();
    this.killHeightTween();

    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    this.matrixTabEl?.removeEventListener('click', this.onMatrixClick);
    this.categoriesTabEl?.removeEventListener('click', this.onCategoriesClick);
    this.toggleEl?.removeEventListener('keydown', this.onTablistKeyDown);

    this.matrixTabEl = null;
    this.categoriesTabEl = null;
    this.toggleEl = null;
    this.stageEl = null;

    if (this.rootEl?.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
    this.rootEl = null;
  }

  private onMatrixClick = (): void => {
    this.switchLayout('matrix');
  };

  private onCategoriesClick = (): void => {
    this.switchLayout('categories');
  };

  private onTablistKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.switchLayout(this.currentLayout === 'matrix' ? 'categories' : 'matrix', true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.switchLayout(this.currentLayout === 'categories' ? 'matrix' : 'categories', true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.switchLayout('matrix', true);
    } else if (event.key === 'End') {
      event.preventDefault();
      this.switchLayout('categories', true);
    }
  };

  private switchLayout(next: SkillsLayoutMode, focusTab = false): void {
    if (!this.isMounted) return;
    if (next === this.currentLayout) {
      if (focusTab) this.focusActiveTab();
      return;
    }

    const currentItems = this.getRevealTargets();
    this.currentLayout = next;
    this.syncTabStates();
    if (focusTab) this.focusActiveTab();

    if (this.isReducedMotion || currentItems.length === 0) {
      this.killHeightTween();
      this.renderCurrentLayout();
      this.hasRevealed = true;
      this.revealCurrentItems();
      return;
    }

    this.killHeightTween();
    this.animator.sink(
      currentItems,
      () => {
        if (!this.isMounted || this.currentLayout !== next) return;
        this.swapLayoutWithHeightTween();
        this.hasRevealed = true;
        this.revealCurrentItems();
      },
      { reducedMotion: this.isReducedMotion }
    );
  }

  private swapLayoutWithHeightTween(): void {
    const stage = this.stageEl;
    if (!stage) {
      this.renderCurrentLayout();
      return;
    }

    const startHeight = stage.getBoundingClientRect().height || stage.offsetHeight;
    this.renderCurrentLayout();
    const endHeight = stage.scrollHeight || stage.getBoundingClientRect().height;

    this.killHeightTween();
    stage.style.overflow = 'hidden';
    stage.style.height = `${startHeight}px`;

    this.heightTween = gsap.to(stage, {
      height: endHeight,
      duration: 0.45,
      ease: 'power3.out',
      onComplete: () => {
        gsap.set(stage, { clearProps: 'height,overflow' });
        this.heightTween = null;
      },
    });
  }

  private killHeightTween(): void {
    if (this.heightTween) {
      this.heightTween.kill();
      this.heightTween = null;
    }
    if (this.stageEl) {
      gsap.set(this.stageEl, { clearProps: 'height,overflow' });
    }
  }

  private syncTabStates(): void {
    const isMatrix = this.currentLayout === 'matrix';
    if (this.matrixTabEl) {
      this.matrixTabEl.setAttribute('aria-selected', String(isMatrix));
      this.matrixTabEl.setAttribute('tabindex', isMatrix ? '0' : '-1');
      this.matrixTabEl.className = `${BASE_TAB_CLASSES} ${
        isMatrix ? ACTIVE_TAB_CLASSES : INACTIVE_TAB_CLASSES
      }`;
    }
    if (this.categoriesTabEl) {
      this.categoriesTabEl.setAttribute('aria-selected', String(!isMatrix));
      this.categoriesTabEl.setAttribute('tabindex', !isMatrix ? '0' : '-1');
      this.categoriesTabEl.className = `${BASE_TAB_CLASSES} ${
        !isMatrix ? ACTIVE_TAB_CLASSES : INACTIVE_TAB_CLASSES
      }`;
    }
    if (this.stageEl) {
      this.stageEl.setAttribute(
        'aria-labelledby',
        isMatrix ? 'skills-tab-matrix' : 'skills-tab-categories'
      );
    }
  }

  private focusActiveTab(): void {
    (this.currentLayout === 'matrix' ? this.matrixTabEl : this.categoriesTabEl)?.focus();
  }

  private renderCurrentLayout(): void {
    if (!this.stageEl) return;

    if (this.currentLayout === 'matrix') {
      const skills: SkillItem[] = this.categories
        .flatMap((c) => c.skills)
        .filter((s) => s.highlight === true);

      const cardsHtml = skills
        .map(
          (skill) => `
            <div
              data-skill-card="${escapeHtml(skill.id)}"
              class="flex items-center gap-3 px-4 py-3.5 rounded-[12px] bg-surface-1 shadow-card hover:shadow-card-hover transition-[box-shadow,transform] duration-150 ease-out"
            >
              <span class="w-8 h-8 rounded-[8px] bg-surface-2 text-accent-text inline-flex items-center justify-center shrink-0">
                ${getSkillIconSvg(skill.iconKey, 'w-4 h-4')}
              </span>
              <span class="text-sm font-medium text-ink-primary truncate">${escapeHtml(skill.name)}</span>
            </div>
          `
        )
        .join('');

      this.stageEl.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-3.5">
          ${cardsHtml}
        </div>
      `;
      return;
    }

    const categoriesHtml = this.categories
      .map((cat) => {
        const span = BENTO_CATEGORY_SPANS[cat.id] ?? DEFAULT_BENTO_SPAN;
        const chipsHtml = cat.skills
          .map(
            (skill) => `
              <span
                class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-surface-2 text-ink-primary text-xs font-medium"
              >
                <span class="text-ink-muted inline-flex items-center">${getSkillIconSvg(skill.iconKey, 'w-3.5 h-3.5')}</span>
                <span>${escapeHtml(skill.name)}</span>
              </span>
            `
          )
          .join('');

        return `
          <article
            data-skill-category="${escapeHtml(cat.id)}"
            class="col-span-1 ${span} rounded-[24px] bg-surface-1 p-4 shadow-card flex flex-col gap-3.5"
          >
            <div class="flex items-center justify-between gap-2 px-1 pt-1">
              <div class="flex items-center gap-2.5">
                <span class="w-8 h-8 rounded-[8px] bg-surface-2 text-ink-primary inline-flex items-center justify-center shrink-0">
                  ${getSkillIconSvg(cat.iconKey, 'w-4 h-4')}
                </span>
                <h3 class="text-sm sm:text-base font-medium tracking-[-0.01em] text-ink-primary">${escapeHtml(cat.name)}</h3>
              </div>
              <span class="font-mono text-[11px] font-medium text-ink-muted tabular-nums">${String(cat.skills.length).padStart(2, '0')}</span>
            </div>
            <div class="flex flex-wrap gap-1.5 px-1 pb-1">
              ${chipsHtml}
            </div>
          </article>
        `;
      })
      .join('');

    this.stageEl.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4 sm:gap-5">
        ${categoriesHtml}
      </div>
    `;
  }

  private getRevealTargets(): HTMLElement[] {
    if (!this.stageEl) return [];
    const selector =
      this.currentLayout === 'matrix' ? '[data-skill-card]' : '[data-skill-category]';
    return Array.from(this.stageEl.querySelectorAll<HTMLElement>(selector));
  }

  private revealCurrentItems(): void {
    const items = this.getRevealTargets();
    const step =
      this.currentLayout === 'matrix'
        ? computeAdaptiveStaggerStep(items.length)
        : SKILLS_REVEAL_TIMINGS.categoryStaggerStep;
    this.animator.reveal(items, {
      staggerStep: step,
      reducedMotion: this.isReducedMotion,
      rng: this.options.rng,
    });
  }
}
