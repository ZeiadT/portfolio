import {
  DEFAULT_ACCENT_HEX,
  DotGlobeEngine,
  EGYPT_FOCUS_PHI,
  createEgyptColorRule,
  type GlobeColorInput,
  type GlobeColorRule,
} from '@/engines/globe';

/** Options configuring ProfileGlobeComponent rendering and dot coloring. */
export interface ProfileGlobeOptions {
  readonly accentColor?: GlobeColorInput;
  readonly baseColor?: GlobeColorInput;
  readonly glowColor?: GlobeColorInput;
  readonly colorRules?: ReadonlyArray<GlobeColorRule>;
  readonly mapSamples?: number;
  readonly autoRotateSpeed?: number;
  readonly initialPhi?: number;
  readonly theta?: number;
  readonly scale?: number;
}

/**
 * Escapes unsafe HTML characters to prevent XSS injection.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * ProfileGlobeComponent
 * Renders an isolated interactive 3D dotted globe powered by `DotGlobeEngine`
 * inside an editorial Bento Card with Egypt's land colored in `#ff4421` by default.
 */
export class ProfileGlobeComponent {
  private location: string;
  private options: ProfileGlobeOptions;
  private rootEl: HTMLElement | null = null;
  private engine: DotGlobeEngine | null = null;

  constructor(location: string = 'Egypt', options: ProfileGlobeOptions = {}) {
    this.location = location || 'Egypt';
    this.options = options;
  }

  /**
   * Parses the location name from a location string (e.g. "Egypt" or "Cairo, Egypt" -> "Cairo").
   */
  private parseCity(locationStr?: string): string {
    if (!locationStr || !locationStr.trim()) {
      return 'Egypt';
    }
    const firstPart = locationStr.split(',')[0]?.trim();
    return firstPart || 'Egypt';
  }

  public getEngine(): DotGlobeEngine | null {
    return this.engine;
  }

  public setColorRules(rules: ReadonlyArray<GlobeColorRule>): void {
    this.engine?.setColorRules(rules);
  }

  public resize(): void {
    this.engine?.resize();
  }

  public mount(container: HTMLElement): void {
    if (this.rootEl) {
      this.destroy();
    }

    const city = this.parseCity(this.location);

    const root = document.createElement('div');
    root.setAttribute('data-bento-globe', 'true');
    root.className =
      'p-5 sm:p-6 rounded-2xl bg-white/[0.02] border border-white/10 backdrop-blur-sm shadow-[0_8px_32px_rgba(0,0,0,0.37)] flex flex-col justify-between h-full select-text group/globe overflow-hidden relative transition-colors duration-200 hover:border-white/20';

    root.innerHTML = `
      <!-- Header Copy -->
      <div class="relative z-10 select-text">
        <span data-globe-subtitle class="text-[11px] uppercase tracking-[0.2em] font-semibold text-neutral-400 mb-1.5 block">FLEXIBLE WITH TIMEZONES</span>
        <h3 data-globe-title class="text-base sm:text-lg font-bold text-neutral-100 leading-snug">
          Based in <span class="text-[#ff4421] font-bold">${escapeHtml(city)}</span>, <span class="text-neutral-400 font-normal">available globally</span>
        </h3>
      </div>

      <!-- Canvas Container with Radial Glow Backdrop -->
      <div data-globe-stage class="relative w-full aspect-square max-w-[320px] sm:max-w-[400px] mx-auto flex items-center justify-center -mb-16 sm:-mb-24 select-none">
        <div data-globe-glow class="absolute inset-0 pointer-events-none flex items-center justify-center" aria-hidden="true">
          <div class="w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-[#ff4421]/15 blur-3xl"></div>
        </div>
        <canvas
          data-globe-canvas
          class="w-full h-full cursor-grab active:cursor-grabbing touch-none relative z-10"
          style="width: 100%; height: 100%;"
        ></canvas>
      </div>
    `;

    container.appendChild(root);
    this.rootEl = root;

    const stage = root.querySelector<HTMLElement>('[data-globe-stage]');
    if (!stage) {
      return;
    }

    const accent = this.options.accentColor ?? DEFAULT_ACCENT_HEX;
    const colorRules = this.options.colorRules ?? [createEgyptColorRule(accent)];

    this.engine = new DotGlobeEngine({
      baseColor: this.options.baseColor ?? [0.3, 0.3, 0.3],
      glowColor: this.options.glowColor ?? [0.15, 0.15, 0.15],
      colorRules,
      mapSamples: this.options.mapSamples ?? 16000,
      scale: this.options.scale ?? 1.2,
      initialPhi: this.options.initialPhi ?? EGYPT_FOCUS_PHI,
      theta: this.options.theta ?? 0.3,
      autoRotateSpeed: this.options.autoRotateSpeed ?? 0.001,
    });
    this.engine.mount(stage);
  }

  public destroy(): void {
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }

    if (this.rootEl) {
      if (this.rootEl.parentElement) {
        this.rootEl.parentElement.removeChild(this.rootEl);
      }
      this.rootEl = null;
    }
  }
}

export { ProfileGlobeComponent as ProfileGlobe };
