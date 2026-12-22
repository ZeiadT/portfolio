import type { ThemeMode } from '@/domain/types';

export interface WaveDividerCanvasOptions {
  phaseOffset?: number;
  initialTheme?: ThemeMode;
  reducedMotion?: boolean;
}

/**
 * Hairline dual-crest Canvas 2D wave divider.
 * Amplitude swells gently with scroll velocity and settles to calm water when idle.
 */
export class WaveDividerCanvas {
  private readonly phaseOffset: number;
  private readonly reducedMotionOverride?: boolean;
  private theme: ThemeMode;

  private container: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private width = 0;
  private height = 36;
  private scrollVelocity = 0;
  private reducedMotion = false;

  constructor(options: WaveDividerCanvasOptions = {}) {
    this.phaseOffset = options.phaseOffset ?? 0;
    this.theme = options.initialTheme ?? 'light';
    this.reducedMotionOverride = options.reducedMotion;
  }

  public mount(container: HTMLElement): void {
    this.destroy();
    this.container = container;
    this.reducedMotion =
      this.reducedMotionOverride ??
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-wave-divider', 'true');
    canvas.className = 'block w-full h-9 pointer-events-none';
    container.appendChild(canvas);
    this.canvas = canvas;

    try {
      this.ctx = canvas.getContext('2d');
    } catch {
      this.ctx = null;
    }

    this.resize();
    this.draw(0);
  }

  public setTheme(mode: ThemeMode): void {
    this.theme = mode;
  }

  public setScrollVelocity(velocity: number): void {
    this.scrollVelocity = Number.isFinite(velocity) ? velocity : 0;
  }

  public resize(): void {
    if (!this.container || !this.canvas) return;
    const rect = this.container.getBoundingClientRect();
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    this.width = Math.max(0, rect.width);
    this.height = Math.max(1, rect.height || 36);

    if (this.width <= 0) return;

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public draw(elapsedSeconds: number): void {
    if (!this.ctx || this.width <= 0) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const midY = this.height * 0.5;
    const isDark = this.theme === 'dark';
    const amp = this.reducedMotion ? 0 : Math.min(11, 2.2 + Math.abs(this.scrollVelocity) * 0.25);
    const t = this.reducedMotion ? 0 : elapsedSeconds;

    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      ctx.strokeStyle =
        layer === 0
          ? isDark
            ? 'rgba(119, 171, 247, 0.32)'
            : 'rgba(23, 83, 203, 0.22)'
          : isDark
            ? 'rgba(241, 239, 235, 0.08)'
            : 'rgba(15, 19, 25, 0.08)';
      ctx.lineWidth = layer === 0 ? 1.25 : 1;

      for (let x = 0; x <= this.width; x += 8) {
        const u = x / Math.max(this.width, 1);
        const envelope = Math.sin(u * Math.PI);
        const y =
          midY +
          Math.sin(u * Math.PI * (3 + layer) + t * (1.1 + layer * 0.5) + this.phaseOffset) *
            amp *
            envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  public destroy(): void {
    if (this.canvas?.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.container = null;
    this.width = 0;
  }
}
