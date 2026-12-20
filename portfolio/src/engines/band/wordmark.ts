/**
 * Wordmark Generator & Dynamic Scale Calculator
 */
import { renderDrawableSvgHtml } from './bandDrawables';

export const BRAND_NAME = 'ZEIAD MOHAMMED';
export type WordmarkVariant = 'band' | 'nav';

/**
 * Calculates the dynamic viewport scale so the wordmark fills a specific fraction
 * of the screen width (default 79.2%, reduced by 10% from 88%), safely clamped
 * to minimum and maximum thresholds.
 */
export function calculateHeroScale(
  viewportWidth: number,
  baseWordmarkWidth: number,
  targetRatio = 0.792,
  minScale = 1.5,
  maxScale = 4.0
): number {
  if (!viewportWidth || !baseWordmarkWidth || viewportWidth <= 0 || baseWordmarkWidth <= 0) {
    return minScale;
  }

  const rawScale = (targetRatio * viewportWidth) / baseWordmarkWidth;
  if (!Number.isFinite(rawScale)) {
    return minScale;
  }

  return Math.min(maxScale, Math.max(minScale, rawScale));
}

/**
 * Generates semantic, accessible SVG markup for the brand wordmark.
 */
export function createWordmarkHtml(isHero = false, variant: WordmarkVariant = 'band'): string {
  if (variant === 'nav') {
    return renderDrawableSvgHtml('wordmark', {
      className: 'h-[12px] sm:h-[14px] w-auto overflow-visible block',
    });
  }

  const svg = renderDrawableSvgHtml('wordmark', {
    className: 'h-[22px] md:h-[26px] w-auto overflow-visible block',
    charClass: isHero ? 'hero-char' : 'static-char',
    decorative: !isHero,
  });

  return `<span class="track-render-item wordmark-label inline-flex items-center text-[var(--ink-on-band)] select-none">${svg}</span>`;
}
