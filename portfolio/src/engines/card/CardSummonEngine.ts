import type { Engine, ThemeMode } from '@/domain/types';
import { getStudioPalette } from '@/data/studioPalettes';
import { gsap } from 'gsap';
import type { CardFaceRenderer } from './renderers/CardFaceRenderer';
import { MythicCardFaceRenderer } from './renderers/MythicCardFaceRenderer';
import { EditorialCardFaceRenderer } from './renderers/EditorialCardFaceRenderer';
import { ThreeCardModel } from './three/ThreeCardModel';
import { CardTextureGenerator } from './three/CardTextureGenerator';

export type { CardFaceRenderer };
export { MythicCardFaceRenderer, EditorialCardFaceRenderer };

export interface CardSummonTheme {
  mode?: ThemeMode;      // default: 'light' (Atelier Mineral Light-primary)
  primaryColor?: string; // default: '#1753CB' (light) / '#77ABF7' (dark)
  coreColor?: string;    // default: '#ffffff' (light) / '#F1EFEB' (dark)
  accentColor?: string;  // default: '#94680F' (light) / '#DEAF56' (dark)
}

export interface CardSummonStats {
  perf?: number;
  arch?: number;
  code?: number;
  [key: string]: number | undefined;
}

export interface CardSummonData {
  name: string;
  rarity: string;
  stars: number;
  role: string;
  imageSrc: string;
  imageAlt: string;
  skillName: string;
  skillDescription: string;
  atk?: number;
  def?: number;
  stats?: CardSummonStats;
}

export interface CardSummonOptions {
  theme?: CardSummonTheme;
  cardData?: CardSummonData;
  faceRenderer?: CardFaceRenderer;
  autoFlipToFront?: boolean;
  onClose?: () => void;
}

/**
 * CardSummonEngine
 *
 * Cinematic card summoning modal dialog orchestrator.
 * Phase 1 implements:
 * - Fullscreen fixed dialog modal with accessibility attributes
 * - Dimmed backdrop with blur
 * - Fast-emerging bottom curved hill energy glow powered by GSAP
 * - Swappable vermilion/core theme colors
 * - Accessible ESC key, backdrop, and close button dismissal
 * - Clean teardown conforming to Engine lifecycle
 */
export class CardSummonEngine implements Engine {
  public readonly id = 'card-summon';

  private container: HTMLElement | null = null;
  private modalEl: HTMLElement | null = null;
  private backdropEl: HTMLElement | null = null;
  private bottomGlowEl: HTMLElement | null = null;
  private cardStageEl: HTMLElement | null = null;
  private flashVeilEl: HTMLElement | null = null;
  private cardAuraEl: HTMLElement | null = null;
  private cardEl: HTMLElement | null = null;
  private cardBackEl: HTMLElement | null = null;
  private cardFaceEl: HTMLElement | null = null;
  private frontMaskEl: HTMLElement | null = null;
  private sheenEl: HTMLElement | null = null;
  private sheenTween: gsap.core.Tween | null = null;
  private idleFloatTween: gsap.core.Tween | null = null;
  private faceRenderer: CardFaceRenderer;
  private threeCardModel: ThreeCardModel | null = null;
  private closeBtnEl: HTMLButtonElement | null = null;
  private openTimeline: gsap.core.Timeline | null = null;
  private closeTimeline: gsap.core.Timeline | null = null;
  private isDialogOpen: boolean = false;
  private isDismissing: boolean = false;
  private isSettled: boolean = false;
  private isFlipped: boolean = false;
  private isMaskConcealedState: boolean = true;
  private dismissHintEl: HTMLElement | null = null;
  private flipTween: gsap.core.Tween | null = null;
  private maskTween: gsap.core.Tween | null = null;
  private options: CardSummonOptions;
  private currentMode: ThemeMode;
  private resolvedCardData: CardSummonData | null = null;
  private sigilId: string = '';

  private boundOnKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private previousActiveElement: HTMLElement | null = null;
  private boundOnBackdropClick: ((e: MouseEvent) => void) | null = null;
  private boundOnCloseClick: ((e: MouseEvent) => void) | null = null;
  private boundOnPointerMove: ((e: PointerEvent) => void) | null = null;
  private boundOnPointerLeave: (() => void) | null = null;
  private boundOnModalClick: ((e: MouseEvent) => void) | null = null;
  private boundOnCardClick: ((e: MouseEvent) => void) | null = null;

  constructor(options: CardSummonOptions = {}) {
    this.options = options;
    this.currentMode = options.theme?.mode ?? 'light';
    this.faceRenderer = this.options.faceRenderer ?? new MythicCardFaceRenderer();
  }

  private resolveTheme(): Required<CardSummonTheme> {
    const mode = this.currentMode;
    const isDark = mode === 'dark';
    const studio = getStudioPalette(mode);
    const hasCustomOverride =
      this.options.theme && this.options.theme.mode === undefined;
    return {
      mode,
      primaryColor: hasCustomOverride
        ? (this.options.theme?.primaryColor ?? (isDark ? studio.accentText : studio.accentSolid))
        : (isDark ? studio.accentText : studio.accentSolid),
      coreColor: hasCustomOverride
        ? (this.options.theme?.coreColor ?? (isDark ? studio.inkPrimary : '#ffffff'))
        : (isDark ? studio.inkPrimary : '#ffffff'),
      accentColor: hasCustomOverride
        ? (this.options.theme?.accentColor ?? studio.foilBrass)
        : studio.foilBrass,
    };
  }

  private buildCardBackSvg(theme: Required<CardSummonTheme>, sigilId: string): string {
    const isDark = theme.mode === 'dark';
    const studio = getStudioPalette(theme.mode);
    const backCenter = isDark ? '#202735' : '#FFFFFF';
    const backMid = isDark ? '#11161F' : '#F3F1EC';
    const backEdge = isDark ? '#07090D' : '#E2DDD4';
    const brassStops = isDark
      ? ['#7A5A1A', '#DEAF56', '#FFF2C2', '#CDA036', '#5E4108']
      : ['#6E4D0B', '#B88724', '#F5E09B', '#94680F', '#4E3606'];
    const patternDeep = isDark ? 'rgba(0, 0, 0, 0.50)' : 'rgba(15, 19, 25, 0.14)';
    const patternMid = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 19, 25, 0.085)';
    const patternHighlight = isDark ? 'rgba(220, 228, 242, 0.08)' : 'rgba(255, 255, 255, 0.92)';
    const patternGroove = isDark ? 'rgba(0, 0, 0, 0.82)' : 'rgba(15, 19, 25, 0.11)';
    const crestSideDark = isDark ? '#2E2005' : '#3C2804';
    const crestSideMid = isDark ? '#5C4110' : '#6A490B';
    const embossOpacity = isDark ? '0.78' : '0.32';

    const extrusionLayers = Array.from({ length: 7 }, (_, i) => {
      const step = 7 - i;
      const dx = (step * 0.095).toFixed(3);
      const dy = (step * 0.145).toFixed(3);
      const strokeColor = step > 3 ? crestSideDark : crestSideMid;
      return `            <g transform="translate(${dx}, ${dy})" stroke="${strokeColor}" stroke-width="1.95">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <path d="${CardTextureGenerator.BRAND_CREST_Z_PATH}" />
            </g>`;
    }).join('\n');

    return `
      <svg viewBox="0 0 350 490" class="w-full h-full" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${sigilId}-bg" cx="50%" cy="50%" r="72%">
            <stop offset="0%" stop-color="${backCenter}" />
            <stop offset="58%" stop-color="${backMid}" />
            <stop offset="100%" stop-color="${backEdge}" />
          </radialGradient>
          <linearGradient id="${sigilId}-energy" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${theme.primaryColor}" stop-opacity="0.9" />
            <stop offset="50%" stop-color="${theme.coreColor}" stop-opacity="1" />
            <stop offset="100%" stop-color="${theme.accentColor}" stop-opacity="0.8" />
          </linearGradient>
          <linearGradient id="${sigilId}-etched" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${patternMid}" />
            <stop offset="100%" stop-color="${patternDeep}" />
          </linearGradient>
          <linearGradient id="${sigilId}-gold-foil" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="${brassStops[0]}" />
            <stop offset="25%" stop-color="${brassStops[1]}" />
            <stop offset="50%" stop-color="${brassStops[2]}" />
            <stop offset="75%" stop-color="${brassStops[3]}" />
            <stop offset="100%" stop-color="${brassStops[4]}" />
          </linearGradient>
          <filter id="${sigilId}-paper-emboss" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="1.2" dy="2.2" stdDeviation="1.4" flood-color="#050609" flood-opacity="${embossOpacity}" />
          </filter>
          <linearGradient id="${sigilId}-border" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${brassStops[0]}" />
            <stop offset="25%" stop-color="${brassStops[1]}" />
            <stop offset="50%" stop-color="${brassStops[2]}" />
            <stop offset="75%" stop-color="${brassStops[3]}" />
            <stop offset="100%" stop-color="${brassStops[4]}" />
          </linearGradient>
          <clipPath id="${sigilId}-brass-clip">
            <rect x="8" y="8" width="334" height="474" rx="16" />
          </clipPath>
          <radialGradient id="${sigilId}-radial-mask-grad" cx="175" cy="245" r="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#000000" />
            <stop offset="15%" stop-color="#141414" />
            <stop offset="35%" stop-color="#454545" />
            <stop offset="60%" stop-color="#8a8a8a" />
            <stop offset="85%" stop-color="#d0d0d0" />
            <stop offset="100%" stop-color="#ffffff" />
          </radialGradient>
          <mask id="${sigilId}-pattern-radial-mask">
            <rect width="350" height="490" fill="url(#${sigilId}-radial-mask-grad)" />
          </mask>
        </defs>

        <!-- Atelier Mineral Card Surface (350x490, R=24) with intact 3-stop radial gradient -->
        <rect width="350" height="490" rx="24" fill="url(#${sigilId}-bg)" />

        <!-- Tonal Etched/Debossed Pattern Clipped Strictly Inside First (Studio Brass) Border -->
        <g clip-path="url(#${sigilId}-brass-clip)">
          <g data-summon-card-etched-pattern mask="url(#${sigilId}-pattern-radial-mask)">
            <path d="${CardTextureGenerator.CARD_BACK_PATTERN_PATH}" transform="translate(-0.27, -17.77) scale(0.47554)" fill="${patternHighlight}" fill-rule="evenodd" />
            <path d="${CardTextureGenerator.CARD_BACK_PATTERN_PATH}" transform="translate(0.47, -17.03) scale(0.47554)" fill="${patternGroove}" fill-rule="evenodd" />
            <path d="${CardTextureGenerator.CARD_BACK_PATTERN_PATH}" transform="translate(0, -17.5) scale(0.47554)" fill="url(#${sigilId}-etched)" fill-rule="evenodd" />
          </g>
        </g>

        <!-- Studio Brass Frame & Delicate Inner Hairline (Concentric: 24 - 8 = 16, 24 - 14 = 10) -->
        <g data-summon-card-back-frame>
          <rect x="8" y="8" width="334" height="474" rx="16" fill="none" stroke="url(#${sigilId}-border)" stroke-width="1.5" />
          <rect x="14" y="14" width="322" height="462" rx="10" fill="none" stroke="${studio.cardPlate.outerBorder}" stroke-width="0.5" />
        </g>

        <!-- 3D Extruded Z-in-a-Box Brand Crest matching portfolio/public/logo.svg -->
        <g data-summon-card-crest transform="translate(175, 245) scale(4.333) translate(-12, -12)" fill="none" stroke="url(#${sigilId}-gold-foil)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <g data-summon-card-crest-extrusion filter="url(#${sigilId}-paper-emboss)">
${extrusionLayers}
          </g>
          <g>
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <path d="${CardTextureGenerator.BRAND_CREST_Z_PATH}" />
          </g>
          <g data-summon-card-crest-bevel transform="translate(-0.18, -0.22)" stroke="rgba(255, 252, 232, 0.78)" stroke-width="0.48">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <path d="${CardTextureGenerator.BRAND_CREST_Z_PATH}" />
          </g>
        </g>
      </svg>
    `;
  }

  /**
   * Synchronizes the summon modal and 3D card textures with the active Atelier Mineral theme mode.
   */
  public setTheme(mode: ThemeMode): void {
    this.currentMode = mode;
    if (this.options.theme) {
      this.options.theme = { ...this.options.theme, mode };
    }
    if (!this.isDialogOpen) return;

    const theme = this.resolveTheme();
    if (this.cardBackEl && this.sigilId) {
      this.cardBackEl.innerHTML = this.buildCardBackSvg(theme, this.sigilId);
    }
    if (this.cardFaceEl && this.resolvedCardData) {
      this.faceRenderer.render(this.cardFaceEl, this.resolvedCardData, theme);
      if (this.frontMaskEl) {
        this.cardFaceEl.appendChild(this.frontMaskEl);
      }
    }
    if (this.cardAuraEl) {
      this.cardAuraEl.style.background = `radial-gradient(circle at center, ${theme.coreColor} 0%, ${theme.primaryColor} 60%, transparent 100%)`;
      this.cardAuraEl.style.boxShadow = `0 0 50px 10px ${theme.primaryColor}80, 0 0 100px 30px ${theme.primaryColor}40`;
    }
    this.threeCardModel?.setTheme(theme);
  }

  /**
   * Mounts the engine to a specific parent DOM element.
   * If omitted, modal attaches to document.body on open().
   */
  public mount(container: HTMLElement): void {
    this.container = container;
  }

  /**
   * Returns whether the summon modal is currently open.
   */
  public isOpen(): boolean {
    return this.isDialogOpen;
  }

  /**
   * Returns whether the modal is currently executing its exit dismiss animation.
   */
  public isDismissingState(): boolean {
    return this.isDismissing;
  }

  /**
   * Returns the active dismiss exit animation timeline, if any.
   */
  public getCloseTimeline(): gsap.core.Timeline | null {
    return this.closeTimeline;
  }

  /**
   * Returns whether the card is currently flipped to the front face (180deg).
   */
  public isCardFlipped(): boolean {
    return this.isFlipped;
  }

  /**
   * Returns whether the frosted obsidian concealment mask is currently active.
   */
  public isMaskConcealed(): boolean {
    return this.isMaskConcealedState;
  }

  /**
   * Returns the underlying ThreeCardModel WebGL 3D card instance, if currently mounted.
   */
  public getThreeCardModel(): ThreeCardModel | null {
    return this.threeCardModel;
  }

  /**
   * Returns the active continuous idle float breathing tween, if any.
   */
  public getIdleFloatTween(): gsap.core.Tween | null {
    return this.idleFloatTween;
  }

  /**
   * Smoothly flips the card between front face (180deg) and back sigil (0deg).
   */
  public flipCard(): void {
    if (!this.cardEl && !this.threeCardModel) return;
    this.isSettled = true;
    this.isFlipped = !this.isFlipped;
    const targetRotYDeg = this.isFlipped ? 180 : 0;

    if (this.flipTween) {
      this.flipTween.kill();
    }
    if (this.cardEl) {
      this.flipTween = gsap.to(this.cardEl, {
        rotationY: targetRotYDeg,
        rotationX: 0,
        duration: 0.7,
        ease: 'power2.inOut',
        overwrite: 'auto',
        onUpdate: () => {
          this.syncThreeCardModel();
        },
      });
    }
  }

  /**
   * Toggles the Frosted Obsidian Glass Concealment Veil on/off.
   */
  public toggleConcealment(): void {
    if (!this.frontMaskEl && !this.threeCardModel) return;
    this.isMaskConcealedState = !this.isMaskConcealedState;
    const targetOpacity = this.isMaskConcealedState ? 1 : 0;
    const targetFoilWipe = this.isMaskConcealedState ? 0 : 1;

    if (this.maskTween) {
      this.maskTween.kill();
    }

    const currentVeil = this.threeCardModel
      ? this.threeCardModel.getVeilOpacity()
      : (Number(gsap.getProperty(this.frontMaskEl, 'opacity')) || 0);
    const currentWipe = this.threeCardModel
      ? this.threeCardModel.getFoilWipeProgress()
      : (1 - targetOpacity);

    const animState = {
      opacity: currentVeil,
      foilWipe: currentWipe,
    };

    this.maskTween = gsap.to(animState, {
      opacity: targetOpacity,
      foilWipe: targetFoilWipe,
      duration: 0.45,
      ease: 'power2.out',
      overwrite: 'auto',
      onUpdate: () => {
        if (this.frontMaskEl) {
          gsap.set(this.frontMaskEl, { opacity: animState.opacity });
        }
        if (this.threeCardModel) {
          this.threeCardModel.setVeilOpacity(animState.opacity);
          this.threeCardModel.setFoilWipeProgress(animState.foilWipe);
        }
      },
      onComplete: () => {
        if (this.threeCardModel) {
          this.threeCardModel.setVeilOpacity(targetOpacity);
          this.threeCardModel.setFoilWipeProgress(targetFoilWipe);
        }
        if (this.frontMaskEl) {
          gsap.set(this.frontMaskEl, { opacity: targetOpacity });
        }
      },
    });
  }

  /**
   * Returns the active GSAP opening timeline, if any.
   */
  public getTimeline(): gsap.core.Timeline | null {
    return this.openTimeline;
  }

  /**
   * Opens the summon modal and plays the entrance animation.
   */
  public open(): void {
    if (this.isDismissing) {
      this.close(true);
    }
    if (this.isDialogOpen) {
      return;
    }

    const targetContainer = this.container ?? (typeof document !== 'undefined' ? document.body : null);
    if (!targetContainer) {
      return;
    }

    this.isDialogOpen = true;
    this.isFlipped = true;
    if (typeof document !== 'undefined') {
      this.previousActiveElement = document.activeElement as HTMLElement | null;
      if (document.body) {
        document.body.style.overflow = 'hidden';
      }
    }

    // Resolve Atelier Mineral theme tokens
    const resolvedTheme = this.resolveTheme();
    const primaryColor = resolvedTheme.primaryColor;
    const coreColor = resolvedTheme.coreColor;
    const gradientId = `summon-glow-${Math.random().toString(36).slice(2, 9)}`;

    // Create modal dialog container
    const modal = document.createElement('div');
    modal.setAttribute('data-card-summon-modal', '');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Card Summon');
    modal.className = 'fixed inset-0 z-[100] flex items-center justify-center overflow-hidden';

    // Backdrop element
    const backdrop = document.createElement('div');
    backdrop.setAttribute('data-summon-backdrop', '');
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.className = 'absolute inset-0 bg-[var(--scrim-modal)] backdrop-blur-md';
    modal.appendChild(backdrop);

    // Fullscreen optical flash veil element (ethereal warm amber-gold radial bloom)
    const flashVeil = document.createElement('div');
    flashVeil.setAttribute('data-summon-flash-veil', '');
    flashVeil.setAttribute('aria-hidden', 'true');
    flashVeil.className = 'pointer-events-none fixed inset-0 z-30 opacity-0 select-none';
    flashVeil.style.background = 'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.98) 0%, rgba(255, 238, 195, 0.85) 30%, rgba(251, 191, 36, 0.4) 65%, transparent 100%)';
    modal.appendChild(flashVeil);

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.setAttribute('type', 'button');
    closeBtn.setAttribute('data-summon-close', '');
    closeBtn.setAttribute('aria-label', 'Close summon dialog');
    closeBtn.className = 'absolute top-6 right-6 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white';
    closeBtn.innerHTML = `
      <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    `;
    modal.appendChild(closeBtn);

    // Bottom curved hill glow element
    const bottomGlow = document.createElement('div');
    bottomGlow.setAttribute('data-summon-bottom-glow', '');
    bottomGlow.setAttribute('aria-hidden', 'true');
    bottomGlow.className = 'pointer-events-none absolute bottom-0 left-1/2 flex flex-col items-center justify-end w-[640px] max-w-[100vw] h-[220px] overflow-hidden select-none';
    bottomGlow.innerHTML = `
      <svg viewBox="0 0 600 200" class="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="${gradientId}-core" cx="50%" cy="100%" r="50%">
            <stop offset="0%" stop-color="${coreColor}" stop-opacity="0.95" />
            <stop offset="35%" stop-color="${primaryColor}" stop-opacity="0.75" />
            <stop offset="100%" stop-color="${primaryColor}" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="${gradientId}-ambient" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="${primaryColor}" stop-opacity="0.5" />
            <stop offset="60%" stop-color="${primaryColor}" stop-opacity="0.15" />
            <stop offset="100%" stop-color="${coreColor}" stop-opacity="0" />
          </linearGradient>
          <filter id="${gradientId}-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="10" result="blur" />
          </filter>
        </defs>
        <path d="M 0 200 Q 300 -20 600 200 Z" fill="url(#${gradientId}-ambient)" filter="url(#${gradientId}-blur)" />
        <path d="M 60 200 Q 300 20 540 200 Z" fill="url(#${gradientId}-core)" />
      </svg>
    `;
    modal.appendChild(bottomGlow);

    // Card stage (3D perspective container)
    const cardStage = document.createElement('div');
    cardStage.setAttribute('data-summon-card-stage', '');
    cardStage.className = 'absolute inset-0 flex items-center justify-center pointer-events-none [perspective:1200px]';
    cardStage.style.perspective = '1200px';

    // Card aura glow element
    const cardAura = document.createElement('div');
    cardAura.setAttribute('data-summon-card-aura', '');
    cardAura.setAttribute('aria-hidden', 'true');
    cardAura.className = 'pointer-events-none absolute w-[290px] sm:w-[335px] md:w-[370px] lg:w-[396px] max-w-[90vw] max-h-[84vh] aspect-[5/7] rounded-3xl blur-xl';
    cardAura.style.opacity = '0';
    cardAura.style.background = `radial-gradient(circle at center, ${coreColor} 0%, ${primaryColor} 60%, transparent 100%)`;
    cardAura.style.boxShadow = `0 0 50px 10px ${primaryColor}80, 0 0 100px 30px ${primaryColor}40`;

    // Card element (preserve-3d container)
    const card = document.createElement('div');
    card.setAttribute('data-summon-card', '');
    card.className = 'pointer-events-auto relative w-[290px] sm:w-[335px] md:w-[370px] lg:w-[396px] max-w-[90vw] max-h-[84vh] aspect-[5/7] rounded-3xl shadow-2xl [transform-style:preserve-3d]';
    card.style.transformStyle = 'preserve-3d';

    const sigilId = `sigil-${Math.random().toString(36).slice(2, 9)}`;
    this.sigilId = sigilId;

    // Double-sided 3D card faces
    const cardBack = document.createElement('div');
    cardBack.setAttribute('data-summon-card-back', '');
    cardBack.className = 'absolute inset-0 rounded-3xl overflow-hidden pointer-events-none select-none [backface-visibility:hidden]';
    cardBack.style.backfaceVisibility = 'hidden';
    cardBack.innerHTML = this.buildCardBackSvg(resolvedTheme, sigilId);

    // Card Face placeholder (rotated 180deg on Y axis)
    const cardFace = document.createElement('div');
    cardFace.setAttribute('data-summon-card-face', '');
    cardFace.className = 'absolute inset-0 rounded-3xl overflow-hidden pointer-events-none select-none bg-neutral-900 border border-white/20 [backface-visibility:hidden] [transform:rotateY(180deg)]';
    cardFace.style.backfaceVisibility = 'hidden';
    cardFace.style.transform = 'rotateY(180deg)';

    const defaultCardData: CardSummonData = {
      name: 'Zeiad Mohammed',
      rarity: 'MYTHIC RARE',
      stars: 5,
      role: 'Mobile & Frontend Architect',
      imageSrc: '/profile.jpg',
      imageAlt: 'Zeiad Mohammed Portrait',
      skillName: 'Engineered Precision',
      skillDescription: 'Orchestrates zero-overhead 60fps reactive motion',
      stats: {
        perf: 99,
        arch: 98,
        code: 95,
      },
    };

    const cardData: CardSummonData = {
      ...defaultCardData,
      ...this.options.cardData,
      stats: {
        ...defaultCardData.stats,
        ...this.options.cardData?.stats,
      },
    };

    const theme: CardSummonTheme = resolvedTheme;
    this.resolvedCardData = cardData;

    this.faceRenderer.render(cardFace, cardData, theme);

    // Frosted Concealment Veil
    const frontMask = document.createElement('div');
    frontMask.setAttribute('data-summon-card-front-mask', '');
    frontMask.className = 'absolute inset-0 z-20 rounded-3xl overflow-hidden pointer-events-none select-none backdrop-blur-xl bg-surface-1/90';

    const sheen = document.createElement('div');
    sheen.setAttribute('data-summon-card-front-sheen', '');
    sheen.className = 'absolute -inset-[100%] pointer-events-none opacity-40';
    sheen.style.background = `linear-gradient(135deg, transparent 30%, rgba(255,255,255,0.05) 45%, ${primaryColor}40 50%, rgba(255,255,255,0.4) 52%, rgba(255,255,255,0.05) 55%, transparent 70%)`;

    frontMask.appendChild(sheen);
    cardFace.appendChild(frontMask);

    this.frontMaskEl = frontMask;
    this.sheenEl = sheen;

    const isReducedMotion = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);
    if (!isReducedMotion) {
      this.sheenTween = gsap.fromTo(
        sheen,
        { xPercent: -50, yPercent: -50 },
        {
          xPercent: 50,
          yPercent: 50,
          duration: 3,
          ease: 'sine.inOut',
          repeat: -1,
        }
      );
    }

    card.appendChild(cardBack);
    card.appendChild(cardFace);

    cardStage.appendChild(cardAura);
    cardStage.appendChild(card);
    modal.appendChild(cardStage);

    targetContainer.appendChild(modal);

    // Initialize & mount ThreeCardModel inside card stage
    this.threeCardModel = new ThreeCardModel({ cardData, theme });
    this.threeCardModel.mount(cardStage);

    // Hide DOM card faces to eliminate compositor blur bleed in favor of WebGL 3D card
    cardBack.style.opacity = '0';
    cardFace.style.opacity = '0';

    this.modalEl = modal;
    this.backdropEl = backdrop;
    this.flashVeilEl = flashVeil;
    this.bottomGlowEl = bottomGlow;
    this.cardStageEl = cardStage;
    this.cardAuraEl = cardAura;
    this.cardEl = card;
    this.cardBackEl = cardBack;
    this.cardFaceEl = cardFace;
    this.closeBtnEl = closeBtn;
    this.isSettled = false;

    // Attach listeners
    this.boundOnBackdropClick = () => {
      this.close();
    };
    backdrop.addEventListener('click', this.boundOnBackdropClick);

    this.boundOnCloseClick = () => {
      this.close();
    };
    closeBtn.addEventListener('click', this.boundOnCloseClick);

    this.boundOnModalClick = (e: MouseEvent) => {
      if (!this.isSettled) return;
      if (
        (e.target as HTMLElement).closest('[data-summon-close]') ||
        (e.target as HTMLElement).closest('[data-summon-backdrop]') ||
        (e.target as HTMLElement).closest('[data-summon-card]')
      ) {
        return;
      }
      this.close();
    };
    modal.addEventListener('click', this.boundOnModalClick);

    this.boundOnKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      }
    };
    window.addEventListener('keydown', this.boundOnKeyDown);

    // Attach 3D parallax tilt listeners to card
    this.boundOnPointerMove = (e: PointerEvent) => {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
        return;
      }
      if (!this.isSettled) {
        if (this.openTimeline && this.openTimeline.progress() >= 1) {
          this.isSettled = true;
        } else {
          return;
        }
      }
      if (!this.cardEl) return;
      const rect = this.cardEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const maxTilt = 10;
      const baseRotY = this.isFlipped ? 180 : 0;
      const targetRotY = baseRotY + (this.isFlipped ? -x : x) * (maxTilt * 2);
      const targetRotX = (this.isFlipped ? y : -y) * (maxTilt * 2);

      if (this.idleFloatTween && !this.idleFloatTween.paused()) {
        this.idleFloatTween.pause();
      }

      gsap.to(this.cardEl, {
        rotationY: targetRotY,
        rotationX: targetRotX,
        duration: 0.4,
        ease: 'power2.out',
        overwrite: 'auto',
        onUpdate: () => {
          this.syncThreeCardModel();
        },
      });
    };
    card.addEventListener('pointermove', this.boundOnPointerMove);

    this.boundOnPointerLeave = () => {
      if (!this.cardEl) return;
      if (this.idleFloatTween) {
        this.idleFloatTween.resume();
      }
      gsap.to(this.cardEl, {
        rotationY: this.isFlipped ? 180 : 0,
        rotationX: 0,
        duration: 0.5,
        ease: 'power2.out',
        overwrite: 'auto',
        onUpdate: () => {
          this.syncThreeCardModel();
        },
      });
    };
    card.addEventListener('pointerleave', this.boundOnPointerLeave);

    // Dismissal prompt ("Click anywhere to close")
    const dismissHint = document.createElement('div');
    dismissHint.setAttribute('data-summon-dismiss-hint', '');
    dismissHint.className =
      'absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none px-4 py-2 rounded-full font-mono text-xs tracking-widest uppercase text-ink-primary/80 backdrop-blur-md bg-surface-1/80 border border-border-subtle opacity-0';
    dismissHint.textContent = 'Click anywhere to close';
    modal.appendChild(dismissHint);
    this.dismissHintEl = dismissHint;

    // Clicking card directly flips the card once settled
    this.boundOnCardClick = (e: MouseEvent) => {
      e.stopPropagation();
      if (!this.isSettled || this.isDismissing) return;
      this.flipCard();
    };
    card.addEventListener('click', this.boundOnCardClick);

    // Check prefers-reduced-motion
    const prefersReducedMotion = typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);

    // Build entrance timeline
    this.openTimeline = gsap.timeline({
      onUpdate: () => {
        this.syncThreeCardModel();
      },
      onComplete: () => {
        this.isSettled = true;
        this.isFlipped = true;
        this.isMaskConcealedState = false;
        if (this.threeCardModel) {
          this.threeCardModel.setStatsAnimationProgress(1, 1);
        }
        this.startIdleFloat();
        this.syncThreeCardModel();
      },
    });

    if (prefersReducedMotion) {
      this.isSettled = true;
      this.isFlipped = true;
      this.openTimeline.set(this.backdropEl, { autoAlpha: 1 });
      this.openTimeline.set(this.bottomGlowEl, { xPercent: -50, yPercent: 0, opacity: 0, scaleY: 1, scaleX: 1 });
      if (this.dismissHintEl) {
        gsap.set(this.dismissHintEl, { opacity: 1, filter: 'blur(0px)' });
        this.openTimeline.set(this.dismissHintEl, { opacity: 1, filter: 'blur(0px)' });
      }
      if (this.flashVeilEl) {
        this.openTimeline.set(this.flashVeilEl, { opacity: 0 });
      }
      if (this.cardAuraEl) {
        this.openTimeline.set(this.cardAuraEl, { opacity: 0, scale: 1 });
      }
      if (this.frontMaskEl) {
        this.openTimeline.set(this.frontMaskEl, { opacity: 0 });
        this.isMaskConcealedState = false;
        if (this.threeCardModel) {
          this.threeCardModel.setVeilOpacity(0);
          this.threeCardModel.setFoilWipeProgress(1);
          this.threeCardModel.setStatsAnimationProgress(1, 1);
        }
      }
      if (this.cardEl) {
        gsap.set(this.cardEl, {
          yPercent: 0,
          rotationY: 180,
          rotationX: 0,
          rotationZ: 0,
          opacity: 1,
          scale: 1,
          scaleX: 1,
          scaleY: 1,
          x: 0,
        });
        this.openTimeline.set(this.cardEl, {
          yPercent: 0,
          rotationY: 180,
          rotationX: 0,
          rotationZ: 0,
          opacity: 1,
          scale: 1,
          scaleX: 1,
          scaleY: 1,
          x: 0,
        });
      }
    } else {
      this.openTimeline.fromTo(
        this.backdropEl,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.25, ease: 'power2.out' },
        0
      );

      // Bottom curved hill glow: initial emergence (0s to 0.25s)
      this.openTimeline.fromTo(
        this.bottomGlowEl,
        { xPercent: -50, yPercent: 100, opacity: 0, scaleY: 0, scaleX: 1, transformOrigin: 'bottom center' },
        { xPercent: -50, yPercent: 0, opacity: 1, scaleY: 1, scaleX: 1, duration: 0.25, ease: 'power3.out' },
        0
      );

      // Dignified gentle inhale breath on bottom glow (0.25s to 0.35s)
      this.openTimeline.to(
        this.bottomGlowEl,
        { scaleY: 0.86, scaleX: 1.08, duration: 0.10, ease: 'sine.inOut' },
        0.25
      );

      // Bottom glow recedes downward & fades (0.35s to 0.95s)
      this.openTimeline.to(
        this.bottomGlowEl,
        { opacity: 0, scaleY: 0.2, scaleX: 1.0, duration: 0.60, ease: 'power2.inOut' },
        0.35
      );

      if (this.cardEl) {
        // Card ascent (0.35s to 1.10s, duration 0.75s)
        // Spins 3 full turns (1080°) from -900° to conclude squarely facing the front face at 180°
        this.openTimeline.fromTo(
          this.cardEl,
          {
            yPercent: 120,
            rotationY: -900,
            rotationX: 0,
            rotationZ: 12,
            opacity: 0,
            scale: 0.55,
            scaleX: 1,
            scaleY: 1,
            x: 0,
          },
          {
            yPercent: -2.8,
            rotationY: 180,
            rotationZ: 0,
            opacity: 1,
            scale: 1.020,
            duration: 0.75,
            ease: 'power3.out',
          },
          0.35
        );

        // Pre-fermata subtle harmonic tension vibration hum (0.75s to 1.10s)
        this.openTimeline.to(
          this.cardEl,
          {
            x: 0.45,
            duration: 0.025,
            repeat: 13,
            yoyo: true,
            ease: 'sine.inOut',
          },
          0.75
        );

        // The 150ms Fermata Freeze (1.10s to 1.25s)
        this.openTimeline.set(this.cardEl, { x: 0 }, 1.10);
        this.openTimeline.to(
          this.cardEl,
          {
            scale: 1.025,
            duration: 0.15,
            ease: 'none',
          },
          1.10
        );

        // Card graceful descent to center (1.45s to 1.95s, duration 0.50s)
        this.openTimeline.to(
          this.cardEl,
          {
            yPercent: 0,
            rotationY: 180,
            rotationZ: 0,
            scale: 1.0,
            scaleX: 1.0,
            scaleY: 1.0,
            duration: 0.50,
            ease: 'power2.out',
          },
          1.45
        );
      }

      // Aura swell and dissipation
      if (this.cardAuraEl) {
        this.openTimeline.set(
          this.cardAuraEl,
          {
            opacity: 0,
            scale: 0.8,
          },
          0
        );

        // Aura swell (0.70s to 1.10s)
        this.openTimeline.fromTo(
          this.cardAuraEl,
          { opacity: 0, scale: 0.8 },
          { opacity: 0.95, scale: 1.15, duration: 0.40, ease: 'power2.out' },
          0.70
        );

        // Aura soft dissipation during graceful descent (1.45s to 1.95s)
        this.openTimeline.to(
          this.cardAuraEl,
          {
            opacity: 0,
            scale: 1.25,
            duration: 0.50,
            ease: 'power2.out',
          },
          1.45
        );
      }

      // Climax optical flash veil & shockwave (1.25s)
      if (this.flashVeilEl) {
        this.openTimeline.to(
          this.flashVeilEl,
          { opacity: 0.95, duration: 0.04, ease: 'power2.in' },
          1.25
        );
        this.openTimeline.to(
          this.flashVeilEl,
          { opacity: 0, duration: 0.18, ease: 'expo.out' },
          1.29
        );
      }

      // Phase 4 Reveal & Diagonal Foil Wipe: Frosted obsidian veil dissolves & holographic foil gleam sweeps (1.30s to 1.85s)
      const revealAnimState = { foilWipe: 0, veil: 1 };
      this.openTimeline.fromTo(
        revealAnimState,
        { foilWipe: 0, veil: 1 },
        {
          foilWipe: 1,
          veil: 0,
          duration: 0.55,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (this.threeCardModel) {
              this.threeCardModel.setFoilWipeProgress(revealAnimState.foilWipe);
              this.threeCardModel.setVeilOpacity(revealAnimState.veil);
            }
            if (this.frontMaskEl) {
              gsap.set(this.frontMaskEl, { opacity: revealAnimState.veil });
              this.isMaskConcealedState = revealAnimState.veil > 0.5;
            }
          },
          onComplete: () => {
            this.isMaskConcealedState = false;
            if (this.threeCardModel) {
              this.threeCardModel.setFoilWipeProgress(1);
              this.threeCardModel.setVeilOpacity(0);
            }
            if (this.frontMaskEl) {
              gsap.set(this.frontMaskEl, { opacity: 0 });
            }
          },
        },
        1.30
      );

      // Phase 4: Attribute Stats & Star Entrance Animation (1.45s to 2.15s)
      const statsAnimState = { stars: 0, bars: 0 };
      this.openTimeline.fromTo(
        statsAnimState,
        { stars: 0, bars: 0 },
        {
          stars: 1,
          bars: 1,
          duration: 0.70,
          ease: 'power2.out',
          onUpdate: () => {
            if (this.threeCardModel) {
              this.threeCardModel.setStatsAnimationProgress(statsAnimState.stars, statsAnimState.bars);
            }
          },
          onComplete: () => {
            if (this.threeCardModel) {
              this.threeCardModel.setStatsAnimationProgress(1, 1);
            }
          },
        },
        1.45
      );

      // Phase 5: Blur-fade entrance of dismissal prompt (2.05s to 2.85s)
      if (this.dismissHintEl) {
        this.openTimeline.fromTo(
          this.dismissHintEl,
          { opacity: 0, filter: 'blur(10px)' },
          { opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power2.out' },
          2.05
        );
      }
    }

    // Initial sync of ThreeCardModel state
    this.syncThreeCardModel();

    // Set accessible focus to close button
    this.closeBtnEl?.focus();
  }

  /**
   * Closes the modal, executes the downward dismiss and background unblur/undim exit animation,
   * tears down DOM and listeners, and fires onClose callback.
   */
  public close(immediate = false): void {
    if (!this.isDialogOpen) {
      return;
    }
    if (this.isDismissing && !immediate) {
      return;
    }

    const isReducedMotion = typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);

    if (immediate || isReducedMotion) {
      if (this.closeTimeline) {
        this.closeTimeline.kill();
        this.closeTimeline = null;
      }
      this.isDialogOpen = false;
      this.isDismissing = false;
      this.cleanupDomAndListeners();
      this.options.onClose?.();
      return;
    }

    this.isDismissing = true;
    this.detachInteractiveListeners();

    if (this.idleFloatTween) {
      this.idleFloatTween.kill();
      this.idleFloatTween = null;
    }
    if (this.sheenTween) {
      this.sheenTween.kill();
      this.sheenTween = null;
    }
    if (this.flipTween) {
      this.flipTween.kill();
      this.flipTween = null;
    }
    if (this.maskTween) {
      this.maskTween.kill();
      this.maskTween = null;
    }
    if (this.openTimeline) {
      this.openTimeline.pause();
    }

    this.closeTimeline = gsap.timeline({
      onComplete: () => {
        this.cleanupDomAndListeners();
        this.isDialogOpen = false;
        this.isDismissing = false;
        this.closeTimeline = null;
        this.options.onClose?.();
      },
    });

    // 1. Card descent: animates straight down towards bottom edge without transforming size or fading
    if (this.cardEl) {
      this.closeTimeline.to(
        this.cardEl,
        {
          yPercent: 130,
          duration: 0.45,
          ease: 'power2.in',
          onUpdate: () => {
            this.syncThreeCardModel();
          },
        },
        0
      );
    }

    // 3. Background undim and unblur
    if (this.backdropEl) {
      this.closeTimeline.to(
        this.backdropEl,
        {
          opacity: 0,
          backdropFilter: 'blur(0px)',
          duration: 0.40,
          ease: 'power2.out',
        },
        0
      );
    }

    // 4. Dismiss prompt and close button blur-fade departure
    if (this.dismissHintEl) {
      this.closeTimeline.to(
        this.dismissHintEl,
        {
          opacity: 0,
          filter: 'blur(8px)',
          duration: 0.25,
          ease: 'power2.in',
        },
        0
      );
    }

    if (this.closeBtnEl) {
      this.closeTimeline.to(
        this.closeBtnEl,
        {
          opacity: 0,
          duration: 0.20,
          ease: 'power2.in',
        },
        0
      );
    }

    if (this.cardAuraEl) {
      this.closeTimeline.to(
        this.cardAuraEl,
        {
          opacity: 0,
          duration: 0.20,
          ease: 'power2.in',
        },
        0
      );
    }

    if (this.bottomGlowEl) {
      this.closeTimeline.to(
        this.bottomGlowEl,
        {
          opacity: 0,
          duration: 0.20,
          ease: 'power2.in',
        },
        0
      );
    }
  }

  /**
   * Destroys the engine completely.
   */
  public destroy(): void {
    if (this.closeTimeline) {
      this.closeTimeline.kill();
      this.closeTimeline = null;
    }
    this.close(true);
    if (this.idleFloatTween) {
      this.idleFloatTween.kill();
      this.idleFloatTween = null;
    }
    if (this.openTimeline) {
      this.openTimeline.kill();
      this.openTimeline = null;
    }
    if (this.sheenTween) {
      this.sheenTween.kill();
      this.sheenTween = null;
    }
    this.container = null;
  }

  private detachInteractiveListeners(): void {
    if (this.boundOnKeyDown) {
      window.removeEventListener('keydown', this.boundOnKeyDown);
      this.boundOnKeyDown = null;
    }
    if (this.backdropEl && this.boundOnBackdropClick) {
      this.backdropEl.removeEventListener('click', this.boundOnBackdropClick);
      this.boundOnBackdropClick = null;
    }
    if (this.closeBtnEl && this.boundOnCloseClick) {
      this.closeBtnEl.removeEventListener('click', this.boundOnCloseClick);
      this.boundOnCloseClick = null;
    }
    if (this.modalEl && this.boundOnPointerMove) {
      this.modalEl.removeEventListener('pointermove', this.boundOnPointerMove);
    }
    if (this.modalEl && this.boundOnPointerLeave) {
      this.modalEl.removeEventListener('pointerleave', this.boundOnPointerLeave);
    }
    if (this.cardEl && this.boundOnPointerMove) {
      this.cardEl.removeEventListener('pointermove', this.boundOnPointerMove);
      this.boundOnPointerMove = null;
    }
    if (this.cardEl && this.boundOnPointerLeave) {
      this.cardEl.removeEventListener('pointerleave', this.boundOnPointerLeave);
      this.boundOnPointerLeave = null;
    }
    if (this.modalEl && this.boundOnModalClick) {
      this.modalEl.removeEventListener('click', this.boundOnModalClick);
      this.boundOnModalClick = null;
    }
    if (this.cardEl && this.boundOnCardClick) {
      this.cardEl.removeEventListener('click', this.boundOnCardClick);
      this.boundOnCardClick = null;
    }
  }

  private cleanupDomAndListeners(): void {
    this.detachInteractiveListeners();
    this.isSettled = false;
    this.isFlipped = false;
    this.isMaskConcealedState = true;
    if (this.idleFloatTween) {
      this.idleFloatTween.kill();
      this.idleFloatTween = null;
    }
    if (this.flipTween) {
      this.flipTween.kill();
      this.flipTween = null;
    }
    if (this.maskTween) {
      this.maskTween.kill();
      this.maskTween = null;
    }
    if (this.dismissHintEl) {
      gsap.killTweensOf(this.dismissHintEl);
      this.dismissHintEl.remove();
      this.dismissHintEl = null;
    }
    if (this.openTimeline) {
      this.openTimeline.kill();
      this.openTimeline = null;
    }
    if (this.sheenTween) {
      this.sheenTween.kill();
      this.sheenTween = null;
    }
    if (this.sheenEl) {
      gsap.killTweensOf(this.sheenEl);
      this.sheenEl.remove();
      this.sheenEl = null;
    }
    if (this.frontMaskEl) {
      this.frontMaskEl.remove();
      this.frontMaskEl = null;
    }
    if (this.flashVeilEl) {
      this.flashVeilEl.remove();
      this.flashVeilEl = null;
    }
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
    if (this.cardAuraEl) {
      this.cardAuraEl.remove();
      this.cardAuraEl = null;
    }
    if (this.cardBackEl) {
      this.cardBackEl.remove();
      this.cardBackEl = null;
    }
    if (this.cardFaceEl) {
      this.cardFaceEl.remove();
      this.cardFaceEl = null;
    }
    if (this.cardEl) {
      gsap.killTweensOf(this.cardEl);
      this.cardEl.remove();
      this.cardEl = null;
    }
    if (this.cardStageEl) {
      this.cardStageEl.remove();
      this.cardStageEl = null;
    }
    if (this.threeCardModel) {
      this.threeCardModel.destroy();
      this.threeCardModel = null;
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = '';
    }
    this.previousActiveElement?.focus();
    this.previousActiveElement = null;
    this.backdropEl = null;
    this.bottomGlowEl = null;
    this.closeBtnEl = null;
  }

  /**
   * Initiates continuous floating celestial breathing loop on cardEl during rest.
   */
  private startIdleFloat(): void {
    if (!this.cardEl) return;
    const isReducedMotion = typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);
    if (isReducedMotion) return;

    if (this.idleFloatTween) {
      this.idleFloatTween.kill();
    }
    this.idleFloatTween = gsap.to(this.cardEl, {
      y: '+=6',
      rotationZ: 0.5,
      duration: 3.6,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      onUpdate: () => {
        this.syncThreeCardModel();
      },
    });
  }

  /**
   * Synchronizes the 3D ThreeCardModel transforms and position with active GSAP cardEl properties.
   */
  private syncThreeCardModel(): void {
    if (!this.cardEl || !this.threeCardModel) return;
    const rotYDeg = (gsap.getProperty(this.cardEl, 'rotationY') as number) ?? 0;
    const rotXDeg = (gsap.getProperty(this.cardEl, 'rotationX') as number) ?? 0;
    const rotZDeg = (gsap.getProperty(this.cardEl, 'rotationZ') as number) ?? 0;
    const scale = (gsap.getProperty(this.cardEl, 'scale') as number) ?? 1;
    const yPercent = (gsap.getProperty(this.cardEl, 'yPercent') as number) ?? 0;
    const y = (gsap.getProperty(this.cardEl, 'y') as number) ?? 0;
    const x = (gsap.getProperty(this.cardEl, 'x') as number) ?? 0;

    const degToRad = Math.PI / 180;
    const posY = -(yPercent / 100) * 4.5 - (y * 0.05);
    const posX = x * 0.05;

    this.threeCardModel.setRotation(rotXDeg * degToRad, rotYDeg * degToRad, rotZDeg * degToRad);
    this.threeCardModel.setPosition(posX, posY, 0);
    this.threeCardModel.setScale(scale);
  }
}
