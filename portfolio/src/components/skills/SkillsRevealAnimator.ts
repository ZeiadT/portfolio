import { gsap } from 'gsap';

export const SKILLS_REVEAL_TIMINGS = {
  matrixMaxCascade: 0.55,
  maxStaggerStep: 0.06,
  categoryStaggerStep: 0.08,
  cardDuration: 0.55,
  sinkDuration: 0.2,
  reducedMotionDuration: 0.35,
  reducedSinkDuration: 0.14,
  initialY: 22,
  initialScale: 0.96,
  initialBlur: 10,
  sinkY: 12,
  sinkScale: 0.97,
  sinkBlur: 6,
} as const;

export interface SkillsRevealOptions {
  staggerStep?: number;
  reducedMotion?: boolean;
  rng?: () => number;
}

export interface SkillsSinkOptions {
  reducedMotion?: boolean;
}

/**
 * Fisher-Yates shuffled index order for randomized ocean-surface stagger timing
 * while keeping DOM / CSS grid positions permanently fixed.
 */
export function generateRandomStaggerOrder(
  length: number,
  rng: () => number = Math.random
): number[] {
  if (!Number.isFinite(length) || length <= 0) return [];
  const count = Math.floor(length);
  if (count <= 0) return [];
  if (count === 1) return [0];

  const order = Array.from({ length: count }, (_, idx) => idx);
  for (let i = count - 1; i > 0; i--) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.9999999999999999, Math.max(0, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * Adaptive stagger step keeping total reveal inside a predictable time budget.
 */
export function computeAdaptiveStaggerStep(
  count: number,
  maxStep: number = SKILLS_REVEAL_TIMINGS.maxStaggerStep,
  maxCascade: number = SKILLS_REVEAL_TIMINGS.matrixMaxCascade
): number {
  if (!Number.isFinite(count) || count <= 1) return 0;
  return Math.min(maxStep, maxCascade / count);
}

/**
 * Ocean-surface GSAP reveal/sink animator.
 * Always clears inline transform/filter/opacity styles once settled so themes stay authoritative.
 */
export class SkillsRevealAnimator {
  private activeTimeline: gsap.core.Timeline | null = null;

  public reveal(items: readonly HTMLElement[], options: SkillsRevealOptions = {}): void {
    this.killActive();
    if (items.length === 0) return;

    const reducedMotion =
      options.reducedMotion ??
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);

    if (reducedMotion) {
      gsap.set(items, { opacity: 0 });
      this.activeTimeline = gsap.timeline({
        onComplete: () => {
          gsap.set(items, { clearProps: 'opacity,transform,filter' });
          this.activeTimeline = null;
        },
      });
      this.activeTimeline.to(items, {
        opacity: 1,
        duration: SKILLS_REVEAL_TIMINGS.reducedMotionDuration,
        ease: 'power1.out',
      });
      return;
    }

    const order = generateRandomStaggerOrder(items.length, options.rng);
    const step =
      options.staggerStep ?? computeAdaptiveStaggerStep(items.length);

    gsap.set(items, {
      opacity: 0,
      y: SKILLS_REVEAL_TIMINGS.initialY,
      scale: SKILLS_REVEAL_TIMINGS.initialScale,
      filter: `blur(${SKILLS_REVEAL_TIMINGS.initialBlur}px)`,
    });

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(items, { clearProps: 'opacity,transform,filter' });
        this.activeTimeline = null;
      },
    });

    order.forEach((itemIndex, rank) => {
      const el = items[itemIndex];
      if (!el) return;
      const delay = rank * step;
      tl.to(
        el,
        {
          opacity: 1,
          duration: SKILLS_REVEAL_TIMINGS.cardDuration * 0.72,
          ease: 'power2.out',
        },
        delay
      );
      tl.to(
        el,
        {
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          duration: SKILLS_REVEAL_TIMINGS.cardDuration,
          ease: 'back.out(1.1)',
        },
        delay
      );
    });

    this.activeTimeline = tl;
  }

  public sink(
    items: readonly HTMLElement[],
    onComplete: () => void,
    options: SkillsSinkOptions = {}
  ): void {
    this.killActive();
    if (items.length === 0) {
      onComplete();
      return;
    }

    const reducedMotion =
      options.reducedMotion ??
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);

    const tl = gsap.timeline({
      onComplete: () => {
        this.activeTimeline = null;
        onComplete();
      },
    });

    if (reducedMotion) {
      tl.to(items, {
        opacity: 0,
        duration: SKILLS_REVEAL_TIMINGS.reducedSinkDuration,
        ease: 'power1.in',
      });
    } else {
      tl.to(items, {
        opacity: 0,
        y: SKILLS_REVEAL_TIMINGS.sinkY,
        scale: SKILLS_REVEAL_TIMINGS.sinkScale,
        filter: `blur(${SKILLS_REVEAL_TIMINGS.sinkBlur}px)`,
        duration: SKILLS_REVEAL_TIMINGS.sinkDuration,
        ease: 'power2.in',
      });
    }

    this.activeTimeline = tl;
  }

  public destroy(): void {
    this.killActive();
  }

  private killActive(): void {
    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }
  }
}
