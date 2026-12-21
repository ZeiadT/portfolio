import * as THREE from 'three';
import type { Project, ThemeMode } from '@/domain/types';
import { getStudioPalette, resolveProjectAccent } from '@/data/studioPalettes';

export interface ProjectCardTextureOptions {
  width?: number;
  height?: number;
  theme?: ThemeMode;
}

/**
 * Draws a rounded rectangle path compatible with all 2D canvas implementations
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, (Math.PI * 3) / 2);
  ctx.closePath();
}

/**
 * ProjectCardTexture
 *
 * Dual-mode Canvas 16:9 texture generator for project cards on the 3D carousel track.
 * Clips strictly to a rounded rectangle plate so corners remain crisp in Light Mode.
 */
export class ProjectCardTexture {
  private project: Project;
  private width: number;
  private height: number;
  private theme: ThemeMode;
  private dpr: number;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private texture: THREE.CanvasTexture;
  private disposed = false;

  constructor(
    project: Project,
    widthOrOptions: number | ProjectCardTextureOptions = 1280,
    height?: number
  ) {
    this.project = project;
    if (typeof widthOrOptions === 'object' && widthOrOptions !== null) {
      this.width = widthOrOptions.width ?? 1280;
      this.height =
        widthOrOptions.height !== undefined
          ? widthOrOptions.height
          : Math.round((this.width * 9) / 16);
      this.theme = widthOrOptions.theme ?? 'light';
    } else {
      this.width = widthOrOptions;
      this.height = height !== undefined ? height : Math.round((this.width * 9) / 16);
      this.theme = 'light';
    }

    this.dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    this.ctx = this.canvas.getContext('2d');

    this.render();

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.needsUpdate = true;
  }

  public getTheme(): ThemeMode {
    return this.theme;
  }

  public getTexture(): THREE.CanvasTexture {
    return this.texture;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public update(): void {
    if (this.disposed) return;
    this.render();
    this.texture.needsUpdate = true;
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.width;
    const h = this.height;
    const palette = getStudioPalette(this.theme);
    const accent = resolveProjectAccent(this.project, this.theme);
    const plate = palette.cardPlate;
    const outerRadius = 28;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, w, h);

    // Clip entire plate to rounded silhouette so zero sharp corners bleed in Light Mode
    drawRoundedRect(ctx, 0, 0, w, h, outerRadius);
    ctx.clip();

    // 1. Base Gradient Background (Porcelain in Light Mode / Mineral Slate in Dark Mode)
    const bgGradient = ctx.createLinearGradient(0, 0, 0, h);
    bgGradient.addColorStop(0, plate.gradStart);
    bgGradient.addColorStop(1, plate.gradEnd);
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle Dual-Mode Accent Wash
    ctx.save();
    const glowX = w * 0.85;
    const glowY = h * 0.2;
    const ambientGlow = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, h * 0.65);
    ambientGlow.addColorStop(0, this.theme === 'light' ? `${accent}1a` : `${accent}2b`);
    ambientGlow.addColorStop(0.5, `${accent}0a`);
    ambientGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ambientGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 3. Outer Perimeter Ring + Top Specular Highlight
    ctx.save();
    ctx.strokeStyle = plate.outerBorder;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 1, 1, w - 2, h - 2, outerRadius - 1);
    ctx.stroke();

    const pad = 24;
    const innerW = w - pad * 2;
    const innerH = h - pad * 2;
    const innerRadius = 20;

    ctx.strokeStyle = plate.outerBorder;
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, pad, pad, innerW, innerH, innerRadius);
    ctx.stroke();

    ctx.strokeStyle = plate.innerHighlight;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad + innerRadius, pad + 0.5);
    ctx.lineTo(pad + innerW - innerRadius, pad + 0.5);
    ctx.stroke();
    ctx.restore();

    // 4. Header Bar: Category Badge, Accent Bar, and Year
    const headerY = pad + 44;
    const headerX = pad + 36;

    const categoryText = this.project.category.toUpperCase();
    ctx.font = '600 14px "JetBrains Mono", monospace, sans-serif';
    const catMetrics = ctx.measureText(categoryText);
    const catTextW = catMetrics?.width || categoryText.length * 9;
    const catBadgeW = catTextW + 36;
    const catBadgeH = 28;

    ctx.save();
    ctx.fillStyle = plate.chipFill;
    ctx.strokeStyle = plate.chipBorder;
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, headerX, headerY, catBadgeW, catBadgeH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(headerX + 13, headerY + catBadgeH / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.inkPrimary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(categoryText, headerX + 24, headerY + catBadgeH / 2 + 0.5);
    ctx.restore();

    // Accent Pill Indicator beside Category
    const accentPillX = headerX + catBadgeW + 12;
    ctx.save();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, accentPillX, headerY + 4, 28, 20, 10);
    ctx.fill();
    ctx.restore();

    // Year Badge (Right aligned)
    ctx.save();
    ctx.font = '600 16px "JetBrains Mono", monospace, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.inkMuted;
    ctx.fillText(this.project.year, w - pad - 36, headerY + catBadgeH / 2);
    ctx.restore();

    // 5. Main Content: Title, Accent Line, Subtitle, Description
    const contentX = headerX;
    const titleY = headerY + 130;

    ctx.save();
    ctx.font = '700 68px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.inkPrimary;
    ctx.fillText(this.project.title, contentX, titleY);

    ctx.fillStyle = accent;
    drawRoundedRect(ctx, contentX, titleY + 16, 72, 4, 2);
    ctx.fill();
    ctx.restore();

    const subtitleY = titleY + 68;
    ctx.save();
    ctx.font = '500 28px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.inkPrimary;
    ctx.fillText(this.project.subtitle, contentX, subtitleY);
    ctx.restore();

    if (this.project.description) {
      const descY = subtitleY + 44;
      ctx.save();
      ctx.font = '400 20px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = palette.inkSecondary;

      const maxDescChars = 80;
      const descText =
        this.project.description.length > maxDescChars
          ? `${this.project.description.slice(0, maxDescChars)}...`
          : this.project.description;
      ctx.fillText(descText, contentX, descY);
      ctx.restore();
    }

    // 6. Bottom Tags Row
    const tagBottomY = h - pad - 60;
    let currentTagX = contentX;

    for (const tag of this.project.tags) {
      ctx.save();
      ctx.font = '500 15px "JetBrains Mono", monospace, sans-serif';
      const tagMetrics = ctx.measureText(tag);
      const tagTextW = tagMetrics?.width || tag.length * 9;
      const tagPadX = 14;
      const tagBadgeW = tagTextW + tagPadX * 2;
      const tagBadgeH = 32;

      ctx.fillStyle = plate.chipFill;
      ctx.strokeStyle = plate.chipBorder;
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, currentTagX, tagBottomY, tagBadgeW, tagBadgeH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.inkSecondary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, currentTagX + tagPadX, tagBottomY + tagBadgeH / 2);
      ctx.restore();

      currentTagX += tagBadgeW + 10;
    }

    ctx.restore();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.texture.dispose();

    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    this.canvas.width = 0;
    this.canvas.height = 0;
    this.ctx = null;
  }
}
