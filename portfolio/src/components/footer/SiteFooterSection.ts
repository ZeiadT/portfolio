import type { Engine, MainSectionId, ProfileLink, ThemeMode } from '@/domain/types';
import { HorizonTideShaderEngine } from '@/engines/shader';

export interface SiteFooterSectionOptions {
  links: readonly ProfileLink[];
  initialTheme?: ThemeMode;
  onNavigateSection?: (id: MainSectionId) => void;
  onBackToTop?: () => void;
  reducedMotion?: boolean;
}

const SECTION_LINKS: ReadonlyArray<{ id: MainSectionId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
];

/**
 * Zone 6: Editorial Site Footer over the bottom-docked Horizon Tide WebGL shader.
 * The shader host is locked flush to `bottom: 0; left: 0; right: 0` with `pb-0` on the footer
 * so there is never an unlit band or gap underneath.
 */
export class SiteFooterSection implements Engine {
  public readonly id = 'footer-section';

  private readonly links: readonly ProfileLink[];
  private readonly onNavigateSection?: (id: MainSectionId) => void;
  private readonly onBackToTop?: () => void;
  private readonly reducedMotion?: boolean;
  private theme: ThemeMode;

  private rootEl: HTMLElement | null = null;
  private shaderEngine: HorizonTideShaderEngine | null = null;
  private sectionButtons: HTMLButtonElement[] = [];
  private backToTopBtn: HTMLButtonElement | null = null;

  constructor(options: SiteFooterSectionOptions) {
    this.links = options.links;
    this.theme = options.initialTheme ?? 'light';
    this.onNavigateSection = options.onNavigateSection;
    this.onBackToTop = options.onBackToTop;
    this.reducedMotion = options.reducedMotion;
  }

  public mount(container: HTMLElement): void {
    this.destroy();

    const footerRoot = document.createElement('footer');
    footerRoot.id = this.id;
    footerRoot.setAttribute('data-site-footer', 'true');
    footerRoot.className = 'relative w-full overflow-x-clip overflow-y-visible pt-20 sm:pt-28 pb-0';

    // Bottom-docked WebGL Horizon Tide shader host — flush to bottom: 0, fades seamlessly upward
    const shaderLayer = document.createElement('div');
    shaderLayer.setAttribute('data-horizon-tide-layer', 'true');
    shaderLayer.setAttribute('aria-hidden', 'true');
    shaderLayer.className =
      'pointer-events-none absolute left-0 right-0 bottom-0 h-[clamp(420px,52vh,540px)] z-0';

    // Foreground container resting cleanly above the shader
    const inner = document.createElement('div');
    inner.className = 'relative z-10 max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-10';

    const row = document.createElement('div');
    row.className =
      'w-full border-t border-border-subtle pt-8 flex flex-col lg:flex-row items-center justify-between gap-6 text-xs text-ink-secondary';

    // Left: Theme-reactive Z logo mark + Zeiad Mohammed
    const leftGroup = document.createElement('div');
    leftGroup.className = 'flex items-center gap-2.5 text-ink-primary';

    const logoWrap = document.createElement('span');
    logoWrap.setAttribute('data-footer-logo', 'true');
    logoWrap.className = 'inline-flex items-center shrink-0 text-ink-primary';
    logoWrap.innerHTML =
      '<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M8 9h8l-8 6h8" /></svg>';

    const nameLabel = document.createElement('span');
    nameLabel.className = 'text-sm font-medium tracking-[-0.01em] text-ink-primary';
    nameLabel.textContent = 'Zeiad Mohammed';

    leftGroup.append(logoWrap, nameLabel);

    // Center: Quick section navigation (only currently mounted sections)
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Footer section navigation');
    nav.className = 'flex flex-wrap items-center justify-center gap-1 sm:gap-2';

    this.sectionButtons = SECTION_LINKS.map((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-footer-section', item.id);
      btn.className =
        'min-h-[40px] rounded-[8px] px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-surface-2/70 active:scale-[0.96] transition-[color,background-color,transform] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';
      btn.textContent = item.label;
      btn.addEventListener('click', this.onSectionClick);
      nav.appendChild(btn);
      return btn;
    });

    // Right: Social icon keycaps + Back to Top
    const rightGroup = document.createElement('div');
    rightGroup.className = 'flex items-center gap-2 sm:gap-3';

    const socialGroup = document.createElement('div');
    socialGroup.className = 'flex items-center gap-1.5';

    for (const link of this.links) {
      const anchor = document.createElement('a');
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.setAttribute('data-footer-social', link.icon);
      anchor.setAttribute('aria-label', link.ariaLabel || link.label);
      anchor.setAttribute('title', link.label);
      anchor.className =
        'min-w-[40px] min-h-[40px] rounded-[8px] bg-surface-2/85 text-ink-secondary hover:text-ink-primary hover:bg-surface-3 shadow-control active:scale-[0.96] inline-flex items-center justify-center transition-[color,background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';
      anchor.innerHTML = this.getSocialIconSvg(link.icon);
      socialGroup.appendChild(anchor);
    }

    const backToTop = document.createElement('button');
    backToTop.type = 'button';
    backToTop.setAttribute('data-footer-back-to-top', 'true');
    backToTop.className =
      'min-h-[40px] rounded-[8px] bg-surface-2/85 hover:bg-surface-3 shadow-control px-3.5 py-1.5 text-xs font-medium text-ink-primary active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]';
    backToTop.textContent = 'Back to Top ↑';
    backToTop.addEventListener('click', this.onBackToTopClick);
    this.backToTopBtn = backToTop;

    rightGroup.append(socialGroup, backToTop);
    row.append(leftGroup, nav, rightGroup);
    inner.appendChild(row);
    footerRoot.append(shaderLayer, inner);
    container.appendChild(footerRoot);
    this.rootEl = footerRoot;

    this.shaderEngine = new HorizonTideShaderEngine({
      initialTheme: this.theme,
      reducedMotion: this.reducedMotion,
    });
    this.shaderEngine.mount(shaderLayer);
  }

  public setTheme(mode: ThemeMode): void {
    this.theme = mode;
    this.shaderEngine?.setTheme(mode);
  }

  public triggerShaderPulse(intensity = 1.0): void {
    this.shaderEngine?.triggerPulse(intensity);
  }

  public resize(): void {
    this.shaderEngine?.resize();
  }

  public destroy(): void {
    for (const btn of this.sectionButtons) {
      btn.removeEventListener('click', this.onSectionClick);
    }
    this.sectionButtons = [];

    if (this.backToTopBtn) {
      this.backToTopBtn.removeEventListener('click', this.onBackToTopClick);
      this.backToTopBtn = null;
    }

    if (this.shaderEngine) {
      this.shaderEngine.destroy();
      this.shaderEngine = null;
    }

    if (this.rootEl?.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
    this.rootEl = null;
  }

  private onSectionClick = (event: Event): void => {
    const btn = event.currentTarget as HTMLButtonElement | null;
    const sectionId = btn?.getAttribute('data-footer-section') as MainSectionId | null;
    if (sectionId) {
      this.onNavigateSection?.(sectionId);
    }
  };

  private onBackToTopClick = (): void => {
    this.onBackToTop?.();
  };

  private getSocialIconSvg(icon: string): string {
    if (icon === 'github') {
      return '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" /></svg>';
    }
    if (icon === 'codewars') {
      return '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L2 7.5v9L12 22l10-5.5v-9L12 2zm0 2.311l7.85 4.318-2.584 1.421-5.266-2.896v2.311l3.056 1.68-2.27 1.248L12 11.968l-5.65 3.107v-6.215L12 4.311z" /></svg>';
    }
    if (icon === 'linkedin') {
      return '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z" /></svg>';
    }
    return '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>';
  }
}
