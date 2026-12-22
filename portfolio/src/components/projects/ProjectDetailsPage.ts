import gsap from 'gsap';
import type { Engine, ProjectDetails, ThemeMode } from '@/domain/types';
import { resolveProjectAccent } from '@/data/studioPalettes';
import { ProjectHeader } from './ProjectHeader';
import { ProjectMetrics } from './ProjectMetrics';
import { ProjectArchitecture } from './ProjectArchitecture';
import { ProjectCodeScratchpad } from './ProjectCodeScratchpad';
import { ProjectGallery } from './ProjectGallery';
import { ProjectFooter } from './ProjectFooter';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface ProjectDetailsPageOptions {
  projects: readonly ProjectDetails[];
  mainStage?: HTMLElement | null;
  initialTheme?: ThemeMode;
  reducedMotion?: boolean;
  onClose?: () => void;
}

const SLIDE_DURATION = 0.55;
const SLIDE_EASE = 'power3.inOut';

/**
 * Full-screen side-sliding Project Details page.
 * Slides horizontally from the right edge (`x: 100% -> 0%`) while sliding the main stage
 * left (`x: 0% -> -100%`), restoring exact `window.scrollY` and focus on close.
 * Reuses all 6 Atelier Mineral v2 project deep-dive sub-components plus a Prev/Next switcher.
 */
export class ProjectDetailsPage implements Engine {
  public readonly id = 'project-details-page';

  private readonly projects: readonly ProjectDetails[];
  private readonly mainStage: HTMLElement | null;
  private readonly reducedMotionOverride?: boolean;
  private readonly onCloseCallback?: () => void;

  private container: HTMLElement | null = null;
  private rootEl: HTMLElement | null = null;
  private themeMode: ThemeMode;

  private headerComponent: ProjectHeader | null = null;
  private metricsComponent: ProjectMetrics | null = null;
  private architectureComponent: ProjectArchitecture | null = null;
  private codeScratchpadComponent: ProjectCodeScratchpad | null = null;
  private galleryComponent: ProjectGallery | null = null;
  private footerComponent: ProjectFooter | null = null;
  private switcherCleanups: Array<() => void> = [];

  private isOpenState = false;
  private activeProject: ProjectDetails | null = null;
  private slideTimeline: gsap.core.Timeline | null = null;
  private savedScrollY = 0;
  private savedBodyOverflow = '';
  private isScrollLocked = false;
  private previousActiveElement: HTMLElement | null = null;
  private boundKeyDown: ((e: KeyboardEvent) => void) | null = null;

  constructor(options: ProjectDetailsPageOptions) {
    this.projects = options.projects;
    this.mainStage = options.mainStage ?? null;
    this.themeMode = options.initialTheme ?? 'light';
    this.reducedMotionOverride = options.reducedMotion;
    this.onCloseCallback = options.onClose;
  }

  public mount(container: HTMLElement): void {
    this.destroy();
    this.container = container;

    const article = document.createElement('article');
    article.setAttribute('data-project-details-page', 'true');
    article.setAttribute('tabindex', '-1');
    article.className =
      'w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8 select-text outline-none';

    container.appendChild(article);
    this.rootEl = article;
  }

  public open(project: ProjectDetails): void {
    if (!this.container || !this.rootEl) return;

    this.killSlideTimeline();

    // If already open, switch projects in place without re-sliding
    if (this.isOpenState) {
      this.activeProject = project;
      this.container.scrollTop = 0;
      this.renderProject(project);
      this.focusHeading();
      return;
    }

    this.previousActiveElement = document.activeElement as HTMLElement | null;
    this.savedScrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;

    if (!this.isScrollLocked && typeof document !== 'undefined' && document.body) {
      this.savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      this.isScrollLocked = true;
    }

    this.isOpenState = true;
    this.activeProject = project;
    this.container.scrollTop = 0;
    this.container.classList.remove('hidden');
    this.container.setAttribute('aria-hidden', 'false');
    this.mainStage?.setAttribute('aria-hidden', 'true');

    this.renderProject(project);
    this.attachWindowKeyDown();

    if (this.isReducedMotion()) {
      if (this.mainStage) {
        this.mainStage.style.visibility = 'hidden';
        gsap.set(this.mainStage, { clearProps: 'transform,x' });
      }
      gsap.set(this.container, { clearProps: 'transform,x' });
      this.focusHeading();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        if (this.mainStage) {
          this.mainStage.style.visibility = 'hidden';
          gsap.set(this.mainStage, { clearProps: 'transform,x' });
        }
        if (this.container) {
          gsap.set(this.container, { clearProps: 'transform,x' });
        }
        this.slideTimeline = null;
        this.focusHeading();
      },
    });

    if (this.mainStage) {
      this.mainStage.style.visibility = 'visible';
      tl.fromTo(
        this.mainStage,
        { x: '0%' },
        { x: '-100%', duration: SLIDE_DURATION, ease: SLIDE_EASE },
        0
      );
    }

    tl.fromTo(
      this.container,
      { x: '100%' },
      { x: '0%', duration: SLIDE_DURATION, ease: SLIDE_EASE },
      0
    );

    this.slideTimeline = tl;
  }

  public close(): void {
    if (!this.isOpenState || !this.container) return;

    this.killSlideTimeline();
    this.isOpenState = false;
    this.activeProject = null;
    this.detachWindowKeyDown();
    this.restoreScrollLock();

    const finishClose = () => {
      if (this.container) {
        this.container.classList.add('hidden');
        this.container.setAttribute('aria-hidden', 'true');
        gsap.set(this.container, { clearProps: 'transform,x' });
      }
      if (this.mainStage) {
        this.mainStage.style.visibility = 'visible';
        this.mainStage.setAttribute('aria-hidden', 'false');
        gsap.set(this.mainStage, { clearProps: 'transform,x' });
      }
      this.slideTimeline = null;
      this.clearSubComponents();

      if (this.previousActiveElement && typeof this.previousActiveElement.focus === 'function') {
        this.previousActiveElement.focus();
      }
      this.previousActiveElement = null;
      this.onCloseCallback?.();
    };

    if (this.mainStage) {
      this.mainStage.style.visibility = 'visible';
      this.mainStage.setAttribute('aria-hidden', 'false');
    }

    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, this.savedScrollY);
    }

    if (this.isReducedMotion()) {
      finishClose();
      return;
    }

    const tl = gsap.timeline({ onComplete: finishClose });
    tl.fromTo(
      this.container,
      { x: '0%' },
      { x: '100%', duration: SLIDE_DURATION, ease: SLIDE_EASE },
      0
    );
    if (this.mainStage) {
      tl.fromTo(
        this.mainStage,
        { x: '-100%' },
        { x: '0%', duration: SLIDE_DURATION, ease: SLIDE_EASE },
        0
      );
    }
    this.slideTimeline = tl;
  }

  public isOpen(): boolean {
    return this.isOpenState;
  }

  public setTheme(mode: ThemeMode): void {
    this.themeMode = mode;
    if (this.isOpenState && this.activeProject && this.container) {
      const prevScrollTop = this.container.scrollTop;
      this.renderProject(this.activeProject);
      this.container.scrollTop = prevScrollTop;
    }
  }

  public destroy(): void {
    this.killSlideTimeline();
    this.detachWindowKeyDown();
    this.restoreScrollLock();
    this.clearSubComponents();

    if (this.mainStage) {
      this.mainStage.style.visibility = 'visible';
      this.mainStage.setAttribute('aria-hidden', 'false');
      gsap.set(this.mainStage, { clearProps: 'transform,x' });
    }

    if (this.container) {
      this.container.classList.add('hidden');
      this.container.setAttribute('aria-hidden', 'true');
      gsap.set(this.container, { clearProps: 'transform,x' });
    }

    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }

    this.container = null;
    this.activeProject = null;
    this.isOpenState = false;
    this.previousActiveElement = null;
  }

  private renderProject(project: ProjectDetails): void {
    if (!this.rootEl) return;
    this.clearSubComponents();

    const resolvedAccent = resolveProjectAccent(project, this.themeMode);

    // 1. Header with accessible close/back button
    this.headerComponent = new ProjectHeader();
    const headerEl = this.headerComponent.render(project, () => this.close(), resolvedAccent);
    headerEl.classList.add('rounded-[24px]', 'shadow-card', 'border-b-0');
    const titleEl = headerEl.querySelector<HTMLElement>('[data-project-title]');
    if (titleEl && !titleEl.hasAttribute('tabindex')) {
      titleEl.setAttribute('tabindex', '-1');
    }
    this.rootEl.appendChild(headerEl);

    // 2. Metrics
    if (project.metrics && project.metrics.length > 0) {
      this.metricsComponent = new ProjectMetrics();
      this.rootEl.appendChild(this.metricsComponent.render(project.metrics));
    }

    // 3. Overview Prose
    const descriptionText = project.longDescription || project.description;
    if (descriptionText) {
      const overviewSection = document.createElement('section');
      overviewSection.setAttribute('data-project-overview', 'true');
      overviewSection.className = 'w-full flex flex-col gap-3 select-text';
      overviewSection.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" style="background-color: ${escapeHtml(resolvedAccent)}"></span>
          <h3 class="text-xs font-mono uppercase tracking-[0.1em] text-ink-muted font-semibold">Overview &amp; Architecture</h3>
        </div>
        <p class="text-sm sm:text-base text-ink-secondary leading-relaxed font-normal text-pretty max-w-[70ch]">${escapeHtml(descriptionText)}</p>
      `;
      this.rootEl.appendChild(overviewSection);
    }

    // 4. Architecture Graph
    if (project.architectureGraph) {
      this.architectureComponent = new ProjectArchitecture();
      this.rootEl.appendChild(
        this.architectureComponent.render(
          project.architectureGraph,
          project.architectureHighlights,
          resolvedAccent
        )
      );
    }

    // 5. Code Scratchpad
    if (project.codeSnippet) {
      this.codeScratchpadComponent = new ProjectCodeScratchpad();
      this.rootEl.appendChild(this.codeScratchpadComponent.render(project.codeSnippet));
    }

    // 6. Gallery
    const screenshots = project.galleryScreenshots || project.media?.images || [];
    if (screenshots.length > 0) {
      this.galleryComponent = new ProjectGallery();
      this.rootEl.appendChild(this.galleryComponent.render(screenshots, project.title));
    }

    // 7. Links Footer
    this.footerComponent = new ProjectFooter();
    const footerEl = this.footerComponent.render(project.links, resolvedAccent);
    footerEl.classList.add('rounded-[20px]', 'shadow-card', 'border-t-0');
    this.rootEl.appendChild(footerEl);

    // 8. Previous / Next Project Switcher
    if (this.projects.length > 1) {
      const foundIndex = this.projects.findIndex((p) => p.id === project.id);
      const currentIdx = foundIndex >= 0 ? foundIndex : 0;
      const prevProject = this.projects[(currentIdx - 1 + this.projects.length) % this.projects.length];
      const nextProject = this.projects[(currentIdx + 1) % this.projects.length];

      const switcher = document.createElement('nav');
      switcher.setAttribute('data-project-switcher', 'true');
      switcher.setAttribute('aria-label', 'Switch project');
      switcher.className = 'w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-border-subtle';

      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.setAttribute('data-project-switch-prev', prevProject.id);
      prevBtn.className =
        'group flex flex-col items-start gap-1 p-4 rounded-[12px] bg-surface-1 hover:bg-surface-2 shadow-card hover:shadow-card-hover active:scale-[0.96] transition-[background-color,box-shadow,transform] duration-150 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';
      prevBtn.innerHTML = `
        <span class="text-[11px] font-mono uppercase tracking-[0.08em] text-ink-muted group-hover:text-accent-text transition-colors">← Previous Project</span>
        <span class="text-sm sm:text-base font-medium text-ink-primary">${escapeHtml(prevProject.title)}</span>
      `;

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.setAttribute('data-project-switch-next', nextProject.id);
      nextBtn.className =
        'group flex flex-col items-end gap-1 p-4 rounded-[12px] bg-surface-1 hover:bg-surface-2 shadow-card hover:shadow-card-hover active:scale-[0.96] transition-[background-color,box-shadow,transform] duration-150 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';
      nextBtn.innerHTML = `
        <span class="text-[11px] font-mono uppercase tracking-[0.08em] text-ink-muted group-hover:text-accent-text transition-colors">Next Project →</span>
        <span class="text-sm sm:text-base font-medium text-ink-primary">${escapeHtml(nextProject.title)}</span>
      `;

      const prevHandler = () => this.open(prevProject);
      const nextHandler = () => this.open(nextProject);
      prevBtn.addEventListener('click', prevHandler);
      nextBtn.addEventListener('click', nextHandler);
      this.switcherCleanups.push(() => {
        prevBtn.removeEventListener('click', prevHandler);
        nextBtn.removeEventListener('click', nextHandler);
      });

      switcher.append(prevBtn, nextBtn);
      this.rootEl.appendChild(switcher);
    }
  }

  private focusHeading(): void {
    const titleEl = this.rootEl?.querySelector<HTMLElement>('[data-project-title]');
    if (titleEl && typeof titleEl.focus === 'function') {
      titleEl.focus({ preventScroll: true });
      return;
    }
    this.rootEl?.focus({ preventScroll: true });
  }

  private clearSubComponents(): void {
    for (const cleanup of this.switcherCleanups) {
      cleanup();
    }
    this.switcherCleanups = [];

    this.headerComponent?.destroy();
    this.headerComponent = null;
    this.metricsComponent?.destroy();
    this.metricsComponent = null;
    this.architectureComponent?.destroy();
    this.architectureComponent = null;
    this.codeScratchpadComponent?.destroy();
    this.codeScratchpadComponent = null;
    this.galleryComponent?.destroy();
    this.galleryComponent = null;
    this.footerComponent?.destroy();
    this.footerComponent = null;

    if (this.rootEl) {
      this.rootEl.innerHTML = '';
    }
  }

  private attachWindowKeyDown(): void {
    if (this.boundKeyDown) return;
    this.boundKeyDown = (e: KeyboardEvent) => {
      if (!this.isOpenState) return;
      if (e.key === 'Escape' || e.key === 'Esc') {
        if (document.querySelector('[data-gallery-lightbox]')) {
          return;
        }
        e.preventDefault();
        this.close();
      }
    };
    window.addEventListener('keydown', this.boundKeyDown);
  }

  private detachWindowKeyDown(): void {
    if (!this.boundKeyDown) return;
    window.removeEventListener('keydown', this.boundKeyDown);
    this.boundKeyDown = null;
  }

  private restoreScrollLock(): void {
    if (!this.isScrollLocked) return;
    if (typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = this.savedBodyOverflow;
    }
    this.savedBodyOverflow = '';
    this.isScrollLocked = false;
  }

  private killSlideTimeline(): void {
    if (this.slideTimeline) {
      this.slideTimeline.kill();
      this.slideTimeline = null;
    }
  }

  private isReducedMotion(): boolean {
    if (this.reducedMotionOverride !== undefined) return this.reducedMotionOverride;
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}
