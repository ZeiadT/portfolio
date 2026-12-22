import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SkillsRevealAnimator,
  computeAdaptiveStaggerStep,
  generateRandomStaggerOrder,
} from '../SkillsRevealAnimator';

describe('SkillsRevealAnimator', () => {
  let host: HTMLElement;
  let items: HTMLElement[];

  beforeEach(() => {
    host = document.createElement('div');
    items = [0, 1, 2, 3].map((i) => {
      const el = document.createElement('div');
      el.textContent = `Skill ${i}`;
      host.appendChild(el);
      return el;
    });
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
  });

  it('generates deterministic permutations from an injected RNG and handles edge lengths', () => {
    expect(generateRandomStaggerOrder(0)).toEqual([]);
    expect(generateRandomStaggerOrder(-2)).toEqual([]);
    expect(generateRandomStaggerOrder(1)).toEqual([0]);

    const order = generateRandomStaggerOrder(5, () => 0.4);
    expect(order.length).toBe(5);
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('caps adaptive stagger step inside predictable choreography window', () => {
    expect(computeAdaptiveStaggerStep(1)).toBe(0);
    expect(computeAdaptiveStaggerStep(0)).toBe(0);
    expect(computeAdaptiveStaggerStep(3, 0.06, 0.55)).toBe(0.06);
    expect(computeAdaptiveStaggerStep(40, 0.06, 0.6)).toBeCloseTo(0.015);
  });

  it('reveals and sinks items without throwing and cleans up on destroy', () => {
    const animator = new SkillsRevealAnimator();
    const onComplete = vi.fn();

    animator.reveal(items, { reducedMotion: true, rng: () => 0.2 });
    animator.sink(items, onComplete, { reducedMotion: true });
    animator.destroy();

    expect(() => animator.reveal([])).not.toThrow();
    expect(() => animator.sink([], onComplete)).not.toThrow();
    expect(onComplete).toHaveBeenCalled();
  });
});
