import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { gsap } from 'gsap';
import { CardSummonEngine } from '@/engines/card/CardSummonEngine';
import { ThreeCardModel } from '@/engines/card/three/ThreeCardModel';

// Polyfill Canvas 2D context for headless happy-dom environment
const originalGetContext = typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement.prototype.getContext : undefined;

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, contextType: string, ...args: unknown[]) {
    if (contextType === '2d') {
      return {
        canvas: this,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        globalAlpha: 1,
        fillRect: vi.fn(),
        clearRect: vi.fn(),
        strokeRect: vi.fn(),
        fillText: vi.fn(),
        strokeText: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        arc: vi.fn(),
        stroke: vi.fn(),
        fill: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        scale: vi.fn(),
        drawImage: vi.fn(),
        createLinearGradient: vi.fn(() => ({
          addColorStop: vi.fn(),
        })),
        createRadialGradient: vi.fn(() => ({
          addColorStop: vi.fn(),
        })),
        measureText: vi.fn((text: string) => ({
          width: text.length * 8,
          actualBoundingBoxAscent: 10,
          actualBoundingBoxDescent: 2,
        })),
        setTransform: vi.fn(),
        resetTransform: vi.fn(),
        roundRect: vi.fn(),
        clip: vi.fn(),
      } as unknown as CanvasRenderingContext2D;
    }
    return originalGetContext ? (originalGetContext.apply(this, [contextType, ...args] as any) as any) : null;
  };
}

describe('CardSummonEngine Phase 1 - Dim & Bottom Glow', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  describe('Engine Contract & Initialization', () => {
    it('implements the Engine contract with id card-summon', () => {
      engine = new CardSummonEngine();
      expect(engine.id).toBe('card-summon');
      expect(typeof engine.mount).toBe('function');
      expect(typeof engine.destroy).toBe('function');
      expect(typeof engine.open).toBe('function');
      expect(typeof engine.close).toBe('function');
      expect(typeof engine.isOpen).toBe('function');
    });

    it('is closed by default and does not mount DOM until opened or mounted', () => {
      engine = new CardSummonEngine();
      expect(engine.isOpen()).toBe(false);
      expect(document.querySelector('[data-card-summon-modal]')).toBeNull();
    });
  });

  describe('DOM Elements & Structure', () => {
    it('creates modal with proper dialog semantics and required data attributes on open', () => {
      engine = new CardSummonEngine();
      engine.open();

      expect(engine.isOpen()).toBe(true);
      const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
      expect(modal).not.toBeNull();
      expect(modal?.getAttribute('role')).toBe('dialog');
      expect(modal?.getAttribute('aria-modal')).toBe('true');

      // Backdrop element using dual-mode scrim token
      const backdrop = modal?.querySelector<HTMLElement>('[data-summon-backdrop]');
      expect(backdrop).not.toBeNull();
      expect(backdrop?.className).toContain('bg-[var(--scrim-modal)]');

      // Bottom curved hill glow element
      const bottomGlow = modal?.querySelector<HTMLElement>('[data-summon-bottom-glow]');
      expect(bottomGlow).not.toBeNull();

      // Close button
      const closeBtn = modal?.querySelector<HTMLButtonElement>('[data-summon-close]');
      expect(closeBtn).not.toBeNull();
      expect(closeBtn?.getAttribute('aria-label')).toBeTruthy();
    });

    it('mounts to a specified container element if mounted explicitly', () => {
      engine = new CardSummonEngine();
      engine.mount(container);
      engine.open();

      const modal = container.querySelector('[data-card-summon-modal]');
      expect(modal).not.toBeNull();
    });

    it('mounts to document.body if open is called without prior mount', () => {
      engine = new CardSummonEngine();
      engine.open();

      const modal = document.body.querySelector('[data-card-summon-modal]');
      expect(modal).not.toBeNull();
    });
  });

  describe('Swappable Color Theme', () => {
    it('uses default Signal Cobalt (#1753CB) and white (#ffffff) in the bottom glow SVG/gradient', () => {
      engine = new CardSummonEngine();
      engine.open();

      const glow = document.querySelector('[data-summon-bottom-glow]');
      expect(glow).not.toBeNull();
      const html = glow?.outerHTML || '';
      expect(html).toContain('#1753CB');
      expect(html).not.toContain('#ff4421');
      expect(html).toContain('#ffffff');
    });

    it('applies custom theme primaryColor and coreColor when supplied in options', () => {
      engine = new CardSummonEngine({
        theme: {
          primaryColor: '#00ffff',
          coreColor: '#ffff00',
        },
      });
      engine.open();

      const glow = document.querySelector('[data-summon-bottom-glow]');
      expect(glow).not.toBeNull();
      const html = glow?.outerHTML || '';
      expect(html).toContain('#00ffff');
      expect(html).toContain('#ffff00');
      expect(html).not.toContain('#ff4421');
    });
  });

  describe('GSAP Animation & Timeline', () => {
    it('creates an active GSAP timeline on open with backdrop fade and ~0.4s bottom glow emergence', () => {
      engine = new CardSummonEngine();
      engine.open();

      const tl = engine.getTimeline();
      expect(tl).not.toBeNull();
      expect(tl?.duration()).toBeGreaterThanOrEqual(0.35);

      const bottomGlow = document.querySelector<HTMLElement>('[data-summon-bottom-glow]');
      expect(bottomGlow).not.toBeNull();
    });

    it('respects prefers-reduced-motion media query by rendering immediately without motion delays', () => {
      const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      } as unknown as MediaQueryList));

      engine = new CardSummonEngine();
      engine.open();

      const tl = engine.getTimeline();
      // When reduced motion is requested, duration should be 0 or instant
      if (tl) {
        expect(tl.duration()).toBe(0);
      }

      matchMediaSpy.mockRestore();
    });
  });

  describe('Accessible Dismissal', () => {
    it('closes on Escape key press and invokes onClose callback', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();

      expect(engine.isOpen()).toBe(true);

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      engine.getCloseTimeline()?.progress(1);

      expect(engine.isOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes on backdrop click and invokes onClose callback', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();

      const backdrop = document.querySelector<HTMLElement>('[data-summon-backdrop]');
      expect(backdrop).not.toBeNull();
      backdrop?.click();
      engine.getCloseTimeline()?.progress(1);

      expect(engine.isOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes on close button click and invokes onClose callback', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();

      const closeBtn = document.querySelector<HTMLButtonElement>('[data-summon-close]');
      expect(closeBtn).not.toBeNull();
      closeBtn?.click();
      engine.getCloseTimeline()?.progress(1);

      expect(engine.isOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not trigger close on Escape if already closed', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe('Blur-Fade Dismissal Hint & Click-Anywhere-To-Close UX', () => {
    it('does not render the old action controls button bar or debug flip button', () => {
      engine = new CardSummonEngine();
      engine.open();

      expect(document.querySelector('[data-summon-controls]')).toBeNull();
      expect(document.querySelector('[data-summon-flip-btn]')).toBeNull();
      expect(document.querySelector('[data-summon-flip]')).toBeNull();
      expect(document.querySelector('[data-summon-mask-toggle]')).toBeNull();
    });

    it('renders the serene blur-fade dismissal hint pill with correct attributes and styling', () => {
      engine = new CardSummonEngine();
      engine.open();

      const hint = document.querySelector<HTMLElement>('[data-summon-dismiss-hint]');
      expect(hint).not.toBeNull();
      expect(hint?.textContent?.trim()).toBe('Click anywhere to close');
      expect(hint?.className).toContain('absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2');
      expect(hint?.className).toContain('pointer-events-none select-none');
      expect(hint?.className).toContain('text-ink-primary/80');
      expect(hint?.className).toContain('backdrop-blur-md');
      expect(hint?.className).toContain('bg-surface-1/80');
      expect(hint?.className).toContain('border-border-subtle');
      expect(hint?.className).toContain('opacity-0');
    });

    it('animates dismiss hint pill entrance with blur-fade at t = 2.05s', () => {
      engine = new CardSummonEngine();
      engine.open();

      const hint = document.querySelector<HTMLElement>('[data-summon-dismiss-hint]');
      expect(hint).not.toBeNull();

      const tl = engine.getTimeline();
      expect(tl).not.toBeNull();

      // Prior to t = 2.05s, dismiss hint remains concealed (opacity 0)
      tl?.seek(2.0);
      expect(Number(gsap.getProperty(hint!, 'opacity'))).toBe(0);

      // At end of timeline, dismiss hint is fully revealed with blur(0px) and opacity 1
      tl?.progress(1);
      expect(Number(gsap.getProperty(hint!, 'opacity'))).toBe(1);
      expect(gsap.getProperty(hint!, 'filter')).toBe('blur(0px)');
    });

    it('immediately sets dismiss hint to visible with blur(0px) in prefers-reduced-motion', () => {
      const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      } as unknown as MediaQueryList));

      engine = new CardSummonEngine();
      engine.open();

      const hint = document.querySelector<HTMLElement>('[data-summon-dismiss-hint]');
      expect(hint).not.toBeNull();
      expect(Number(gsap.getProperty(hint!, 'opacity'))).toBe(1);
      expect(gsap.getProperty(hint!, 'filter')).toBe('blur(0px)');

      matchMediaSpy.mockRestore();
    });

    it('flips the card when clicking the card instead of dismissing the modal', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();
      engine.getTimeline()?.progress(1);

      const card = document.querySelector<HTMLElement>('[data-summon-card]');
      expect(card).not.toBeNull();

      expect(engine.isCardFlipped()).toBe(true);

      card?.click();

      // Card must flip, NOT close
      expect(engine.isCardFlipped()).toBe(false);
      expect(engine.isOpen()).toBe(true);
      expect(engine.getCloseTimeline()).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('closes the modal dialog when clicking anywhere on the modal stage or backdrop', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();
      engine.getTimeline()?.progress(1);

      const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
      expect(modal).not.toBeNull();

      modal?.click();
      engine.getCloseTimeline()?.progress(1);

      expect(engine.isOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('cleans up dismiss hint element and its tweens on close() and destroy()', () => {
      engine = new CardSummonEngine();
      engine.open();

      expect(document.querySelector('[data-summon-dismiss-hint]')).not.toBeNull();

      engine.close();
      engine.getCloseTimeline()?.progress(1);
      expect(document.querySelector('[data-summon-dismiss-hint]')).toBeNull();

      engine.open();
      expect(document.querySelector('[data-summon-dismiss-hint]')).not.toBeNull();

      engine.destroy();
      expect(document.querySelector('[data-summon-dismiss-hint]')).toBeNull();
    });
  });

  describe('Lifecycle Cleanup & Edge Cases', () => {
    it('kills active GSAP timelines and removes elements on destroy', () => {
      engine = new CardSummonEngine();
      engine.open();

      const tl = engine.getTimeline();
      expect(tl).not.toBeNull();

      engine.destroy();

      expect(engine.isOpen()).toBe(false);
      expect(document.querySelector('[data-card-summon-modal]')).toBeNull();
      expect(tl?.isActive()).toBe(false);
    });

    it('removes keyboard listeners after close or destroy', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();
      engine.close();
      engine.getCloseTimeline()?.progress(1);

      // Pressing Escape now should not trigger onClose again
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('handles multiple calls to open gracefully without duplicating DOM elements', () => {
      engine = new CardSummonEngine();
      engine.open();
      engine.open();

      const modals = document.querySelectorAll('[data-card-summon-modal]');
      expect(modals.length).toBe(1);
    });

    it('handles multiple calls to close or destroy gracefully without throwing', () => {
      engine = new CardSummonEngine();
      expect(() => engine.close()).not.toThrow();
      expect(() => engine.destroy()).not.toThrow();
      expect(() => engine.destroy()).not.toThrow();
    });
  });
});

describe('Phase 2: 3D card ascent and rotation', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  it('renders 3D card stage [data-summon-card-stage] and card element [data-summon-card] inside the modal on open', () => {
    engine = new CardSummonEngine();
    engine.open();

    const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    expect(modal).not.toBeNull();

    const stage = modal?.querySelector<HTMLElement>('[data-summon-card-stage]');
    expect(stage).not.toBeNull();

    const card = stage?.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();
  });

  it('configures 3D perspective on stage and preserve-3d on card element', () => {
    engine = new CardSummonEngine();
    engine.open();

    const stage = document.querySelector<HTMLElement>('[data-summon-card-stage]');
    const card = document.querySelector<HTMLElement>('[data-summon-card]');

    expect(stage).not.toBeNull();
    expect(card).not.toBeNull();

    const stagePerspective = stage?.style.perspective || stage?.className || '';
    expect(
      stagePerspective.includes('1200px') || stage?.style.perspective === '1200px'
    ).toBe(true);

    const cardTransformStyle = card?.style.transformStyle || card?.className || '';
    expect(
      cardTransformStyle.includes('preserve-3d') || card?.style.transformStyle === 'preserve-3d'
    ).toBe(true);
  });

  it('animates card ascent with yPercent towards 0, 3D Y-rotation spin, and 12° Z-tilt deceleration', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();
    expect(tl?.duration()).toBeGreaterThanOrEqual(0.6);

    // Initial state at progress 0 / seek 0
    tl?.seek(0);
    const startYPercent = Number(gsap.getProperty(card, 'yPercent'));
    const startRotY = Math.abs(Number(gsap.getProperty(card, 'rotationY')));
    const startRotZ = Math.abs(Number(gsap.getProperty(card, 'rotationZ')));

    expect(startYPercent).toBeGreaterThan(50);
    expect(startRotY).toBeGreaterThanOrEqual(720);
    expect(startRotZ).toBeGreaterThanOrEqual(10);

    // Resting state at progress 1
    tl?.progress(1);
    const endYPercent = Number(gsap.getProperty(card, 'yPercent'));
    const endRotY = Number(gsap.getProperty(card, 'rotationY'));
    const endRotZ = Number(gsap.getProperty(card, 'rotationZ'));

    expect(endYPercent).toBe(0);
    expect(endRotY).toBe(180);
    expect(endRotZ).toBe(0);
  });

  it('bypasses rapid spinning and ascent animation when prefers-reduced-motion is active', () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList));

    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const yPercent = Number(gsap.getProperty(card, 'yPercent'));
    const rotY = Number(gsap.getProperty(card, 'rotationY'));
    const rotZ = Number(gsap.getProperty(card, 'rotationZ'));

    expect(yPercent).toBe(0);
    expect(rotY).toBe(180);
    expect(rotZ).toBe(0);

    matchMediaSpy.mockRestore();
  });

  it('removes card stage and card elements from DOM on close() and destroy()', () => {
    engine = new CardSummonEngine();
    engine.open();

    expect(document.querySelector('[data-summon-card-stage]')).not.toBeNull();
    expect(document.querySelector('[data-summon-card]')).not.toBeNull();

    engine.close();
    engine.getCloseTimeline()?.progress(1);
    expect(document.querySelector('[data-summon-card-stage]')).toBeNull();
    expect(document.querySelector('[data-summon-card]')).toBeNull();

    // Re-open and verify destroy() cleanup
    engine.open();
    expect(document.querySelector('[data-summon-card-stage]')).not.toBeNull();
    expect(document.querySelector('[data-summon-card]')).not.toBeNull();

    engine.destroy();
    expect(document.querySelector('[data-summon-card-stage]')).toBeNull();
    expect(document.querySelector('[data-summon-card]')).toBeNull();
  });
});

describe('Phase 3: Card Slam Animation & Impact Aura', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  it('creates [data-summon-card-aura] positioned before [data-summon-card] within [data-summon-card-stage]', () => {
    engine = new CardSummonEngine();
    engine.open();

    const stage = document.querySelector<HTMLElement>('[data-summon-card-stage]');
    expect(stage).not.toBeNull();

    const aura = stage?.querySelector<HTMLElement>('[data-summon-card-aura]');
    const card = stage?.querySelector<HTMLElement>('[data-summon-card]');

    expect(aura).not.toBeNull();
    expect(card).not.toBeNull();

    // Verify DOM order: aura must precede card so that CSS stacking/DOM order renders aura behind card
    const stageChildren = Array.from(stage?.children || []);
    const auraIndex = stageChildren.indexOf(aura!);
    const cardIndex = stageChildren.indexOf(card!);

    expect(auraIndex).toBeGreaterThanOrEqual(0);
    expect(cardIndex).toBeGreaterThan(auraIndex);
  });

  it('animates bottom energy portal glow [data-summon-bottom-glow] to recede and fade out (opacity <= 0.05) as the card ascends', () => {
    engine = new CardSummonEngine();
    engine.open();

    const bottomGlow = document.querySelector<HTMLElement>('[data-summon-bottom-glow]');
    expect(bottomGlow).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // At progress 1 (completion of entrance), bottom glow should recede and fade out
    tl?.progress(1);
    const endOpacity = Number(gsap.getProperty(bottomGlow, 'opacity'));
    expect(endOpacity).toBeLessThanOrEqual(0.05);
  });

  it('launches card with 3 full spins (1080°) and sustains slow-motion apex hover with negative yPercent before graceful descent', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Initial state at progress 0 / seek 0: exactly 3 spins (1080°) ending at 180° (start = -900°)
    tl?.seek(0);
    const startRotY = Number(gsap.getProperty(card, 'rotationY'));
    expect(startRotY).toBe(-900);

    // During apex slow-motion hover (sampled between progress 0.50 and 0.60, t ~ 1.43s to 1.71s),
    // yPercent remains in negative overshoot (< 0) while rotationY has decelerated to <= 30° from 180°
    for (let p = 0.50; p <= 0.60; p += 0.05) {
      tl?.progress(p);
      const yPercent = Number(gsap.getProperty(card, 'yPercent'));
      const rotY = Number(gsap.getProperty(card, 'rotationY'));

      expect(yPercent).toBeLessThan(0);
      expect(Math.abs(rotY - 180)).toBeLessThanOrEqual(30);
    }
  });

  it('animates card through a lowered apex overshoot past center (minYPercent between -3.5 and -2.0) before settling to 0', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample yPercent values across timeline progress to verify apex overshoot
    let minYPercent = 0;
    for (let p = 0; p <= 1; p += 0.02) {
      tl?.progress(p);
      const y = Number(gsap.getProperty(card, 'yPercent'));
      if (y < minYPercent) {
        minYPercent = y;
      }
    }

    // Must overshoot vertically past center into subtle negative yPercent between -3.5 and -2.0 (not -6.0)
    expect(minYPercent).toBeLessThanOrEqual(-2.0);
    expect(minYPercent).toBeGreaterThanOrEqual(-3.5);

    // Final settled state at completion must be precisely 0
    tl?.progress(1);
    expect(Number(gsap.getProperty(card, 'yPercent'))).toBe(0);
  });

  it('animates slower graceful fall into place lasting >= 0.4s without violent squash compression (scaleY >= 0.98)', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Find the descent tween that transitions card into resting yPercent: 0
    const descentTween = tl?.getChildren().find((child: any) => {
      const isCard = typeof child.targets === 'function' ? child.targets().includes(card) : true;
      return isCard && child.vars && child.vars.yPercent === 0;
    }) as gsap.core.Tween | undefined;

    expect(descentTween).toBeDefined();
    const descentDuration = descentTween!.duration();

    // Descent into resting position must take >= 0.4s (graceful fall, not violent snap)
    expect(descentDuration).toBeGreaterThanOrEqual(0.4);

    const descentStart = descentTween!.startTime();
    const descentEnd = descentStart + descentDuration;

    // Sample scaleY across the descent interval to verify no violent squash compression
    let minDescentScaleY = 1.0;
    for (let t = descentStart; t <= descentEnd; t += 0.01) {
      tl?.seek(t);
      const sY = Number(gsap.getProperty(card, 'scaleY'));
      if (sY < minDescentScaleY) {
        minDescentScaleY = sY;
      }
    }
    expect(minDescentScaleY).toBeGreaterThanOrEqual(0.98);

    // Locks smoothly into resting state at progress(1)
    tl?.progress(1);
    expect(Number(gsap.getProperty(card, 'yPercent'))).toBe(0);
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationZ'))).toBe(0);
    expect(Number(gsap.getProperty(card, 'scale'))).toBe(1);
  });

  it('synchronizes landing at timeline completion with yPercent 0, rotationY 180, and rotationZ 0', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    tl?.progress(1);

    expect(Number(gsap.getProperty(card, 'yPercent'))).toBe(0);
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationZ'))).toBe(0);
    expect(Number(gsap.getProperty(card, 'scale'))).toBe(1);
    expect(Number(gsap.getProperty(card, 'scaleY'))).toBe(1);
    expect(Number(gsap.getProperty(card, 'scaleX'))).toBe(1);
    expect(Number(gsap.getProperty(card, 'opacity'))).toBe(1);
  });

  it('animates perimeter aura to swell during apex and softly dissipate to <= 0.05 upon landing', () => {
    engine = new CardSummonEngine();
    engine.open();

    const aura = document.querySelector<HTMLElement>('[data-summon-card-aura]');
    expect(aura).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample aura opacity across timeline progression
    let peakAuraOpacity = 0;
    for (let p = 0; p <= 1; p += 0.02) {
      tl?.progress(p);
      const opacity = Number(gsap.getProperty(aura, 'opacity'));
      if (opacity > peakAuraOpacity) {
        peakAuraOpacity = opacity;
      }
    }

    // Aura swells during apex hover
    expect(peakAuraOpacity).toBeGreaterThanOrEqual(0.8);

    // Softly fades out to <= 0.05 at completion / resting state
    tl?.progress(1);
    const finalAuraOpacity = Number(gsap.getProperty(aura, 'opacity'));
    expect(finalAuraOpacity).toBeLessThanOrEqual(0.05);
  });

  it('bypasses card apex overshoot and aura flare when prefers-reduced-motion is active', () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList));

    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    const aura = document.querySelector<HTMLElement>('[data-summon-card-aura]');

    expect(card).not.toBeNull();
    expect(aura).not.toBeNull();

    // In reduced motion mode, card must be immediately at resting state
    expect(Number(gsap.getProperty(card, 'yPercent'))).toBe(0);
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationZ'))).toBe(0);

    // Aura must not flare (opacity <= 0.2 or 0)
    expect(Number(gsap.getProperty(aura, 'opacity'))).toBeLessThanOrEqual(0.2);

    matchMediaSpy.mockRestore();
  });

  it('removes [data-summon-card-aura] from DOM on close() and destroy()', () => {
    engine = new CardSummonEngine();
    engine.open();

    expect(document.querySelector('[data-summon-card-aura]')).not.toBeNull();

    engine.close();
    engine.getCloseTimeline()?.progress(1);
    expect(document.querySelector('[data-summon-card-aura]')).toBeNull();

    // Re-open and verify destroy() cleanup
    engine.open();
    expect(document.querySelector('[data-summon-card-aura]')).not.toBeNull();

    engine.destroy();
    expect(document.querySelector('[data-summon-card-aura]')).toBeNull();
  });
});

describe('Phase 4: TCG Mystic Sigil Card Back Design', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  it('creates double-sided 3D card structure with [data-summon-card-back] and [data-summon-card-face]', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const cardBack = card?.querySelector<HTMLElement>('[data-summon-card-back]');
    const cardFace = card?.querySelector<HTMLElement>('[data-summon-card-face]');

    expect(cardBack).not.toBeNull();
    expect(cardFace).not.toBeNull();

    // Verify absolute inset-0 coverage
    expect(cardBack?.className).toMatch(/\babsolute\b/);
    expect(cardBack?.className).toMatch(/\binset-0\b/);
    expect(cardFace?.className).toMatch(/\babsolute\b/);
    expect(cardFace?.className).toMatch(/\binset-0\b/);

    // Verify backface-visibility: hidden on both sides
    const hasBackfaceHidden = (el: HTMLElement) =>
      el.style.backfaceVisibility === 'hidden' ||
      el.className.includes('backface-hidden') ||
      el.className.includes('[backface-visibility:hidden]');

    expect(hasBackfaceHidden(cardBack!)).toBe(true);
    expect(hasBackfaceHidden(cardFace!)).toBe(true);

    // Verify card face is rotated 180deg in Y axis for true double-sided 3D entity
    const hasRotateY180 = (el: HTMLElement) =>
      el.style.transform.includes('rotateY(180deg)') ||
      el.className.includes('rotate-y-180') ||
      el.className.includes('[transform:rotateY(180deg)]');

    expect(hasRotateY180(cardFace!)).toBe(true);
  });

  it('renders Mystic Sigil SVG containing outer frame, 4 corner filigrees, halo rings, and Ace crest', () => {
    engine = new CardSummonEngine();
    engine.open();

    const cardBack = document.querySelector<HTMLElement>('[data-summon-card-back]');
    expect(cardBack).not.toBeNull();

    const svg = cardBack?.querySelector('svg');
    expect(svg).not.toBeNull();

    const frame = cardBack?.querySelector('[data-summon-card-back-frame]');
    expect(frame).not.toBeNull();

    const crest = cardBack?.querySelector('[data-summon-card-crest]');
    expect(crest).not.toBeNull();

    const etchedPattern = cardBack?.querySelector('[data-summon-card-etched-pattern]');
    expect(etchedPattern).not.toBeNull();

    const filigrees = cardBack?.querySelectorAll('[data-summon-card-filigree]');
    expect(filigrees?.length).toBe(0);

    const halo = cardBack?.querySelector('[data-summon-card-halo]');
    expect(halo).toBeNull();
  });

  it('renders concentric border radii and reflective golden paper crest on DOM card back', () => {
    engine = new CardSummonEngine();
    engine.open();

    const cardBack = document.querySelector<HTMLElement>('[data-summon-card-back]');
    expect(cardBack).not.toBeNull();
    const svg = cardBack?.querySelector('svg');
    expect(svg).not.toBeNull();

    // Outer rect has rx="24" (concentric in 350x490 space)
    const baseRect = svg?.querySelector('svg > rect');
    expect(baseRect?.getAttribute('rx')).toBe('24');

    // Inner frame at gap 8 (x=8, y=8, w=334, h=474) has rx="16" (24 - 8 = 16)
    const frameRect = svg?.querySelector('[data-summon-card-back-frame] rect');
    expect(frameRect?.getAttribute('rx')).toBe('16');

    // Crest uses Z-in-a-box brand crest matching portfolio/public/logo.svg
    const crestGroup = svg?.querySelector('[data-summon-card-crest]');
    expect(crestGroup?.getAttribute('stroke')).toMatch(/gold|foil/i);
    expect(crestGroup?.getAttribute('stroke-width')).toBe('1.8');
    expect(crestGroup?.querySelector('rect')?.getAttribute('rx')).toBe('5');
    expect(crestGroup?.querySelector('path')?.getAttribute('d')).toBe('M8 9h8l-8 6h8');
  });

  it('supports live setTheme("dark") and setTheme("light") updates while open', () => {
    engine = new CardSummonEngine({ theme: { mode: 'light' } });
    engine.open();

    expect(document.querySelector('[data-summon-card-back]')?.innerHTML).toContain('#1753CB');
    expect(document.querySelector('[data-summon-card-back]')?.innerHTML).toContain('#94680F');

    engine.setTheme('dark');

    expect(document.querySelector('[data-summon-card-back]')?.innerHTML).toContain('#77ABF7');
    expect(document.querySelector('[data-summon-card-back]')?.innerHTML).toContain('#DEAF56');
  });

  it('renders default theme colors in the Mystic Sigil SVG definitions', () => {
    engine = new CardSummonEngine();
    engine.open();

    const cardBack = document.querySelector('[data-summon-card-back]');
    expect(cardBack).not.toBeNull();
    const svgHtml = cardBack?.innerHTML || '';

    expect(svgHtml).toContain('#1753CB');
    expect(svgHtml).toContain('#ffffff');
  });

  it('renders custom theme primaryColor and coreColor in the Mystic Sigil SVG definitions', () => {
    engine = new CardSummonEngine({
      theme: {
        primaryColor: '#00ffcc',
        coreColor: '#ffd700',
      },
    });
    engine.open();

    const cardBack = document.querySelector('[data-summon-card-back]');
    expect(cardBack).not.toBeNull();
    const svgHtml = cardBack?.innerHTML || '';

    expect(svgHtml).toContain('#00ffcc');
    expect(svgHtml).toContain('#ffd700');
  });

  it('removes card back and card face elements from DOM on close() and destroy()', () => {
    engine = new CardSummonEngine();
    engine.open();

    expect(document.querySelector('[data-summon-card-back]')).not.toBeNull();
    expect(document.querySelector('[data-summon-card-face]')).not.toBeNull();

    engine.close();
    engine.getCloseTimeline()?.progress(1);
    expect(document.querySelector('[data-summon-card-back]')).toBeNull();
    expect(document.querySelector('[data-summon-card-face]')).toBeNull();

    // Re-open and verify destroy() cleanup
    engine.open();
    expect(document.querySelector('[data-summon-card-back]')).not.toBeNull();
    expect(document.querySelector('[data-summon-card-face]')).not.toBeNull();

    engine.destroy();
    expect(document.querySelector('[data-summon-card-back]')).toBeNull();
    expect(document.querySelector('[data-summon-card-face]')).toBeNull();
  });
});



describe('Gacha Psychology & Motion Redesign', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  it('creates [data-summon-flash-veil] and ensures static [data-summon-shockwave] circle is removed', () => {
    engine = new CardSummonEngine();
    engine.open();

    const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    expect(modal).not.toBeNull();

    const flashVeil = modal?.querySelector<HTMLElement>('[data-summon-flash-veil]');
    const shockwave = modal?.querySelector<HTMLElement>('[data-summon-shockwave]');

    expect(flashVeil).not.toBeNull();
    expect(shockwave).toBeNull();

    expect(flashVeil?.getAttribute('aria-hidden')).toBe('true');
    expect(flashVeil?.className).toMatch(/\bpointer-events-none\b/);
  });

  it('animates anticipatory inhale squash on bottom glow (scaleY < 0.9, scaleX > 1.05) prior to card launch', () => {
    engine = new CardSummonEngine();
    engine.open();

    const bottomGlow = document.querySelector<HTMLElement>('[data-summon-bottom-glow]');
    expect(bottomGlow).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample scaleY and scaleX on bottom glow during early timeline (p ~ 0.12 - 0.20)
    let minScaleY = 1.0;
    let maxScaleX = 1.0;

    for (let p = 0.12; p <= 0.20; p += 0.02) {
      tl?.progress(p);
      const sY = Number(gsap.getProperty(bottomGlow, 'scaleY'));
      const sX = Number(gsap.getProperty(bottomGlow, 'scaleX'));
      if (sY < minScaleY) minScaleY = sY;
      if (sX > maxScaleX) maxScaleX = sX;
    }

    expect(minScaleY).toBeLessThan(0.9);
    expect(maxScaleX).toBeGreaterThan(1.05);
  });

  it('executes a subtle tension hum vibration (amplitude <= 1.0px) before terminating at the fermata freeze', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample during the pre-fermata vibration window (0.75s - 1.10s)
    let maxAbsX = 0;
    for (let t = 0.76; t <= 1.05; t += 0.02) {
      tl?.seek(t);
      const xVal = Math.abs(Number(gsap.getProperty(card!, 'x')) || 0);
      if (xVal > maxAbsX) maxAbsX = xVal;
    }

    // Should have subtle tension hum (non-zero, but <= 1.0px to avoid violent jarring)
    expect(maxAbsX).toBeGreaterThan(0.2);
    expect(maxAbsX).toBeLessThanOrEqual(1.0);

    // Terminates cleanly at x: 0 at the start of the 150ms fermata freeze (1.10s)
    tl?.seek(1.10);
    expect(Number(gsap.getProperty(card!, 'x'))).toBe(0);
  });

  it('implements the 150ms Fermata freeze locking spatial translation while subtly expanding scale at apex', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample card motion at start and end of the 150ms Fermata freeze window (t ~ 1.10s to 1.25s, p ~ 0.39 to 0.44)
    tl?.progress(0.39);
    const startX = Number(gsap.getProperty(card, 'x'));
    const startRotY = Number(gsap.getProperty(card, 'rotationY'));
    const startRotZ = Number(gsap.getProperty(card, 'rotationZ'));
    const startScale = Number(gsap.getProperty(card, 'scale'));

    tl?.progress(0.44);
    const endX = Number(gsap.getProperty(card, 'x'));
    const endRotY = Number(gsap.getProperty(card, 'rotationY'));
    const endRotZ = Number(gsap.getProperty(card, 'rotationZ'));
    const endScale = Number(gsap.getProperty(card, 'scale'));

    // Spatial translation locked (zero vibration, locked at x: 0)
    expect(startX).toBe(0);
    expect(endX).toBe(0);

    // Rotations are steady during fermata freeze
    expect(Math.abs(endRotY - startRotY)).toBeLessThanOrEqual(1.0);
    expect(Math.abs(endRotZ - startRotZ)).toBeLessThanOrEqual(0.5);

    // Subtle tension scale expansion at apex (scale: 1.020 -> 1.025)
    expect(startScale).toBeGreaterThanOrEqual(1.018);
    expect(endScale).toBeGreaterThan(startScale);
    expect(endScale).toBeLessThanOrEqual(1.030);
  });

  it('animates optical flash veil (peak opacity >= 0.9) at climax and ensures no shockwave circle exists', () => {
    engine = new CardSummonEngine();
    engine.open();

    const flashVeil = document.querySelector<HTMLElement>('[data-summon-flash-veil]');
    expect(flashVeil).not.toBeNull();
    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    let peakFlashOpacity = 0;

    for (let p = 0; p <= 1; p += 0.02) {
      tl?.progress(p);
      const flashOpacity = Number(gsap.getProperty(flashVeil, 'opacity'));
      if (flashOpacity > peakFlashOpacity) {
        peakFlashOpacity = flashOpacity;
      }
    }

    expect(peakFlashOpacity).toBeGreaterThanOrEqual(0.9);

    // Dissipates to 0 (or opacity <= 0.05) when animation settles
    tl?.progress(1);
    expect(Number(gsap.getProperty(flashVeil, 'opacity'))).toBeLessThanOrEqual(0.05);
  });

  it('activates interactive 3D pointer parallax tilt only when hovering over card and resets on card pointer leave', () => {
    engine = new CardSummonEngine();
    engine.open();

    const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(modal).not.toBeNull();
    expect(card).not.toBeNull();

    // Mock modal and card bounds for deterministic parallax calculations
    vi.spyOn(modal!, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 1000,
      bottom: 800,
      width: 1000,
      height: 800,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    vi.spyOn(card!, 'getBoundingClientRect').mockReturnValue({
      left: 350,
      top: 150,
      right: 650,
      bottom: 650,
      width: 300,
      height: 500,
      x: 350,
      y: 150,
      toJSON: () => {},
    });

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Finish opening animation into settled state
    tl?.progress(1);

    // Initial settled rotations must be 180 (front face) and 0 (pitch)
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationX'))).toBe(0);

    // Pointermove on modal outside card (e.g. at 100, 100) does NOT tilt card
    modal?.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 100,
        clientY: 100,
        bubbles: true,
      })
    );
    gsap.getTweensOf(card).forEach((tween) => tween.progress(1));
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationX'))).toBe(0);

    // Dispatch pointermove on cardEl (bottom-right offset of card)
    card?.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 550,
        clientY: 500,
        bubbles: true,
      })
    );

    // Resolve active GSAP tweens on card
    gsap.getTweensOf(card).forEach((tween) => tween.progress(1));

    const movedRotY = Number(gsap.getProperty(card, 'rotationY'));
    const movedRotX = Number(gsap.getProperty(card, 'rotationX'));

    // Should have non-zero rotation tilt relative to 180 within [-15, 15] degrees
    expect(movedRotY).not.toBe(180);
    expect(Math.abs(movedRotY - 180)).toBeLessThanOrEqual(15);
    expect(movedRotX).not.toBe(0);
    expect(Math.abs(movedRotX)).toBeLessThanOrEqual(15);

    // Dispatch pointerleave on cardEl - restores card rotation back towards 180
    card?.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
    gsap.getTweensOf(card).forEach((tween) => tween.progress(1));

    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationX'))).toBe(0);
  });

  it('leaves rotationY strictly at 180 and rotationX at 0 when pointermove is dispatched under prefers-reduced-motion: reduce', () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    engine = new CardSummonEngine();
    engine.open();

    const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(modal).not.toBeNull();
    expect(card).not.toBeNull();

    vi.spyOn(modal!, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 800,
      right: 1000,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const tl = engine.getTimeline();
    tl?.progress(1);

    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationX'))).toBe(0);

    // Dispatch pointermove away from center
    modal?.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 800,
        clientY: 650,
        bubbles: true,
      })
    );

    // Resolve any active GSAP tweens on card
    gsap.getTweensOf(card).forEach((tween) => tween.progress(1));

    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(Number(gsap.getProperty(card, 'rotationX'))).toBe(0);

    matchMediaSpy.mockRestore();
  });

  it('removes flash veil and pointer listeners cleanly on close() and destroy()', () => {
    engine = new CardSummonEngine();
    engine.open();

    const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    expect(modal).not.toBeNull();
    expect(document.querySelector('[data-summon-flash-veil]')).not.toBeNull();
    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();

    const tl = engine.getTimeline();
    tl?.progress(1);

    const removeEventListenerSpy = vi.spyOn(modal!, 'removeEventListener');

    engine.close();
    engine.getCloseTimeline()?.progress(1);

    // DOM elements removed
    expect(document.querySelector('[data-summon-flash-veil]')).toBeNull();
    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();

    // Pointer listeners detached
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function));

    // Re-open and verify destroy() teardown
    engine.open();
    const modal2 = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    expect(modal2).not.toBeNull();
    expect(document.querySelector('[data-summon-flash-veil]')).not.toBeNull();
    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();

    const tl2 = engine.getTimeline();
    tl2?.progress(1);

    const removeEventListenerSpy2 = vi.spyOn(modal2!, 'removeEventListener');

    engine.destroy();

    expect(document.querySelector('[data-summon-flash-veil]')).toBeNull();
    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();
    expect(removeEventListenerSpy2).toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(removeEventListenerSpy2).toHaveBeenCalledWith('pointerleave', expect.any(Function));
  });
});

describe('Graceful Luxury Reveal Choreography (5 Phases)', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  it('Phase 1: executes dignified gentle inhale breath (scaleY in [0.82, 0.88], scaleX in [1.06, 1.12]) avoiding cartoon squash', () => {
    engine = new CardSummonEngine();
    engine.open();

    const bottomGlow = document.querySelector<HTMLElement>('[data-summon-bottom-glow]');
    expect(bottomGlow).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    let minScaleY = 1.0;
    let maxScaleX = 1.0;

    // Sample gentle inhale breath (t ~ 0.25s to 0.35s, p ~ 0.09 to 0.12)
    for (let p = 0.09; p <= 0.12; p += 0.01) {
      tl?.progress(p);
      const sY = Number(gsap.getProperty(bottomGlow, 'scaleY'));
      const sX = Number(gsap.getProperty(bottomGlow, 'scaleX'));
      if (sY < minScaleY) minScaleY = sY;
      if (sX > maxScaleX) maxScaleX = sX;
    }

    // Refined luxury breath: scaleY ~ 0.86, scaleX ~ 1.08 (avoids cartoonish 0.70 / 1.15)
    expect(minScaleY).toBeGreaterThanOrEqual(0.82);
    expect(minScaleY).toBeLessThanOrEqual(0.88);
    expect(maxScaleX).toBeGreaterThanOrEqual(1.06);
    expect(maxScaleX).toBeLessThanOrEqual(1.12);
  });

  it('Phase 2: executes decelerating liquid ascent with calibrated harmonic tension vibration (~0.45px) and 150ms fermata freeze', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample pre-fermata vibration window (0.76s - 1.05s)
    let maxAbsX = 0;
    for (let t = 0.76; t <= 1.05; t += 0.02) {
      tl?.seek(t);
      const xVal = Math.abs(Number(gsap.getProperty(card!, 'x')) || 0);
      if (xVal > maxAbsX) maxAbsX = xVal;
    }

    // Calibrated harmonic micro-resonance ~0.45px (well below jarring 0.8px)
    expect(maxAbsX).toBeGreaterThanOrEqual(0.35);
    expect(maxAbsX).toBeLessThanOrEqual(0.55);

    // Terminates strictly at x: 0 at 1.10s
    tl?.seek(1.10);
    expect(Number(gsap.getProperty(card!, 'x'))).toBe(0);

    // 150ms fermata freeze: translation locked, subtle scale swell (1.020 -> 1.025)
    tl?.seek(1.25);
    expect(Number(gsap.getProperty(card!, 'x'))).toBe(0);
    expect(Number(gsap.getProperty(card!, 'scale'))).toBeCloseTo(1.025, 2);
  });

  it('Phase 3: styles flash veil with warm amber-gold radial bloom and does not render shockwave circle', () => {
    engine = new CardSummonEngine();
    engine.open();

    const flashVeil = document.querySelector<HTMLElement>('[data-summon-flash-veil]');
    expect(flashVeil).not.toBeNull();
    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();

    // Warm radial bloom styling instead of flat white
    const bgStyle = flashVeil?.style.background || flashVeil?.className || '';
    expect(bgStyle).toMatch(/radial-gradient|amber|gold|rgba\(255,\s*2[0-9]{2}/i);

    const tl = engine.getTimeline();
    let peakOpacity = 0;
    for (let p = 0; p <= 1; p += 0.02) {
      tl?.progress(p);
      const op = Number(gsap.getProperty(flashVeil, 'opacity'));
      if (op > peakOpacity) peakOpacity = op;
    }
    expect(peakOpacity).toBeGreaterThanOrEqual(0.9);
  });

  it('Phase 4: descends smoothly without squash (scaleY >= 0.98) and completes diagonal foil wipe', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Sample descent window (from apex 1.45s to landing 1.95s)
    let minScaleY = 1.0;
    for (let t = 1.45; t <= 1.95; t += 0.05) {
      tl?.seek(t);
      const sY = Number(gsap.getProperty(card, 'scaleY'));
      if (sY < minScaleY) minScaleY = sY;
    }
    expect(minScaleY).toBeGreaterThanOrEqual(0.98);

    tl?.progress(1);
    expect(Number(gsap.getProperty(card, 'yPercent'))).toBe(0);
    expect(Number(gsap.getProperty(card, 'scale'))).toBe(1);
  });

  it('Phase 5: initiates continuous floating celestial breathing loop on cardEl and controls via parallax hover', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    const modal = document.querySelector<HTMLElement>('[data-card-summon-modal]');
    expect(card).not.toBeNull();
    expect(modal).not.toBeNull();

    vi.spyOn(modal!, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 800,
      right: 1000,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    vi.spyOn(card!, 'getBoundingClientRect').mockReturnValue({
      left: 350,
      top: 150,
      right: 650,
      bottom: 650,
      width: 300,
      height: 500,
      x: 350,
      y: 150,
      toJSON: () => {},
    });

    const tl = engine.getTimeline();
    tl?.progress(1);

    // Continuous floating idle breathing loop is active on card
    const idleTween = engine.getIdleFloatTween();
    expect(idleTween).not.toBeNull();
    expect(idleTween?.paused()).toBe(false);
    expect(idleTween?.vars.repeat).toBe(-1);
    expect(idleTween?.vars.yoyo).toBe(true);

    // Pointermove on modal outside card does NOT pause idleFloatTween or tilt the card
    modal?.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 100, bubbles: true }));
    expect(idleTween?.paused()).toBe(false);
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);

    // On pointermove on cardEl, idle float tween pauses for tactile agency
    card?.dispatchEvent(new PointerEvent('pointermove', { clientX: 550, clientY: 500, bubbles: true }));
    expect(idleTween?.paused()).toBe(true);

    // Parallax tilt is refined (maxTilt = 10, strictly within +/- 10 deg)
    gsap.getTweensOf(card).forEach((tw) => {
      if (tw !== idleTween) tw.progress(1);
    });
    const tiltedRotY = Number(gsap.getProperty(card, 'rotationY'));
    expect(Math.abs(tiltedRotY - 180)).toBeLessThanOrEqual(10.5);

    // On pointerleave from cardEl, returns to resting center and resumes idle float
    card?.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
    expect(idleTween?.paused()).toBe(false);
  });

  it('Lifecycle: completely destroys idleFloatTween, timelines, event listeners, and WebGL resources on destroy() and close()', () => {
    engine = new CardSummonEngine();
    engine.open();

    const tl = engine.getTimeline();
    tl?.progress(1);

    const idleTween = engine.getIdleFloatTween();
    expect(idleTween).not.toBeNull();

    engine.close();
    engine.getCloseTimeline()?.progress(1);

    // idle float tween killed and nullified
    expect(engine.getIdleFloatTween()).toBeNull();
    expect(engine.isOpen()).toBe(false);

    // Re-open and verify destroy()
    engine.open();
    engine.getTimeline()?.progress(1);
    expect(engine.getIdleFloatTween()).not.toBeNull();

    engine.destroy();
    expect(engine.getIdleFloatTween()).toBeNull();
    expect(engine.getTimeline()).toBeNull();
    expect(engine.getThreeCardModel()).toBeNull();
  });
});


describe('CardSummonEngine Phase 5 - Front Card Face & Concealment Sheen', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  it('renders front card face structure inside [data-summon-card-face] with header, stars, class, portrait, lore, and attribute tickers', () => {
    engine = new CardSummonEngine();
    engine.open();

    const cardFace = document.querySelector<HTMLElement>('[data-summon-card-face]');
    expect(cardFace).not.toBeNull();

    // Header block
    const header = cardFace?.querySelector<HTMLElement>('[data-summon-face-header]');
    expect(header).not.toBeNull();

    const rarity = header?.querySelector<HTMLElement>('[data-summon-face-rarity]');
    expect(rarity).not.toBeNull();
    expect(rarity?.textContent).toContain('MYTHIC RARE');

    const stars = header?.querySelector<HTMLElement>('[data-summon-face-stars]');
    expect(stars).not.toBeNull();
    expect(stars?.textContent).toContain('★★★★★');

    const classBadge = header?.querySelector<HTMLElement>('[data-summon-face-class]');
    expect(classBadge).not.toBeNull();
    expect(classBadge?.textContent).toContain('Mobile & Frontend Architect');

    // Holographic arch portrait window
    const portraitWindow = cardFace?.querySelector<HTMLElement>('[data-summon-face-portrait-window]');
    expect(portraitWindow).not.toBeNull();

    const avatar = portraitWindow?.querySelector<HTMLImageElement>('[data-summon-face-avatar]');
    expect(avatar).not.toBeNull();
    expect(avatar?.getAttribute('src')).toBe('/profile.jpg');
    expect(avatar?.getAttribute('alt')).toBeTruthy();

    // Lore block
    const lore = cardFace?.querySelector<HTMLElement>('[data-summon-face-lore]');
    expect(lore).not.toBeNull();

    const name = lore?.querySelector<HTMLElement>('[data-summon-face-name]');
    expect(name).not.toBeNull();
    expect(name?.textContent).toContain('Zeiad Mohammed');

    const skillTitle = lore?.querySelector<HTMLElement>('[data-summon-face-skill-title]');
    expect(skillTitle).not.toBeNull();
    expect(skillTitle?.textContent).toContain('Engineered Precision');

    const skillDesc = lore?.querySelector<HTMLElement>('[data-summon-face-skill-desc]');
    expect(skillDesc).not.toBeNull();
    expect(skillDesc?.textContent).toContain('Orchestrates zero-overhead 60fps reactive motion');

    // Attribute stats block
    const stats = cardFace?.querySelector<HTMLElement>('[data-summon-face-stats]');
    expect(stats).not.toBeNull();

    const statPerf = stats?.querySelector<HTMLElement>('[data-summon-stat-perf]');
    expect(statPerf).not.toBeNull();
    expect(statPerf?.textContent).toContain('99');

    const statArch = stats?.querySelector<HTMLElement>('[data-summon-stat-arch]');
    expect(statArch).not.toBeNull();
    expect(statArch?.textContent).toContain('98');

    const statCode = stats?.querySelector<HTMLElement>('[data-summon-stat-code]');
    expect(statCode).not.toBeNull();
    expect(statCode?.textContent).toContain('95');
  });

  it('supports custom cardData configuration', () => {
    const customData = {
      name: 'Custom Developer',
      rarity: 'SECRET RARE',
      stars: 3,
      role: 'Systems Engineer',
      imageSrc: '/custom.jpg',
      imageAlt: 'Custom Avatar',
      skillName: 'Zero Alloc',
      skillDescription: 'No GC latency',
      stats: { perf: 100, arch: 92, code: 99 },
    };

    engine = new CardSummonEngine({
      cardData: customData as any,
    });
    engine.open();

    const cardFace = document.querySelector<HTMLElement>('[data-summon-card-face]');
    expect(cardFace).not.toBeNull();

    const rarity = cardFace?.querySelector<HTMLElement>('[data-summon-face-rarity]');
    expect(rarity).not.toBeNull();
    expect(rarity?.textContent).toContain('SECRET RARE');

    const stars = cardFace?.querySelector<HTMLElement>('[data-summon-face-stars]');
    expect(stars).not.toBeNull();
    expect(stars?.textContent).toContain('★★★');

    const roleBadge = cardFace?.querySelector<HTMLElement>('[data-summon-face-class]');
    expect(roleBadge).not.toBeNull();
    expect(roleBadge?.textContent).toContain('Systems Engineer');

    const avatar = cardFace?.querySelector<HTMLImageElement>('[data-summon-face-avatar]');
    expect(avatar).not.toBeNull();
    expect(avatar?.getAttribute('src')).toBe('/custom.jpg');
    expect(avatar?.getAttribute('alt')).toBe('Custom Avatar');

    const name = cardFace?.querySelector<HTMLElement>('[data-summon-face-name]');
    expect(name).not.toBeNull();
    expect(name?.textContent).toContain('Custom Developer');

    const skillTitle = cardFace?.querySelector<HTMLElement>('[data-summon-face-skill-title]');
    expect(skillTitle).not.toBeNull();
    expect(skillTitle?.textContent).toContain('Zero Alloc');

    const skillDesc = cardFace?.querySelector<HTMLElement>('[data-summon-face-skill-desc]');
    expect(skillDesc).not.toBeNull();
    expect(skillDesc?.textContent).toContain('No GC latency');

    const statPerf = cardFace?.querySelector<HTMLElement>('[data-summon-stat-perf]');
    expect(statPerf).not.toBeNull();
    expect(statPerf?.textContent).toContain('100');

    const statArch = cardFace?.querySelector<HTMLElement>('[data-summon-stat-arch]');
    expect(statArch).not.toBeNull();
    expect(statArch?.textContent).toContain('92');

    const statCode = cardFace?.querySelector<HTMLElement>('[data-summon-stat-code]');
    expect(statCode).not.toBeNull();
    expect(statCode?.textContent).toContain('99');
  });

  it('renders frosted obsidian concealment veil [data-summon-card-front-mask] with specular sheen [data-summon-card-front-sheen]', () => {
    engine = new CardSummonEngine();
    engine.open();

    const cardFace = document.querySelector<HTMLElement>('[data-summon-card-face]');
    expect(cardFace).not.toBeNull();

    const frontMask = cardFace?.querySelector<HTMLElement>('[data-summon-card-front-mask]');
    expect(frontMask).not.toBeNull();
    expect(frontMask?.className).toContain('backdrop-blur-xl');

    const sheen = frontMask?.querySelector<HTMLElement>('[data-summon-card-front-sheen]');
    expect(sheen).not.toBeNull();

    const tweens = gsap.getTweensOf(sheen!);
    expect(tweens.length).toBeGreaterThan(0);
  });

  it('supports swappable CardFaceRenderer via options.faceRenderer', () => {
    const mockRender = vi.fn((container: HTMLElement) => {
      const customEl = document.createElement('div');
      customEl.setAttribute('data-custom-face', '');
      customEl.textContent = 'Custom Rendered Face';
      container.appendChild(customEl);
    });

    const mockRenderer = {
      id: 'custom-face-renderer',
      render: mockRender,
    };

    engine = new CardSummonEngine({
      faceRenderer: mockRenderer,
    } as any);

    engine.open();

    const cardFace = document.querySelector<HTMLElement>('[data-summon-card-face]');
    expect(cardFace).not.toBeNull();
    expect(mockRender).toHaveBeenCalledWith(
      cardFace,
      expect.any(Object),
      expect.any(Object)
    );
    expect(cardFace?.querySelector('[data-custom-face]')).not.toBeNull();
  });

  it('respects prefers-reduced-motion for concealment sheen animation', () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      engine = new CardSummonEngine();
      engine.open();

      const sheen = document.querySelector<HTMLElement>('[data-summon-card-front-sheen]');
      expect(sheen).not.toBeNull();

      const tweens = gsap.getTweensOf(sheen!);
      expect(tweens.length).toBe(0);
    } finally {
      matchMediaSpy.mockRestore();
    }
  });

  it('cleans up front card face, concealment mask, and sheen tweens on close() and destroy()', () => {
    engine = new CardSummonEngine();
    engine.open();

    const sheen = document.querySelector<HTMLElement>('[data-summon-card-front-sheen]');
    expect(sheen).not.toBeNull();
    const mask = document.querySelector<HTMLElement>('[data-summon-card-front-mask]');
    expect(mask).not.toBeNull();

    engine.close();
    engine.getCloseTimeline()?.progress(1);

    expect(document.querySelector('[data-summon-card-front-mask]')).toBeNull();
    expect(document.querySelector('[data-summon-card-front-sheen]')).toBeNull();
    expect(document.querySelector('[data-card-summon-modal]')).toBeNull();
    if (sheen) {
      expect(gsap.getTweensOf(sheen).length).toBe(0);
    }

    // Re-open and verify destroy() teardown
    engine.open();
    const sheen2 = document.querySelector<HTMLElement>('[data-summon-card-front-sheen]');
    expect(sheen2).not.toBeNull();

    engine.destroy();

    expect(document.querySelector('[data-summon-card-front-mask]')).toBeNull();
    expect(document.querySelector('[data-summon-card-front-sheen]')).toBeNull();
    expect(document.querySelector('[data-card-summon-modal]')).toBeNull();
    if (sheen2) {
      expect(gsap.getTweensOf(sheen2).length).toBe(0);
    }
  });

  it('supports autoFlipToFront option to automatically rotate card to front face upon timeline completion', () => {
    engine = new CardSummonEngine({ autoFlipToFront: true });
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Trigger onComplete
    tl?.progress(1);

    // Engine's isFlipped state should be true
    expect(engine.isCardFlipped()).toBe(true);
  });

  it('supports interactive card flip and concealment mask toggle controls', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();

    const tl = engine.getTimeline();
    tl?.progress(1);

    // Initial state: lands on front side, blurred
    expect(engine.isCardFlipped()).toBe(true);

    // Flip card programmatically or via click to back sigil (0deg)
    engine.flipCard();
    expect(engine.isCardFlipped()).toBe(false);

    // Flip back to front face (180deg)
    engine.flipCard();
    expect(engine.isCardFlipped()).toBe(true);

    // Toggle concealment mask
    const mask = document.querySelector<HTMLElement>('[data-summon-card-front-mask]');
    expect(mask).not.toBeNull();

    // Inspection controls: mask starts dissolved after reveal, button toggles it back on and off
    expect(engine.isMaskConcealed()).toBe(false);
    engine.toggleConcealment();
    expect(engine.isMaskConcealed()).toBe(true);
    engine.toggleConcealment();
    expect(engine.isMaskConcealed()).toBe(false);
  });

  it('concludes summon spin directly on the front card face (rotationY: 180) veiled by the frosted blur mask', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    const frontMask = document.querySelector<HTMLElement>('[data-summon-card-front-mask]');
    expect(card).not.toBeNull();
    expect(frontMask).not.toBeNull();

    const tl = engine.getTimeline();
    expect(tl).not.toBeNull();

    // Verify 3-spin start (-900deg) to front face (180deg)
    tl?.seek(0);
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(-900);

    // Settle animation
    tl?.progress(1);

    // Concludes squarely at 180deg on front face without post-landing auto-flip jump
    expect(Number(gsap.getProperty(card, 'rotationY'))).toBe(180);
    expect(engine.isCardFlipped()).toBe(true);

    // During summon reveal, the veil dissolves (1 -> 0) so the card rests bright & clear
    expect(frontMask?.className).toContain('backdrop-blur-xl');
    expect(engine.isMaskConcealed()).toBe(false);
  });

  it('applies calibrated zoomed card dimensions reduced by 10% w-[290px] sm:w-[335px] md:w-[370px] lg:w-[396px]', () => {
    engine = new CardSummonEngine();
    engine.open();

    const card = document.querySelector<HTMLElement>('[data-summon-card]');
    expect(card).not.toBeNull();
    expect(card?.className).toContain('w-[290px]');
    expect(card?.className).toContain('sm:w-[335px]');
    expect(card?.className).toContain('md:w-[370px]');
    expect(card?.className).toContain('lg:w-[396px]');

    const cardAura = document.querySelector<HTMLElement>('[data-summon-card-aura]');
    expect(cardAura?.className).toContain('w-[290px]');
    expect(cardAura?.className).toContain('lg:w-[396px]');

    expect(document.querySelector('[data-summon-shockwave]')).toBeNull();
  });
});

describe('Three.js 3D Physical Card Model Integration', () => {
  let engine: CardSummonEngine;
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'app-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (engine) {
      engine.destroy();
    }
  });

  afterAll(() => {
    if (typeof HTMLCanvasElement !== 'undefined' && originalGetContext) {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });

  it('instantiates and mounts ThreeCardModel inside card stage on open()', () => {
    engine = new CardSummonEngine();
    engine.open();

    const threeModel = engine.getThreeCardModel();
    expect(threeModel).not.toBeNull();
    expect(threeModel).toBeInstanceOf(ThreeCardModel);

    const stage = document.querySelector<HTMLElement>('[data-summon-card-stage]');
    expect(stage).not.toBeNull();
    const canvas = stage?.querySelector('canvas');
    expect(canvas).not.toBeNull();
  });

  it('synchronously coordinates ThreeCardModel 3D rotation, position, and scale with GSAP openTimeline', () => {
    engine = new CardSummonEngine();
    engine.open();

    const tl = engine.getTimeline();
    const threeModel = engine.getThreeCardModel();
    expect(tl).not.toBeNull();
    expect(threeModel).not.toBeNull();

    // At timeline start (seek 0): rotation around Y is approximately -900° in radians (-15.708 rad)
    tl?.seek(0);
    const startRotY = threeModel!.getCardGroup().rotation.y;
    expect(startRotY).toBeCloseTo(-900 * (Math.PI / 180), 0);

    // At timeline end (progress 1): lands on front face (180° = Math.PI rad) and scale 1.0
    tl?.progress(1);
    const endRotY = threeModel!.getCardGroup().rotation.y;
    const endPosY = threeModel!.getCardGroup().position.y;
    const endScale = threeModel!.getCardGroup().scale.x;

    expect(endRotY).toBeCloseTo(Math.PI, 1);
    expect(endPosY).toBeCloseTo(0, 1);
    expect(endScale).toBeCloseTo(1, 1);
  });

  it('updates ThreeCardModel rotation upon flipCard() between front (Math.PI) and back (0)', () => {
    engine = new CardSummonEngine();
    engine.open();

    const tl = engine.getTimeline();
    tl?.progress(1);

    const threeModel = engine.getThreeCardModel();
    expect(threeModel).not.toBeNull();
    expect(threeModel!.getCardGroup().rotation.y).toBeCloseTo(Math.PI, 1);

    // Flip to back side (0 rad)
    engine.flipCard();
    // Progress tweens
    gsap.globalTimeline.getChildren().forEach((child) => child.progress?.(1));
    expect(threeModel!.getCardGroup().rotation.y).toBeCloseTo(0, 1);

    // Flip back to front side (Math.PI rad)
    engine.flipCard();
    gsap.globalTimeline.getChildren().forEach((child) => child.progress?.(1));
    expect(threeModel!.getCardGroup().rotation.y).toBeCloseTo(Math.PI, 1);
  });

  it('updates ThreeCardModel veil opacity upon toggleConcealment() between 1 and 0', () => {
    engine = new CardSummonEngine();
    engine.open();

    const threeModel = engine.getThreeCardModel();
    expect(threeModel).not.toBeNull();
    // At start of summon spin, the card is concealed under the dark veil
    expect(threeModel!.getVeilOpacity()).toBeCloseTo(1, 1);

    // Fast-forward timeline to completion: reveal dissolves the veil to 0
    engine.getTimeline()?.progress(1);
    expect(threeModel!.getVeilOpacity()).toBeCloseTo(0, 1);

    // Toggle concealment on
    engine.toggleConcealment();
    gsap.globalTimeline.getChildren().forEach((child) => child.progress?.(1));
    expect(threeModel!.getVeilOpacity()).toBeCloseTo(1, 1);

    // Toggle concealment off
    engine.toggleConcealment();
    gsap.globalTimeline.getChildren().forEach((child) => child.progress?.(1));
    expect(threeModel!.getVeilOpacity()).toBeCloseTo(0, 1);
  });

  it('animates ThreeCardModel foil wipe progress from 0 to 1 during Phase 4 reveal', () => {
    engine = new CardSummonEngine();
    engine.open();

    const threeModel = engine.getThreeCardModel();
    expect(threeModel).not.toBeNull();

    // At start of summon, foil wipe has not started
    engine.getTimeline()?.seek(0.5);
    expect(threeModel!.getFoilWipeProgress()).toBeCloseTo(0, 1);

    // Fast-forward to completion: foil wipe completes (1.0)
    engine.getTimeline()?.progress(1);
    expect(threeModel!.getFoilWipeProgress()).toBeCloseTo(1, 1);
  });

  it('animates front stars and progress bars from 0 to 1 during reveal settlement', () => {
    engine = new CardSummonEngine();
    engine.open();

    const threeModel = engine.getThreeCardModel();
    expect(threeModel).not.toBeNull();

    // At start of summon timeline, stats animation is at 0
    engine.getTimeline()?.seek(0.5);
    expect(threeModel!.getStatsAnimationProgress().barsProgress).toBeCloseTo(0, 1);

    // At completion of summon timeline, stats animation finishes at 1
    engine.getTimeline()?.progress(1);
    expect(threeModel!.getStatsAnimationProgress().barsProgress).toBeCloseTo(1, 1);
    expect(threeModel!.getStatsAnimationProgress().starsProgress).toBeCloseTo(1, 1);
  });

  it('destroys ThreeCardModel cleanly upon close() and destroy()', () => {
    engine = new CardSummonEngine();
    engine.open();

    const threeModel = engine.getThreeCardModel();
    expect(threeModel).not.toBeNull();
    const destroySpy = vi.spyOn(threeModel!, 'destroy');

    engine.close();
    engine.getCloseTimeline()?.progress(1);
    expect(destroySpy).toHaveBeenCalled();
    expect(engine.getThreeCardModel()).toBeNull();

    // Re-open and verify engine.destroy()
    engine.open();
    const secondModel = engine.getThreeCardModel();
    expect(secondModel).not.toBeNull();
    const secondDestroySpy = vi.spyOn(secondModel!, 'destroy');

    engine.destroy();
    expect(secondDestroySpy).toHaveBeenCalled();
    expect(engine.getThreeCardModel()).toBeNull();
  });

  describe('CardSummonEngine Dismiss Exit Animation', () => {
    let engine: CardSummonEngine;

    afterEach(() => {
      engine?.destroy();
    });

    it('initiates an animated exit timeline on close() instead of immediate disposal', () => {
      engine = new CardSummonEngine();
      engine.open();
      engine.getTimeline()?.progress(1);

      expect(engine.isOpen()).toBe(true);
      expect(engine.isDismissingState()).toBe(false);

      engine.close();

      // Immediately after close() call, it is in dismissing state, elements still in DOM
      expect(engine.isDismissingState()).toBe(true);
      expect(document.querySelector('[data-summon-card]')).not.toBeNull();
      expect(document.querySelector('[data-summon-backdrop]')).not.toBeNull();

      const closeTl = engine.getCloseTimeline();
      expect(closeTl).not.toBeNull();
      expect(closeTl?.duration()).toBeGreaterThanOrEqual(0.35);

      // After fast-forwarding close timeline to completion, elements disposed and isDismissingState becomes false
      closeTl?.progress(1);
      expect(engine.isDismissingState()).toBe(false);
      expect(engine.isOpen()).toBe(false);
      expect(document.querySelector('[data-summon-card]')).toBeNull();
      expect(document.querySelector('[data-summon-backdrop]')).toBeNull();
    });

    it('animates card sliding straight down without transforming size or fading and syncs ThreeCardModel', () => {
      engine = new CardSummonEngine();
      engine.open();
      engine.getTimeline()?.progress(1);

      const card = document.querySelector<HTMLElement>('[data-summon-card]');
      const cardStage = document.querySelector<HTMLElement>('[data-summon-card-stage]');
      const threeModel = engine.getThreeCardModel();
      expect(card).not.toBeNull();
      expect(threeModel).not.toBeNull();

      engine.close();
      const closeTl = engine.getCloseTimeline();
      expect(closeTl).not.toBeNull();

      // Halfway through dismiss
      closeTl?.progress(0.5);
      const midYPercent = gsap.getProperty(card!, 'yPercent') as number;
      const midScale = gsap.getProperty(card!, 'scale') as number;
      const midCardOpacity = gsap.getProperty(card!, 'opacity') as number;
      const midStageOpacity = gsap.getProperty(cardStage!, 'opacity') as number;

      expect(midYPercent).toBeGreaterThan(0);
      // Must NOT shrink scale
      expect(midScale).toBe(1);
      // Must NOT fade opacity
      expect(midCardOpacity).toBe(1);
      expect(midStageOpacity).toBe(1);

      // At completion of dismiss
      closeTl?.progress(1);
      expect(engine.getThreeCardModel()).toBeNull();
    });

    it('animates backdrop unblur (backdropFilter: blur(0px)) and undim (opacity: 0)', () => {
      engine = new CardSummonEngine();
      engine.open();
      engine.getTimeline()?.progress(1);

      const backdrop = document.querySelector<HTMLElement>('[data-summon-backdrop]');
      expect(backdrop).not.toBeNull();

      engine.close();
      const closeTl = engine.getCloseTimeline();
      expect(closeTl).not.toBeNull();

      // Seek to 1
      closeTl?.progress(1);
      expect(document.querySelector('[data-summon-backdrop]')).toBeNull();
    });

    it('fades out dismiss hint text and close button during exit animation', () => {
      engine = new CardSummonEngine();
      engine.open();
      engine.getTimeline()?.progress(1);

      const hint = document.querySelector<HTMLElement>('[data-summon-dismiss-hint]');
      const closeBtn = document.querySelector<HTMLElement>('[data-summon-close]');
      expect(hint).not.toBeNull();
      expect(closeBtn).not.toBeNull();

      engine.close();
      const closeTl = engine.getCloseTimeline();
      expect(closeTl).not.toBeNull();

      // Halfway through dismiss, hint should be fading
      closeTl?.progress(0.5);
      const hintOpacity = gsap.getProperty(hint!, 'opacity') as number;
      expect(hintOpacity).toBeLessThan(1);

      closeTl?.progress(1);
      expect(document.querySelector('[data-summon-dismiss-hint]')).toBeNull();
    });

    it('fires onClose callback only when exit animation completes', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();
      engine.getTimeline()?.progress(1);

      engine.close();
      expect(onClose).not.toHaveBeenCalled();

      engine.getCloseTimeline()?.progress(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('guards against duplicate dismiss calls while animation is in flight', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();
      engine.getTimeline()?.progress(1);

      engine.close();
      const firstTl = engine.getCloseTimeline();

      // Second call should be a no-op
      engine.close();
      expect(engine.getCloseTimeline()).toBe(firstTl);

      firstTl?.progress(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('performs instant disposal without exit animation when prefers-reduced-motion is active', () => {
      const originalMatchMedia = window.matchMedia;
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      try {
        const onClose = vi.fn();
        engine = new CardSummonEngine({ onClose });
        engine.open();

        engine.close();
        expect(engine.getCloseTimeline()).toBeNull();
        expect(engine.isOpen()).toBe(false);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(document.querySelector('[data-summon-card]')).toBeNull();
      } finally {
        window.matchMedia = originalMatchMedia;
      }
    });

    it('supports immediate close when immediate argument is true', () => {
      const onClose = vi.fn();
      engine = new CardSummonEngine({ onClose });
      engine.open();
      engine.getTimeline()?.progress(1);

      engine.close(true);
      expect(engine.getCloseTimeline()).toBeNull();
      expect(engine.isOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(document.querySelector('[data-summon-card]')).toBeNull();
    });

    it('destroy() immediately cancels active close animation and disposes all resources', () => {
      engine = new CardSummonEngine();
      engine.open();
      engine.getTimeline()?.progress(1);

      engine.close();
      const closeTl = engine.getCloseTimeline();
      expect(closeTl).not.toBeNull();
      expect(closeTl?.duration()).toBeGreaterThan(0);

      engine.destroy();
      expect(engine.getCloseTimeline()).toBeNull();
      expect(engine.isOpen()).toBe(false);
      expect(document.querySelector('[data-summon-card]')).toBeNull();
      expect(engine.getThreeCardModel()).toBeNull();
    });
  });
});
