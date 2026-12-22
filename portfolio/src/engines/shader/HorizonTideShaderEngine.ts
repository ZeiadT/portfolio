import { getStudioPalette } from '@/data/studioPalettes';
import type { Engine, ThemeMode } from '@/domain/types';
import {
  HORIZON_TIDE_FRAG,
  HORIZON_TIDE_VERT,
  hexToRgbNormalized,
} from './horizonTideShaders';

export interface HorizonTideShaderOptions {
  initialTheme?: ThemeMode;
  reducedMotion?: boolean;
}

export interface HorizonTideShaderState {
  theme: ThemeMode;
  time: number;
  pointerX: number;
  pulse: number;
  reducedMotion: number;
  isPaused: boolean;
  isFallback: boolean;
}

interface UniformLocations {
  uTime: WebGLUniformLocation | null;
  uResolution: WebGLUniformLocation | null;
  uPointerX: WebGLUniformLocation | null;
  uPulse: WebGLUniformLocation | null;
  uLightMode: WebGLUniformLocation | null;
  uAlphaScale: WebGLUniformLocation | null;
  uFloorBaseAlpha: WebGLUniformLocation | null;
  uColorDeep: WebGLUniformLocation | null;
  uColorMid: WebGLUniformLocation | null;
  uColorCrest: WebGLUniformLocation | null;
}

/**
 * Lightweight raw WebGL Horizon Tide shader engine.
 * Designed to stay flush at bottom: 0 with premultiplied alpha so neither
 * Light Warm Alabaster nor Dark Mineral Slate develops gray fringes or gaps.
 */
export class HorizonTideShaderEngine implements Engine {
  public readonly id = 'horizon-tide-shader';

  private theme: ThemeMode;
  private readonly reducedMotionOverride?: boolean;

  private container: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private fallbackEl: HTMLElement | null = null;

  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vertShader: WebGLShader | null = null;
  private fragShader: WebGLShader | null = null;
  private buffer: WebGLBuffer | null = null;
  private uniforms: UniformLocations | null = null;

  private resizeObserver: ResizeObserver | null = null;
  private mediaQuery: MediaQueryList | null = null;
  private animFrameId: number | null = null;
  private lastTimestampMs: number | null = null;

  private isMounted = false;
  private isPaused = false;
  private isFallback = false;

  private time = 0;
  private pointerX = 0.5;
  private targetPointerX = 0.5;
  private pulse = 0;
  private reducedMotion = 0;

  constructor(options: HorizonTideShaderOptions = {}) {
    this.theme = options.initialTheme ?? 'light';
    this.reducedMotionOverride = options.reducedMotion;
  }

  public mount(container: HTMLElement): void {
    if (this.isMounted) {
      this.destroy();
    }

    this.container = container;
    this.isMounted = true;
    this.isPaused = false;
    this.isFallback = false;
    this.time = 0;
    this.pointerX = 0.5;
    this.targetPointerX = 0.5;
    this.pulse = 0;
    this.lastTimestampMs = null;

    this.setupReducedMotionListener();
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(container);
    }

    if (!this.initWebGL(container)) {
      this.mountCssFallback(container);
    }

    this.applyThemeUniforms();
    this.resize();

    if (!this.isFallback) {
      this.renderFrame();
      this.startLoop();
    }
  }

  public setTheme(mode: ThemeMode): void {
    this.theme = mode;
    this.applyThemeUniforms();
    if (this.isFallback && this.fallbackEl) {
      this.applyFallbackGradient(this.fallbackEl);
    } else if (!this.isPaused) {
      this.renderFrame();
    }
  }

  public triggerPulse(intensity = 1.0): void {
    if (!Number.isFinite(intensity) || intensity <= 0) return;
    this.pulse = Math.min(1.6, this.pulse + intensity);
    if (!this.isFallback && !this.isPaused) {
      this.renderFrame();
    }
  }

  public pause(): void {
    this.isPaused = true;
    this.stopLoop();
  }

  public resume(): void {
    if (!this.isMounted || this.isFallback) {
      this.isPaused = false;
      return;
    }
    this.isPaused = false;
    this.lastTimestampMs = null;
    this.startLoop();
  }

  public resize(): void {
    if (!this.container || !this.canvas || !this.gl || this.isFallback) return;

    const rect = this.container.getBoundingClientRect();
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const width = Math.max(1, Math.floor(rect.width * dpr));
    const height = Math.max(1, Math.floor(rect.height * dpr));

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.gl.viewport(0, 0, width, height);
    if (this.uniforms?.uResolution) {
      this.gl.uniform2f(this.uniforms.uResolution, width, height);
    }
    this.renderFrame();
  }

  public getState(): HorizonTideShaderState {
    return {
      theme: this.theme,
      time: this.time,
      pointerX: this.pointerX,
      pulse: this.pulse,
      reducedMotion: this.reducedMotion,
      isPaused: this.isPaused,
      isFallback: this.isFallback,
    };
  }

  public destroy(): void {
    this.stopLoop();
    this.isMounted = false;
    this.isPaused = false;

    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('pointermove', this.onPointerMove);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.mediaQuery) {
      if (typeof this.mediaQuery.removeEventListener === 'function') {
        this.mediaQuery.removeEventListener('change', this.onMotionPreferenceChange);
      } else if (typeof this.mediaQuery.removeListener === 'function') {
        this.mediaQuery.removeListener(this.onMotionPreferenceChange);
      }
      this.mediaQuery = null;
    }

    if (this.gl) {
      if (this.buffer) this.gl.deleteBuffer(this.buffer);
      if (this.vertShader) this.gl.deleteShader(this.vertShader);
      if (this.fragShader) this.gl.deleteShader(this.fragShader);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }

    this.buffer = null;
    this.vertShader = null;
    this.fragShader = null;
    this.program = null;
    this.uniforms = null;
    this.gl = null;

    if (this.canvas?.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
    this.canvas = null;

    if (this.fallbackEl?.parentElement) {
      this.fallbackEl.parentElement.removeChild(this.fallbackEl);
    }
    this.fallbackEl = null;

    if (this.container) {
      this.container.removeAttribute('data-shader-fallback');
      this.container = null;
    }

    this.isFallback = false;
    this.pulse = 0;
    this.time = 0;
    this.pointerX = 0.5;
    this.targetPointerX = 0.5;
  }

  private setupReducedMotionListener(): void {
    if (this.reducedMotionOverride !== undefined) {
      this.reducedMotion = this.reducedMotionOverride ? 1 : 0;
      return;
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      this.reducedMotion = 0;
      return;
    }

    this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.mediaQuery.matches ? 1 : 0;

    if (typeof this.mediaQuery.addEventListener === 'function') {
      this.mediaQuery.addEventListener('change', this.onMotionPreferenceChange);
    } else if (typeof this.mediaQuery.addListener === 'function') {
      this.mediaQuery.addListener(this.onMotionPreferenceChange);
    }
  }

  private onMotionPreferenceChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches ? 1 : 0;
    if (this.reducedMotion === 1) {
      this.time = 0;
      this.renderFrame();
    }
  };

  private onWindowResize = (): void => {
    this.resize();
  };

  private onPointerMove = (event: PointerEvent): void => {
    const w = typeof window !== 'undefined' ? Math.max(window.innerWidth, 1) : 1;
    this.targetPointerX = Math.max(0, Math.min(1, event.clientX / w));
  };

  private compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private initWebGL(container: HTMLElement): boolean {
    if (typeof document === 'undefined') return false;

    const canvas = document.createElement('canvas');
    canvas.className = 'pointer-events-none absolute inset-0 w-full h-full block';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      canvas.remove();
      return false;
    }

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, HORIZON_TIDE_VERT);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, HORIZON_TIDE_FRAG);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      canvas.remove();
      return false;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      canvas.remove();
      return false;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      canvas.remove();
      return false;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    this.canvas = canvas;
    this.gl = gl;
    this.program = program;
    this.vertShader = vs;
    this.fragShader = fs;
    this.buffer = buffer;
    this.uniforms = {
      uTime: gl.getUniformLocation(program, 'uTime'),
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uPointerX: gl.getUniformLocation(program, 'uPointerX'),
      uPulse: gl.getUniformLocation(program, 'uPulse'),
      uLightMode: gl.getUniformLocation(program, 'uLightMode'),
      uAlphaScale: gl.getUniformLocation(program, 'uAlphaScale'),
      uFloorBaseAlpha: gl.getUniformLocation(program, 'uFloorBaseAlpha'),
      uColorDeep: gl.getUniformLocation(program, 'uColorDeep'),
      uColorMid: gl.getUniformLocation(program, 'uColorMid'),
      uColorCrest: gl.getUniformLocation(program, 'uColorCrest'),
    };

    return true;
  }

  private applyThemeUniforms(): void {
    if (!this.gl || !this.uniforms) return;
    const tide = getStudioPalette(this.theme).horizonTide;
    const [dr, dg, db] = hexToRgbNormalized(tide.deep);
    const [mr, mg, mb] = hexToRgbNormalized(tide.mid);
    const [cr, cg, cb] = hexToRgbNormalized(tide.crest);

    this.gl.uniform1f(this.uniforms.uLightMode, tide.lightModeFactor);
    this.gl.uniform1f(this.uniforms.uAlphaScale, tide.alphaScale);
    this.gl.uniform1f(this.uniforms.uFloorBaseAlpha, tide.floorBaseAlpha);
    this.gl.uniform3f(this.uniforms.uColorDeep, dr, dg, db);
    this.gl.uniform3f(this.uniforms.uColorMid, mr, mg, mb);
    this.gl.uniform3f(this.uniforms.uColorCrest, cr, cg, cb);
  }

  private mountCssFallback(container: HTMLElement): void {
    this.isFallback = true;
    container.setAttribute('data-shader-fallback', 'true');
    const el = document.createElement('div');
    el.setAttribute('data-horizon-tide-fallback', 'true');
    el.setAttribute('aria-hidden', 'true');
    el.className = 'pointer-events-none absolute inset-0 w-full h-full';
    this.applyFallbackGradient(el);
    container.appendChild(el);
    this.fallbackEl = el;
  }

  private applyFallbackGradient(el: HTMLElement): void {
    if (this.theme === 'dark') {
      el.style.background =
        'radial-gradient(ellipse 95% 85% at 50% 100%, rgba(41,102,204,0.34) 0%, rgba(119,171,247,0.14) 44%, rgba(10,12,17,0) 80%)';
    } else {
      el.style.background =
        'radial-gradient(ellipse 95% 85% at 50% 100%, rgba(23,83,203,0.18) 0%, rgba(199,216,255,0.28) 42%, rgba(249,247,243,0) 80%)';
    }
  }

  private startLoop(): void {
    if (this.animFrameId !== null || typeof requestAnimationFrame === 'undefined') return;
    this.animFrameId = requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.animFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private tick = (timestamp: number): void => {
    this.animFrameId = null;
    if (!this.isMounted || this.isPaused || this.isFallback) return;

    const dt =
      this.lastTimestampMs === null
        ? 0.016
        : Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestampMs) / 1000));
    this.lastTimestampMs = timestamp;

    if (this.reducedMotion === 0) {
      this.time += dt;
    }
    this.pointerX += (this.targetPointerX - this.pointerX) * 0.06;
    this.pulse = Math.max(0, this.pulse - dt * 0.85);

    this.renderFrame();
    this.startLoop();
  };

  private renderFrame(): void {
    if (!this.gl || !this.uniforms || this.isFallback) return;
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    this.gl.uniform1f(this.uniforms.uTime, this.time);
    this.gl.uniform1f(this.uniforms.uPointerX, this.pointerX);
    this.gl.uniform1f(this.uniforms.uPulse, this.pulse);
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
  }
}
