import * as THREE from 'three';
import type { ThemeMode } from '@/domain/types';
import { getStudioPalette } from '@/data/studioPalettes';
import type { CardSummonData, CardSummonTheme } from '@/engines/card/CardSummonEngine';
import { CARD_BACK_PATTERN_PATH } from './CardPatternPath';

interface ResolvedCardPalette {
  mode: ThemeMode;
  primary: string;
  core: string;
  brass: string;
  bgStart: string;
  bgEnd: string;
  wellFill: string;
  wellStroke: string;
  outerBorder: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  portraitOutline: string;
  stampBg: string;
  stampText: string;
  stampBorder: string;
  trackFill: string;
  shroudRgb: string;
  patternDeep: string;
  patternMid: string;
  patternHighlight: string;
  patternGroove: string;
  backCenter: string;
  backMid: string;
  backEdge: string;
  brassStops: [string, string, string, string, string];
  crestSideDark: string;
  crestSideMid: string;
  vignetteTop: string;
  vignetteBottom: string;
}

function resolveCardPalette(theme: CardSummonTheme = {}): ResolvedCardPalette {
  const mode: ThemeMode = theme.mode ?? 'light';
  const studio = getStudioPalette(mode);
  const isDark = mode === 'dark';

  return {
    mode,
    primary: theme.primaryColor ?? (isDark ? studio.accentText : studio.accentSolid),
    core: theme.coreColor ?? (isDark ? studio.inkPrimary : '#FFFFFF'),
    brass: theme.accentColor ?? studio.foilBrass,
    bgStart: studio.cardPlate.gradStart,
    bgEnd: studio.cardPlate.gradEnd,
    wellFill: studio.surface2,
    wellStroke: studio.cardPlate.chipBorder,
    outerBorder: studio.cardPlate.outerBorder,
    inkPrimary: studio.inkPrimary,
    inkSecondary: studio.inkSecondary,
    inkMuted: studio.inkMuted,
    portraitOutline: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.10)',
    stampBg: isDark ? 'rgba(18, 22, 27, 0.86)' : 'rgba(255, 255, 255, 0.88)',
    stampText: studio.inkPrimary,
    stampBorder: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 19, 25, 0.12)',
    trackFill: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 19, 25, 0.10)',
    shroudRgb: isDark ? '10, 12, 17' : '249, 247, 243',
    // Tonal etched/debossed engraving stops (no harsh blue tint)
    patternDeep: isDark ? 'rgba(0, 0, 0, 0.50)' : 'rgba(15, 19, 25, 0.14)',
    patternMid: isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 19, 25, 0.085)',
    patternHighlight: isDark ? 'rgba(220, 228, 242, 0.08)' : 'rgba(255, 255, 255, 0.92)',
    patternGroove: isDark ? 'rgba(0, 0, 0, 0.82)' : 'rgba(15, 19, 25, 0.11)',
    // Intact 3-stop radial gradient illuminating toward the center
    backCenter: isDark ? '#202735' : '#FFFFFF',
    backMid: isDark ? '#11161F' : '#F3F1EC',
    backEdge: isDark ? '#07090D' : '#E2DDD4',
    brassStops: isDark
      ? ['#7A5A1A', '#DEAF56', '#FFF2C2', '#CDA036', '#5E4108']
      : ['#6E4D0B', '#B88724', '#F5E09B', '#94680F', '#4E3606'],
    crestSideDark: isDark ? '#2E2005' : '#3C2804',
    crestSideMid: isDark ? '#5C4110' : '#6A490B',
    vignetteTop: isDark ? 'rgba(10, 12, 17, 0.22)' : 'rgba(15, 19, 25, 0.04)',
    vignetteBottom: isDark ? 'rgba(10, 12, 17, 0.78)' : 'rgba(15, 19, 25, 0.38)',
  };
}

/**
 * Helper to draw a rounded rectangle path using basic 2D context primitives
 * (beginPath, moveTo, lineTo, arc, closePath) to ensure complete compatibility
 * across headless mock contexts and real browser canvases.
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  CardTextureGenerator.drawRoundedRect(ctx, x, y, w, h, r);
}

export interface FrontCardTextureOptions {
  imageElement?: HTMLImageElement | null;
  starsProgress?: number;
  barsProgress?: number;
  veilOpacity?: number;
  foilWipeProgress?: number;
}

/**
 * CardTextureGenerator
 *
 * Generates high-DPI (3x Retina: 1050x1470) textures and vector SVGs for the physical
 * 3D Three.js card model, including:
 * 1. Opulent gilded metallic gold & obsidian celestial back (SVG & CanvasTexture)
 * 2. Editorial Luxury front card face (CanvasTexture with Swiss typography & stat tickers)
 */
export class CardTextureGenerator {
  public static readonly TEXTURE_WIDTH = 1050;
  public static readonly TEXTURE_HEIGHT = 1470;
  /**
   * Corner radius of the card in texture coordinate space (1050x1470).
   * Synchronized 1:1 with ThreeCardModel.CARD_RADIUS (0.24 units * (1050 / 3.5) = 72 px).
   */
  public static readonly CARD_CORNER_RADIUS = 72;

  /**
   * Vector path for the Atelier Mineral Z-in-a-box brand crest matching portfolio/public/logo.svg.
   * ViewBox 0 0 24 24: <rect x="3" y="3" width="18" height="18" rx="5" /> + <path d="M8 9h8l-8 6h8" />
   */
  public static readonly BRAND_CREST_Z_PATH = 'M8 9h8l-8 6h8';
  public static readonly BRAND_CREST_VIEWBOX = 24;

  /**
   * Vector path for the etched card background doodle pattern.
   * ViewBox 0 0 736 1104.
   */
  public static readonly CARD_BACK_PATTERN_PATH = CARD_BACK_PATTERN_PATH;

  /**
   * Helper to draw a rounded rectangle path using basic 2D context primitives
   * (beginPath, moveTo, lineTo, arc, closePath) to ensure complete compatibility
   * across headless mock contexts and real browser canvases.
   */
  public static drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.arc(x + w - radius, y + radius, radius, -Math.PI / 2, 0);
    ctx.lineTo(x + w, y + h - radius);
    ctx.arc(x + w - radius, y + h - radius, radius, 0, Math.PI / 2);
    ctx.lineTo(x + radius, y + h);
    ctx.arc(x + radius, y + h - radius, radius, Math.PI / 2, Math.PI);
    ctx.lineTo(x, y + radius);
    ctx.arc(x + radius, y + radius, radius, Math.PI, (3 * Math.PI) / 2);
    ctx.closePath();
  }

  /**
   * Computes concentric inner corner radius using optical math:
   * inner radius = max(0, outer radius - gap)
   */
  public static computeConcentricRadius(outerRadius: number, gap: number): number {
    return Math.max(0, outerRadius - gap);
  }

  /**
   * Applies fine-art grayscale desaturation formula L = 0.299R + 0.587G + 0.114B to pixel buffer.
   */
  public static desaturatePixels(data: Uint8ClampedArray | number[]): void {
    for (let i = 0; i < data.length; i += 4) {
      const l = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      data[i] = l;
      data[i + 1] = l;
      data[i + 2] = l;
    }
  }

  /**
   * Generates a high-resolution (1050x1470) SVG string for the Atelier Mineral card back.
   * Adapts seamlessly between porcelain Light mode and obsidian Dark mode with Signal Cobalt
   * and Studio Brass engraving frames and the centered Z-in-a-box brand crest.
   */
  public static generateGoldenCardBackSvg(theme: CardSummonTheme = {}): string {
    const p = resolveCardPalette(theme);
    const embossOpacity = p.mode === 'dark' ? '0.78' : '0.32';

    const extrusionLayers = Array.from({ length: 7 }, (_, i) => {
      const step = 7 - i;
      const dx = (step * 0.095).toFixed(3);
      const dy = (step * 0.145).toFixed(3);
      const strokeColor = step > 3 ? p.crestSideDark : p.crestSideMid;
      return `      <g transform="translate(${dx}, ${dy})" stroke="${strokeColor}" stroke-width="1.95">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <path d="${CardTextureGenerator.BRAND_CREST_Z_PATH}" />
      </g>`;
    }).join('\n');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1050 1470" width="1050" height="1470" fill="none">
  <defs>
    <!-- Intact 3-Stop Radial Gradient toward the Center -->
    <radialGradient id="gold-back-bg" cx="50%" cy="50%" r="72%">
      <stop offset="0%" stop-color="${p.backCenter}" />
      <stop offset="58%" stop-color="${p.backMid}" />
      <stop offset="100%" stop-color="${p.backEdge}" />
    </radialGradient>

    <!-- Studio Brass Metallic Engraving Gradient -->
    <linearGradient id="gold-foil-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.brassStops[0]}" />
      <stop offset="25%" stop-color="${p.brassStops[1]}" />
      <stop offset="50%" stop-color="${p.brassStops[2]}" />
      <stop offset="75%" stop-color="${p.brassStops[3]}" />
      <stop offset="100%" stop-color="${p.brassStops[4]}" />
    </linearGradient>

    <!-- Signal Cobalt Accent Gradient (preserved for theme parity) -->
    <linearGradient id="primary-energy-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.primary}" stop-opacity="0.9" />
      <stop offset="50%" stop-color="${p.core}" stop-opacity="1" />
      <stop offset="100%" stop-color="${p.brass}" stop-opacity="0.9" />
    </linearGradient>

    <!-- Tonal Debossed Etched Pattern Gradient -->
    <linearGradient id="dark-etched-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.patternMid}" />
      <stop offset="100%" stop-color="${p.patternDeep}" />
    </linearGradient>

    <!-- Reflective Studio Brass Crest Top Face Gradient -->
    <linearGradient id="gold-paper-foil-grad" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="${p.brassStops[0]}" />
      <stop offset="25%" stop-color="${p.brassStops[1]}" />
      <stop offset="50%" stop-color="${p.brassStops[2]}" />
      <stop offset="75%" stop-color="${p.brassStops[3]}" />
      <stop offset="100%" stop-color="${p.brassStops[4]}" />
    </linearGradient>

    <!-- Ground Contact Shadow for 3D Raised Crest -->
    <filter id="gold-paper-emboss" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="1.2" dy="2.2" stdDeviation="1.4" flood-color="#050609" flood-opacity="${embossOpacity}" />
    </filter>

    <!-- Clip Pattern Strictly to the Yellow / Studio Brass Outer Border -->
    <clipPath id="inner-brass-border-clip">
      <rect x="24" y="24" width="1002" height="1422" rx="48" />
    </clipPath>

    <!-- Smooth Continuous Inward Radial Fade Mask -->
    <radialGradient id="pattern-radial-fade-grad" cx="525" cy="735" r="580" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" />
      <stop offset="15%" stop-color="#141414" />
      <stop offset="35%" stop-color="#454545" />
      <stop offset="60%" stop-color="#8a8a8a" />
      <stop offset="85%" stop-color="#d0d0d0" />
      <stop offset="100%" stop-color="#ffffff" />
    </radialGradient>
    <mask id="card-pattern-radial-mask">
      <rect width="1050" height="1470" fill="url(#pattern-radial-fade-grad)" />
    </mask>
  </defs>

  <!-- Base Surface (1050x1470, R=72 synchronized with CARD_CORNER_RADIUS) -->
  <rect width="1050" height="1470" rx="${CardTextureGenerator.CARD_CORNER_RADIUS}" fill="url(#gold-back-bg)" />

  <!-- Etched Tonal Pattern Clipped Inside First (Yellow/Brass) Border Stroke -->
  <g clip-path="url(#inner-brass-border-clip)">
    <g data-summon-card-etched-pattern="true" mask="url(#card-pattern-radial-mask)">
      <!-- Bottom-right raised paper/metal lip catchlight -->
      <path d="${CardTextureGenerator.CARD_BACK_PATTERN_PATH}" transform="translate(-0.8, -53.3) scale(1.42663)" fill="${p.patternHighlight}" fill-rule="evenodd" />
      <!-- Recessed inner groove shadow -->
      <path d="${CardTextureGenerator.CARD_BACK_PATTERN_PATH}" transform="translate(1.4, -51.1) scale(1.42663)" fill="${p.patternGroove}" fill-rule="evenodd" />
      <!-- Tonal carved body -->
      <path d="${CardTextureGenerator.CARD_BACK_PATTERN_PATH}" transform="translate(0, -52.5) scale(1.42663)" fill="url(#dark-etched-grad)" fill-rule="evenodd" />
    </g>
  </g>

  <!-- Studio Brass Border & Delicate Inner Hairline (Blue middle stroke removed) -->
  <g data-summon-card-back-frame="true">
    <rect x="24" y="24" width="1002" height="1422" rx="48" fill="none" stroke="url(#gold-foil-grad)" stroke-width="4.5" />
    <rect x="42" y="42" width="966" height="1386" rx="30" fill="none" stroke="${p.outerBorder}" stroke-width="1.5" />
  </g>

  <!-- 3D Extruded Z-in-a-Box Brand Crest matching portfolio/public/logo.svg -->
  <g data-summon-card-crest="true" transform="translate(525, 735) scale(13) translate(-12, -12)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g data-summon-card-crest-extrusion="true" filter="url(#gold-paper-emboss)">
${extrusionLayers}
    </g>
    <g stroke="url(#gold-paper-foil-grad)" stroke-width="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="${CardTextureGenerator.BRAND_CREST_Z_PATH}" />
    </g>
    <g data-summon-card-crest-bevel="true" transform="translate(-0.18, -0.22)" stroke="rgba(255, 252, 232, 0.78)" stroke-width="0.48">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="${CardTextureGenerator.BRAND_CREST_Z_PATH}" />
    </g>
  </g>
</svg>`;
  }

  /**
   * Draws the Atelier Mineral card back content onto a canvas or 2D context.
   */
  public static drawGoldenCardBackContent(
    target: HTMLCanvasElement | CanvasRenderingContext2D,
    theme: CardSummonTheme = {}
  ): void {
    const ctx = 'getContext' in target ? target.getContext('2d') : target;
    if (!ctx) return;

    const p = resolveCardPalette(theme);
    const isDark = p.mode === 'dark';

    ctx.save();

    // Rounded clip boundary (1050x1470, R=72 synchronized with CARD_CORNER_RADIUS)
    drawRoundedRect(ctx, 0, 0, 1050, 1470, CardTextureGenerator.CARD_CORNER_RADIUS);
    if (typeof ctx.clip === 'function') {
      ctx.clip();
    }

    // 1. Intact 3-Stop Radial Gradient Surface toward the Center
    const bgGrad = ctx.createRadialGradient(525, 735, 60, 525, 735, 860);
    bgGrad.addColorStop(0, p.backCenter);
    bgGrad.addColorStop(0.58, p.backMid);
    bgGrad.addColorStop(1, p.backEdge);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1050, 1470);

    // 2. Tonal Etched/Debossed Pattern — Isolated on Offscreen Layer & Clipped Inside Brass Border
    // (Never use destination-out directly on the main ctx, which punches a hole in bgGrad!)
    if (typeof Path2D !== 'undefined' && typeof document !== 'undefined') {
      try {
        const patternScale = 1.42663;
        const patternOffsetY = (1470 - 1104 * patternScale) / 2; // -52.5
        const patternPath = new Path2D(CardTextureGenerator.CARD_BACK_PATTERN_PATH);

        const patternCanvas = document.createElement('canvas');
        patternCanvas.width = 1050;
        patternCanvas.height = 1470;
        const pCtx = patternCanvas.getContext('2d');

        if (pCtx) {
          const etchedGrad = pCtx.createLinearGradient(0, 0, 1050, 1470);
          etchedGrad.addColorStop(0, p.patternMid);
          etchedGrad.addColorStop(1, p.patternDeep);

          const fillPath = (dx: number, dy: number, fill: string | CanvasGradient) => {
            pCtx.save();
            pCtx.translate(dx, patternOffsetY + dy);
            pCtx.scale(patternScale, patternScale);
            pCtx.fillStyle = fill;
            if (typeof (pCtx as unknown as { fill: (path: Path2D, fillRule?: CanvasFillRule) => void }).fill === 'function') {
              (pCtx as unknown as { fill: (path: Path2D, fillRule?: CanvasFillRule) => void }).fill(patternPath, 'evenodd');
            }
            pCtx.restore();
          };

          // Three-pass debossed letterpress/engraving relief
          fillPath(-0.8, -0.8, p.patternHighlight);
          fillPath(1.4, 1.4, p.patternGroove);
          fillPath(0, 0, etchedGrad);

          // Smooth inward radial fade applied ONLY to the offscreen pattern layer
          pCtx.save();
          pCtx.globalCompositeOperation = 'destination-out';
          const radialFade = pCtx.createRadialGradient(525, 735, 0, 525, 735, 580);
          radialFade.addColorStop(0, 'rgba(0, 0, 0, 1)');
          radialFade.addColorStop(0.15, 'rgba(0, 0, 0, 0.9)');
          radialFade.addColorStop(0.35, 'rgba(0, 0, 0, 0.65)');
          radialFade.addColorStop(0.6, 'rgba(0, 0, 0, 0.35)');
          radialFade.addColorStop(0.85, 'rgba(0, 0, 0, 0.1)');
          radialFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
          pCtx.fillStyle = radialFade;
          pCtx.fillRect(0, 0, 1050, 1470);
          pCtx.restore();

          // Crop cleanly inside the first (yellow/Studio Brass) border stroke
          ctx.save();
          drawRoundedRect(
            ctx,
            24,
            24,
            1002,
            1422,
            CardTextureGenerator.computeConcentricRadius(CardTextureGenerator.CARD_CORNER_RADIUS, 24)
          );
          if (typeof ctx.clip === 'function') {
            ctx.clip();
          }
          if (typeof ctx.drawImage === 'function') {
            ctx.drawImage(patternCanvas, 0, 0);
          }
          ctx.restore();
        }
      } catch {
        // Fallback for headless environments without full Path2D support
      }
    }

    // 3. Studio Brass Outer Border & Delicate Inner Hairline (Blue middle stroke removed)
    const brassFoil = ctx.createLinearGradient(0, 0, 1050, 1470);
    brassFoil.addColorStop(0, p.brassStops[0]);
    brassFoil.addColorStop(0.25, p.brassStops[1]);
    brassFoil.addColorStop(0.5, p.brassStops[2]);
    brassFoil.addColorStop(0.75, p.brassStops[3]);
    brassFoil.addColorStop(1, p.brassStops[4]);

    ctx.strokeStyle = brassFoil;
    ctx.lineWidth = 4.5;
    drawRoundedRect(ctx, 24, 24, 1002, 1422, CardTextureGenerator.computeConcentricRadius(CardTextureGenerator.CARD_CORNER_RADIUS, 24)); // 48
    ctx.stroke();

    ctx.strokeStyle = p.outerBorder;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, 42, 42, 966, 1386, CardTextureGenerator.computeConcentricRadius(CardTextureGenerator.CARD_CORNER_RADIUS, 42)); // 30
    ctx.stroke();

    // 4. 3D Extruded Z-in-a-Box Brand Crest matching portfolio/public/logo.svg
    const strokeCrest = () => {
      drawRoundedRect(ctx, 3, 3, 18, 18, 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, 9);
      ctx.lineTo(16, 9);
      ctx.lineTo(8, 15);
      ctx.lineTo(16, 15);
      ctx.stroke();
    };

    ctx.save();
    ctx.translate(525, 735);
    ctx.scale(13, 13);
    ctx.translate(-12, -12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Extruded antique brass side walls + ground contact shadow (real 3D thickness)
    const layers = 7;
    for (let i = layers; i >= 1; i--) {
      ctx.save();
      ctx.translate(i * 0.095, i * 0.145);
      if (i === layers) {
        ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.85)' : 'rgba(15, 19, 25, 0.36)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetX = 10;
        ctx.shadowOffsetY = 18;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.strokeStyle = i > 3 ? p.crestSideDark : p.crestSideMid;
      ctx.lineWidth = 1.95;
      strokeCrest();
      ctx.restore();
    }

    // Raised specular Studio Brass top face
    const crestGrad = ctx.createLinearGradient(3, 3, 21, 21);
    crestGrad.addColorStop(0, p.brassStops[0]);
    crestGrad.addColorStop(0.25, p.brassStops[1]);
    crestGrad.addColorStop(0.5, p.brassStops[2]);
    crestGrad.addColorStop(0.75, p.brassStops[3]);
    crestGrad.addColorStop(1, p.brassStops[4]);

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = crestGrad;
    ctx.lineWidth = 1.8;
    strokeCrest();

    // Crisp top-left specular bevel catchlight
    ctx.save();
    ctx.translate(-0.18, -0.22);
    ctx.strokeStyle = 'rgba(255, 252, 232, 0.78)';
    ctx.lineWidth = 0.48;
    strokeCrest();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  /**
   * Generates a high-DPI THREE.CanvasTexture for the golden card back.
   * Renders high-detail gilded geometry directly onto an HTML5 Canvas, ensuring
   * immediate synchronous readiness without asynchronous image decoding hiccups.
   */
  public static generateGoldenCardBackTexture(
    theme: CardSummonTheme = {},
    existingCanvas?: HTMLCanvasElement
  ): THREE.CanvasTexture {
    const canvas = existingCanvas ?? document.createElement('canvas');
    if (!existingCanvas) {
      canvas.width = CardTextureGenerator.TEXTURE_WIDTH;
      canvas.height = CardTextureGenerator.TEXTURE_HEIGHT;
    }

    CardTextureGenerator.drawGoldenCardBackContent(canvas, theme);

    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  /**
   * Generates a high-DPI THREE.CanvasTexture rendering the Editorial Luxury Card Face.
   * Layout features:
   * - Crisp dark background (#0a0a0e) with subtle gradient and hairline border frame
   * - Header: Golden role title, golden stars, and technical coordinates
   * - Portrait window: duotone framed container with corner index stamp
   * - Boxed identity & skills: candidate name, Rare Edition badge, and 3 icon skills
   * - Attribute stats: PERF // 60FPS, ARCH // CLEAN, CODE // KMP with progress bars
   * - Accreditation footer
   */
  public static generateFrontCardTexture(
    data: CardSummonData,
    theme: CardSummonTheme = {},
    options: FrontCardTextureOptions = {},
    existingCanvas?: HTMLCanvasElement
  ): THREE.CanvasTexture {
    const canvas = existingCanvas ?? document.createElement('canvas');
    if (!existingCanvas) {
      canvas.width = CardTextureGenerator.TEXTURE_WIDTH;
      canvas.height = CardTextureGenerator.TEXTURE_HEIGHT;
    }

    CardTextureGenerator.drawFrontCardContent(canvas, data, theme, options);

    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  /**
   * Draws the front card content onto a 2D canvas context.
   */
  public static drawFrontCardContent(
    canvas: HTMLCanvasElement,
    data: CardSummonData,
    theme: CardSummonTheme = {},
    options: FrontCardTextureOptions = {}
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const p = resolveCardPalette(theme);
    const isDark = p.mode === 'dark';

    const roleTitle = data.role || 'Mobile Developer';
      const candidateName = data.name || 'Anonymous Candidate';
      const starCount = Math.max(0, Math.floor(data.stars ?? 5));
      const perfScore = Math.min(100, Math.max(0, data.stats?.perf ?? 99));
      const archScore = Math.min(100, Math.max(0, data.stats?.arch ?? 98));
      const codeScore = Math.min(100, Math.max(0, data.stats?.code ?? 95));

      ctx.save();

      // Concentric outer card clip (1050x1470, R=72 matches physical 3D card corner radius)
      const outerRadius = CardTextureGenerator.CARD_CORNER_RADIUS;
      CardTextureGenerator.drawRoundedRect(ctx, 0, 0, 1050, 1470, outerRadius);
      if (typeof ctx.clip === 'function') {
        ctx.clip();
      }

      // 1. Porcelain Light / Obsidian Dark Gradient Surface
      const bgGrad = ctx.createRadialGradient(525, 735, 120, 525, 735, 800);
      bgGrad.addColorStop(0, p.bgStart);
      bgGrad.addColorStop(1, p.bgEnd);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1050, 1470);

      // 2. Monoline Hairline Border Frame (inner radius = outer radius - gap = 72 - 24 = 48)
      const borderGap = 24;
      const borderInnerRadius = CardTextureGenerator.computeConcentricRadius(outerRadius, borderGap);
      ctx.strokeStyle = p.outerBorder;
      ctx.lineWidth = 1.5;
      CardTextureGenerator.drawRoundedRect(
        ctx,
        borderGap,
        borderGap,
        1050 - 2 * borderGap,
        1470 - 2 * borderGap,
        borderInnerRadius
      );
      ctx.stroke();

      // 3. Header Block
      // Left Role Title with Signal Cobalt Indicator Dot
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.arc(58, 86, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillStyle = p.inkPrimary;
      ctx.fillText(roleTitle.toUpperCase(), 76, 86);

      // Right Stars in Studio Brass (with sequential illumination)
      const starsProgress = Math.max(0, Math.min(1, options.starsProgress ?? 1.0));
      const litCount = Math.min(starCount, Math.max(0, Math.round(starsProgress * starCount)));
      const unlitCount = Math.max(0, starCount - litCount);

      ctx.font = '26px sans-serif';
      ctx.textAlign = 'right';

      if (unlitCount === 0) {
        ctx.fillStyle = p.brass;
        ctx.shadowBlur = 0;
        ctx.fillText('★'.repeat(starCount), 992, 86);
      } else {
        const dimStr = '★'.repeat(unlitCount);
        ctx.fillStyle = p.trackFill;
        ctx.shadowBlur = 0;
        ctx.fillText(dimStr, 992, 86);

        if (litCount > 0) {
          const dimWidth = ctx.measureText(dimStr).width;
          ctx.fillStyle = p.brass;
          ctx.fillText('★'.repeat(litCount), 992 - dimWidth, 86);
        }
      }

      // Technical Coordinates Subheader
      ctx.font = '16px "JetBrains Mono", monospace';
      ctx.fillStyle = p.inkMuted;
      ctx.textAlign = 'left';
      ctx.fillText('SPEC: 5x7 ARCHIVE', 50, 124);
      ctx.textAlign = 'right';
      ctx.fillText('LAT: 30.04° N // LON: 31.23° E', 992, 124);

      // 4. Portrait Window Container (X=56, Y=160, W=938, H=520, R=16)
      const portraitX = 56;
      const portraitY = 160;
      const portraitW = 938;
      const portraitH = 520;
      const portraitR = 16;

      ctx.save();
      CardTextureGenerator.drawRoundedRect(ctx, portraitX, portraitY, portraitW, portraitH, portraitR);
      if (typeof ctx.clip === 'function') {
        ctx.clip();
      }

      // Surface-2 placeholder background inside portrait
      ctx.fillStyle = p.wellFill;
      ctx.fillRect(portraitX, portraitY, portraitW, portraitH);

      const img = options.imageElement;
      if (img && img.complete && img.naturalWidth > 0) {
        // Draw user photograph cover-fit inside portrait window
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const boxRatio = portraitW / portraitH;
        let dw = portraitW;
        let dh = portraitH;
        let dx = portraitX;
        let dy = portraitY;
        if (imgRatio > boxRatio) {
          dw = portraitH * imgRatio;
          dx = portraitX + (portraitW - dw) / 2;
        } else {
          dh = portraitW / imgRatio;
          const faceOffsetY = (portraitH - dh) * 0.20;
          dy = portraitY + faceOffsetY;
        }

        const hasNativeFilter = 'filter' in ctx && typeof ctx.filter === 'string';
        ctx.save();
        if (hasNativeFilter) {
          ctx.filter = 'grayscale(100%)';
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();

        // Pixel luminance grayscale desaturation fallback only when native filter is unsupported
        if (!hasNativeFilter) {
          try {
            if (typeof ctx.getImageData === 'function' && typeof ctx.putImageData === 'function') {
              const imgData = ctx.getImageData(portraitX, portraitY, portraitW, portraitH);
              CardTextureGenerator.desaturatePixels(imgData.data);
              ctx.putImageData(imgData, portraitX, portraitY);
            }
          } catch {
            // Silently ignore cross-origin taint
          }
        }

        // Restrained vignette overlay adapted per theme
        const vignette = ctx.createLinearGradient(0, portraitY, 0, portraitY + portraitH);
        vignette.addColorStop(0, p.vignetteTop);
        vignette.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
        vignette.addColorStop(1, p.vignetteBottom);
        ctx.fillStyle = vignette;
        ctx.fillRect(portraitX, portraitY, portraitW, portraitH);
      } else {
        // Subtle geometric fallback rings in Studio Brass / neutral outline
        ctx.strokeStyle = p.portraitOutline;
        ctx.lineWidth = 1.5;
        for (let r = 60; r <= 240; r += 40) {
          ctx.beginPath();
          ctx.arc(portraitX + portraitW / 2, portraitY + portraitH / 2, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isDark ? 'rgba(222, 175, 86, 0.08)' : 'rgba(148, 104, 15, 0.07)';
        ctx.beginPath();
        ctx.moveTo(portraitX + portraitW / 2, portraitY + 130);
        ctx.lineTo(portraitX + portraitW / 2 + 100, portraitY + portraitH / 2);
        ctx.lineTo(portraitX + portraitW / 2, portraitY + portraitH - 130);
        ctx.lineTo(portraitX + portraitW / 2 - 100, portraitY + portraitH / 2);
        ctx.closePath();
        ctx.fill();
      }

      // Neutral 1px inset outline on portrait media (rgba(0,0,0,0.10) light / rgba(255,255,255,0.10) dark)
      ctx.strokeStyle = p.portraitOutline;
      ctx.lineWidth = 1;
      CardTextureGenerator.drawRoundedRect(ctx, portraitX + 0.5, portraitY + 0.5, portraitW - 1, portraitH - 1, portraitR);
      ctx.stroke();

      // Corner Catalog Index Stamp (concentric R=8)
      ctx.fillStyle = p.stampBg;
      CardTextureGenerator.drawRoundedRect(ctx, portraitX + portraitW - 164, portraitY + portraitH - 46, 150, 34, 8);
      ctx.fill();
      ctx.strokeStyle = p.stampBorder;
      ctx.lineWidth = 1;
      CardTextureGenerator.drawRoundedRect(ctx, portraitX + portraitW - 164, portraitY + portraitH - 46, 150, 34, 8);
      ctx.stroke();

      ctx.fillStyle = p.stampText;
      ctx.font = '14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('INDEX: 01 // CV', portraitX + portraitW - 89, portraitY + portraitH - 29);

      ctx.restore();

      // 5. Boxed Identity & Skills Container (X=56, Y=704, W=938, H=376, R=16)
      const boxX = 56;
      const boxY = 704;
      const boxW = 938;
      const boxH = 376;
      const boxR = 16;

      ctx.fillStyle = p.wellFill;
      CardTextureGenerator.drawRoundedRect(ctx, boxX, boxY, boxW, boxH, boxR);
      ctx.fill();

      ctx.strokeStyle = p.wellStroke;
      ctx.lineWidth = 1.5;
      CardTextureGenerator.drawRoundedRect(ctx, boxX, boxY, boxW, boxH, boxR);
      ctx.stroke();

      // Candidate Name (bold 44px sans-serif)
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillStyle = p.inkPrimary;
      ctx.fillText(candidateName, boxX + 28, boxY + 46);

      // "RARE EDITION" Badge (enlarged to 180x44, concentric R=8)
      const badgeW = 180;
      const badgeH = 44;
      const badgeX = boxX + boxW - badgeW - 28;
      const badgeY = boxY + 24;
      const badgeR = 8;

      ctx.fillStyle = isDark ? 'rgba(222, 175, 86, 0.12)' : 'rgba(148, 104, 15, 0.10)';
      CardTextureGenerator.drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeR);
      ctx.fill();

      ctx.strokeStyle = isDark ? 'rgba(222, 175, 86, 0.35)' : 'rgba(148, 104, 15, 0.30)';
      ctx.lineWidth = 1.2;
      CardTextureGenerator.drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeR);
      ctx.stroke();

      ctx.fillStyle = p.brass;
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RARE EDITION', badgeX + badgeW / 2, badgeY + badgeH / 2);

      // Hairline Divider
      const divGrad = ctx.createLinearGradient(boxX + 28, 0, boxX + boxW - 28, 0);
      divGrad.addColorStop(0, p.outerBorder);
      divGrad.addColorStop(0.5, p.primary);
      divGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.strokeStyle = divGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxX + 28, boxY + 92);
      ctx.lineTo(boxX + boxW - 28, boxY + 92);
      ctx.stroke();

      // Skills List with Static Studio Brass Stars (1, 2, 3)
      const skills = [
        { name: 'Hard worker', stars: '★' },
        { name: 'Passionate designer', stars: '★★' },
        { name: 'Perfection seeker', stars: '★★★' },
      ];

      skills.forEach((skill, index) => {
        const rowY = boxY + 144 + index * 80;

        // Signal Cobalt bullet
        ctx.fillStyle = p.primary;
        ctx.beginPath();
        ctx.arc(boxX + 42, rowY, 6, 0, Math.PI * 2);
        ctx.fill();

        // Skill Name
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '500 24px "JetBrains Mono", monospace';
        ctx.fillStyle = p.inkPrimary;
        ctx.fillText(skill.name, boxX + 68, rowY);

        // Studio Brass 5-point Stars on Right
        ctx.textAlign = 'right';
        ctx.font = '26px sans-serif';
        ctx.fillStyle = p.brass;
        ctx.fillText(skill.stars, boxX + boxW - 32, rowY);
      });

      // 6. Monospace Attribute Stats Tickers
      const barsProgress = Math.max(0, Math.min(1, options.barsProgress ?? 1.0));
      const statsY = 1104;
      const statColW = 298;
      const statColH = 196;
      const statGap = 22;
      const statColR = 16;

      const statColumns = [
        { title: 'PERF // 60FPS', score: perfScore },
        { title: 'ARCH // CLEAN', score: archScore },
        { title: 'CODE // KMP', score: codeScore },
      ];

      statColumns.forEach((stat, i) => {
        const colX = boxX + i * (statColW + statGap);

        ctx.fillStyle = p.wellFill;
        CardTextureGenerator.drawRoundedRect(ctx, colX, statsY, statColW, statColH, statColR);
        ctx.fill();

        ctx.strokeStyle = p.wellStroke;
        ctx.lineWidth = 1.2;
        CardTextureGenerator.drawRoundedRect(ctx, colX, statsY, statColW, statColH, statColR);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 18px "JetBrains Mono", monospace';
        ctx.fillStyle = p.inkMuted;
        ctx.fillText(stat.title, colX + statColW / 2, statsY + 38);

        const currentScore = Math.round(stat.score * barsProgress);
        ctx.font = 'bold 44px "JetBrains Mono", monospace';
        ctx.fillStyle = p.inkPrimary;
        ctx.fillText(String(currentScore), colX + statColW / 2, statsY + 104);

        const barMargin = 28;
        const barW = statColW - barMargin * 2;
        const barH = 10;
        const barX = colX + barMargin;
        const barY = statsY + 152;
        const barR = 5;

        ctx.fillStyle = p.trackFill;
        CardTextureGenerator.drawRoundedRect(ctx, barX, barY, barW, barH, barR);
        ctx.fill();

        const fillW = Math.max(0, Math.min(barW, ((stat.score * barsProgress) / 100) * barW));
        if (fillW > 0) {
          ctx.fillStyle = p.primary;
          CardTextureGenerator.drawRoundedRect(ctx, barX, barY, fillW, barH, barR);
          ctx.fill();
        }
      });

      // 7. Accreditation Footer
      ctx.strokeStyle = p.outerBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxX, 1342);
      ctx.lineTo(boxX + boxW, 1342);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '15px "JetBrains Mono", monospace';
      ctx.fillStyle = p.inkMuted;
      ctx.fillText(
        'BENHA UNIVERSITY B.SC. (CS) • ITI SMART VILLAGE 9-MONTH DIPLOMA • 2026',
        525,
        1380
      );

      // 8. Frosted Atelier Shroud, Brass Seal & Diagonal Foil Wipe
      const veilOpacity = Math.max(0, Math.min(1, options.veilOpacity ?? 0.0));
      const foilWipeProgress = Math.max(0, Math.min(1, options.foilWipeProgress ?? 0.0));

      if (veilOpacity > 0.001) {
        ctx.save();

        if (foilWipeProgress > 0 && foilWipeProgress < 1) {
          const rad = (-35 * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);

          const p0 = 0;
          const p1 = 1050 * cos;
          const p2 = 1470 * sin;
          const p3 = 1050 * cos + 1470 * sin;
          const minP = Math.min(p0, p1, p2, p3);
          const maxP = Math.max(p0, p1, p2, p3);
          const foilBandWidth = 240;
          const bandOffset = foilBandWidth * 1.5;
          const startP = minP - bandOffset;
          const endP = maxP + bandOffset;
          const currentP = startP + foilWipeProgress * (endP - startP);

          ctx.save();
          ctx.translate(525, 735);
          ctx.rotate(rad);
          const centerP = 525 * cos + 735 * sin;
          const localCut = currentP - centerP;

          ctx.beginPath();
          if (typeof ctx.rect === 'function') {
            ctx.rect(localCut, -1800, 3600, 3600);
          } else {
            ctx.moveTo(localCut, -1800);
            ctx.lineTo(localCut + 3600, -1800);
            ctx.lineTo(localCut + 3600, 1800);
            ctx.lineTo(localCut, 1800);
            ctx.closePath();
          }
          if (typeof ctx.clip === 'function') {
            ctx.clip();
          }

          ctx.fillStyle = `rgba(${p.shroudRgb}, ${veilOpacity * 0.98})`;
          ctx.fillRect(-2000, -2000, 4000, 4000);

          ctx.restore();

          ctx.save();
          ctx.translate(525, 735);
          ctx.rotate(rad);

          const grad = ctx.createLinearGradient(
            localCut - foilBandWidth / 2,
            0,
            localCut + foilBandWidth / 2,
            0
          );
          grad.addColorStop(0, 'rgba(222, 175, 86, 0)');
          grad.addColorStop(0.25, `rgba(222, 175, 86, ${0.35 * veilOpacity})`);
          grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * veilOpacity})`);
          grad.addColorStop(0.75, `rgba(23, 83, 203, ${0.40 * veilOpacity})`);
          grad.addColorStop(1, 'rgba(23, 83, 203, 0)');

          ctx.fillStyle = grad;
          ctx.fillRect(localCut - foilBandWidth / 2, -1800, foilBandWidth, 3600);

          ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * veilOpacity})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(localCut, -1800);
          ctx.lineTo(localCut, 1800);
          ctx.stroke();

          ctx.restore();
        } else if (foilWipeProgress <= 0) {
          ctx.fillStyle = `rgba(${p.shroudRgb}, ${veilOpacity * 0.98})`;
          CardTextureGenerator.drawRoundedRect(ctx, 0, 0, 1050, 1470, CardTextureGenerator.CARD_CORNER_RADIUS);
          ctx.fill();

          ctx.strokeStyle = p.outerBorder;
          ctx.lineWidth = 2.5;
          CardTextureGenerator.drawRoundedRect(ctx, 28, 28, 1050 - 56, 1470 - 56, CardTextureGenerator.computeConcentricRadius(CardTextureGenerator.CARD_CORNER_RADIUS, 28));
          ctx.stroke();

          const sealX = 525;
          const sealY = 735;

          ctx.strokeStyle = p.brass;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(sealX, sealY, 190, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = p.outerBorder;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sealX, sealY, 150, 0, Math.PI * 2);
          ctx.stroke();

          // Centered Z-in-a-box brand crest seal
          ctx.save();
          ctx.translate(sealX, sealY);
          ctx.scale(6, 6);
          ctx.translate(-12, -12);
          ctx.strokeStyle = p.brass;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          drawRoundedRect(ctx, 3, 3, 18, 18, 5);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(8, 9);
          ctx.lineTo(16, 9);
          ctx.lineTo(8, 15);
          ctx.lineTo(16, 15);
          ctx.stroke();
          ctx.restore();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = 'bold 22px "JetBrains Mono", monospace';
          ctx.fillStyle = p.brass;
          ctx.fillText('RESTRICTED ACCESS // CANDIDATE DOSSIER', sealX, sealY + 240);

          ctx.font = '16px "JetBrains Mono", monospace';
          ctx.fillStyle = p.inkMuted;
          ctx.fillText('LEVEL 5 CLEARANCE REQUIRED', sealX, sealY + 275);
        }

        ctx.restore();
      }

      ctx.restore();
  }
}
