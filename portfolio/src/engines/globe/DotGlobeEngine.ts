import * as THREE from 'three';
import type { Engine, ThemeMode } from '@/domain/types';
import { getStudioPalette } from '@/data/studioPalettes';
import {
  DEFAULT_BASE_COLOR,
  DEFAULT_GLOW_COLOR,
  parseGlobeColor,
  resolveDotColors,
} from './geoMath';
import { createGlobeBackdropMaterial, createGlobeDotsMaterial } from './globeShaders';
import type { DotGlobeEngineOptions, GlobeColorRule, GlobeDot, GlobeRgb } from './types';
import { EGYPT_FOCUS_PHI, createEgyptColorRule, sampleLandDots } from './worldLandData';

const BASE_SPHERE_RADIUS = 0.8;
const DEFAULT_MAP_SAMPLES = 16000;
const DEFAULT_SCALE = 1.2;
const DEFAULT_THETA = 0.3;
const DEFAULT_AUTO_ROTATE_SPEED = 0.001;
const DEFAULT_DOT_SIZE = 3.2;
const DEFAULT_DIFFUSE = 1.2;
const DEFAULT_MAP_BRIGHTNESS = 6;
const DEFAULT_OPACITY = 1;
const DRAG_SENSITIVITY = 200;

/**
 * Self-contained 3D dotted globe engine built with Three.js Points + ShaderMaterial.
 * Supports per-dot and geographic region coloring via ordered GlobeColorRule layers.
 */
export class DotGlobeEngine implements Engine {
  public readonly id = 'dot-globe';

  private themeMode: ThemeMode;
  private sphereBaseColor: GlobeRgb;
  private baseColor: GlobeRgb;
  private glowColor: GlobeRgb;
  private colorRules: ReadonlyArray<GlobeColorRule>;
  private readonly usesCustomColorRules: boolean;
  private readonly mapSamples: number;
  private readonly dotSize: number;
  private readonly scale: number;
  private readonly initialPhi: number;
  private readonly autoRotateSpeed: number;
  private readonly diffuse: number;
  private readonly mapBrightness: number;
  private readonly opacity: number;
  private readonly interactive: boolean;
  private prefersReducedMotion = false;

  private phi: number;
  private theta: number;
  private pointerStartX: number | null = null;
  private pointerOffset = 0;

  private container: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ownsCanvas = false;
  private dots: GlobeDot[] = [];

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.OrthographicCamera | null = null;
  private backdropGeo: THREE.PlaneGeometry | null = null;
  private backdropMat: THREE.ShaderMaterial | null = null;
  private pointsGeo: THREE.BufferGeometry | null = null;
  private pointsMat: THREE.ShaderMaterial | null = null;
  private colorAttr: THREE.BufferAttribute | null = null;
  private accentAttr: THREE.BufferAttribute | null = null;

  private animFrameId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(options: DotGlobeEngineOptions = {}) {
    this.themeMode = options.theme ?? 'light';
    const palette = getStudioPalette(this.themeMode);
    this.sphereBaseColor = parseGlobeColor(
      options.sphereBaseColor,
      parseGlobeColor(palette.globe.sphereBase, DEFAULT_BASE_COLOR)
    );
    this.baseColor = parseGlobeColor(
      options.baseColor,
      parseGlobeColor(palette.globe.landDot, DEFAULT_BASE_COLOR)
    );
    this.glowColor = parseGlobeColor(
      options.glowColor,
      parseGlobeColor(palette.globe.rimGlow, DEFAULT_GLOW_COLOR)
    );
    this.usesCustomColorRules = options.colorRules !== undefined;
    this.colorRules = options.colorRules ?? [];
    this.mapSamples = options.mapSamples ?? DEFAULT_MAP_SAMPLES;
    this.dotSize = options.dotSize ?? DEFAULT_DOT_SIZE;
    this.scale = options.scale ?? DEFAULT_SCALE;
    this.initialPhi = options.initialPhi ?? EGYPT_FOCUS_PHI;
    this.theta = options.theta ?? DEFAULT_THETA;
    this.autoRotateSpeed = options.autoRotateSpeed ?? DEFAULT_AUTO_ROTATE_SPEED;
    this.diffuse = options.diffuse ?? DEFAULT_DIFFUSE;
    this.mapBrightness = options.mapBrightness ?? DEFAULT_MAP_BRIGHTNESS;
    this.opacity = options.opacity ?? DEFAULT_OPACITY;
    this.interactive = options.interactive ?? true;
    this.phi = this.initialPhi;
  }

  public mount(container: HTMLElement): void {
    if (this.container) {
      this.destroy();
    }

    this.container = container;
    this.phi = this.initialPhi;
    this.pointerStartX = null;
    this.pointerOffset = 0;

    const existingCanvas = container.querySelector<HTMLCanvasElement>('canvas');
    if (existingCanvas) {
      this.canvas = existingCanvas;
      this.ownsCanvas = false;
    } else {
      const created = document.createElement('canvas');
      created.className = 'w-full h-full touch-none';
      created.style.width = '100%';
      created.style.height = '100%';
      container.appendChild(created);
      this.canvas = created;
      this.ownsCanvas = true;
    }

    if (this.interactive) {
      this.canvas.style.cursor = 'grab';
      this.canvas.addEventListener('pointerdown', this.onPointerDown);
      this.canvas.addEventListener('pointermove', this.onPointerMove);
      this.canvas.addEventListener('pointerup', this.onPointerUp);
      this.canvas.addEventListener('pointercancel', this.onPointerUp);
      this.canvas.addEventListener('pointerleave', this.onPointerUp);
    }

    window.addEventListener('resize', this.onWindowResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(container);
    }

    this.dots = sampleLandDots(this.mapSamples);
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.initWebGL();
    this.resize();
    this.renderFrame();
    if (this.renderer) {
      this.startLoop();
    }
  }

  private initWebGL(): void {
    if (!this.canvas || typeof document === 'undefined') {
      return;
    }

    const probeCanvas = document.createElement('canvas');
    const hasWebGL = Boolean(
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl')
    );
    if (!hasWebGL) {
      this.renderer = null;
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setClearColor(0x000000, 0);
    } catch {
      this.renderer = null;
      return;
    }

    const radius = BASE_SPHERE_RADIUS * this.scale;
    const dpr = this.getDevicePixelRatio();

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);

    // 1. Studio sphere + Fresnel rim + atmospheric halo backdrop
    const lightMode = this.themeMode === 'light' ? 1.0 : 0.0;
    const quadSpan = radius * 2.8;
    this.backdropGeo = new THREE.PlaneGeometry(quadSpan, quadSpan);
    this.backdropMat = createGlobeBackdropMaterial({
      radius,
      baseColor: this.sphereBaseColor,
      glowColor: this.glowColor,
      opacity: this.opacity,
      lightMode,
    });
    const backdropMesh = new THREE.Mesh(this.backdropGeo, this.backdropMat);
    backdropMesh.renderOrder = 0;
    this.scene.add(backdropMesh);

    // 2. Fibonacci land dots with per-dot color & accent attributes
    const positions = new Float32Array(this.dots.length * 3);
    for (let i = 0; i < this.dots.length; i++) {
      const p = this.dots[i].position;
      const offset = i * 3;
      positions[offset] = p[0];
      positions[offset + 1] = p[1];
      positions[offset + 2] = p[2];
    }

    const { colors, accentFlags } = resolveDotColors(this.dots, this.colorRules, this.baseColor);

    this.pointsGeo = new THREE.BufferGeometry();
    this.pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.colorAttr = new THREE.BufferAttribute(colors, 3);
    this.accentAttr = new THREE.BufferAttribute(accentFlags, 1);
    this.pointsGeo.setAttribute('aColor', this.colorAttr);
    this.pointsGeo.setAttribute('aAccent', this.accentAttr);

    this.pointsMat = createGlobeDotsMaterial({
      phi: this.getEffectivePhi(),
      theta: this.theta,
      radius,
      dotSize: this.dotSize,
      pixelRatio: dpr,
      mapBrightness: this.mapBrightness,
      diffuse: this.diffuse,
      opacity: this.opacity,
      lightMode,
    });
    const pointsMesh = new THREE.Points(this.pointsGeo, this.pointsMat);
    pointsMesh.renderOrder = 1;
    this.scene.add(pointsMesh);
  }

  public setStudioTheme(mode: ThemeMode): void {
    this.themeMode = mode;
    const palette = getStudioPalette(mode);
    this.sphereBaseColor = parseGlobeColor(palette.globe.sphereBase, DEFAULT_BASE_COLOR);
    this.baseColor = parseGlobeColor(palette.globe.landDot, DEFAULT_BASE_COLOR);
    this.glowColor = parseGlobeColor(palette.globe.rimGlow, DEFAULT_GLOW_COLOR);
    const lightMode = palette.globe.lightModeFactor;

    if (this.backdropMat) {
      this.backdropMat.uniforms.uBaseColor.value.set(...this.sphereBaseColor);
      this.backdropMat.uniforms.uGlowColor.value.set(...this.glowColor);
      this.backdropMat.uniforms.uLightMode.value = lightMode;
    }
    if (this.pointsMat) {
      this.pointsMat.uniforms.uLightMode.value = lightMode;
    }

    const nextRules = this.usesCustomColorRules
      ? this.colorRules.map((rule) =>
          rule.id === 'egypt' ? createEgyptColorRule(palette.globe.egyptDot) : rule
        )
      : [createEgyptColorRule(palette.globe.egyptDot)];

    this.setColorRules(nextRules);
  }

  public setColorRules(rules: ReadonlyArray<GlobeColorRule>): void {
    this.colorRules = rules;
    if (!this.colorAttr || !this.accentAttr || this.dots.length === 0) {
      return;
    }

    const { colors, accentFlags } = resolveDotColors(this.dots, this.colorRules, this.baseColor);
    (this.colorAttr.array as Float32Array).set(colors);
    (this.accentAttr.array as Float32Array).set(accentFlags);
    this.colorAttr.needsUpdate = true;
    this.accentAttr.needsUpdate = true;
    this.renderFrame();
  }

  public setRotation(phi: number, theta?: number): void {
    this.phi = phi;
    this.pointerOffset = 0;
    if (theta !== undefined) {
      this.theta = theta;
    }
    this.renderFrame();
  }

  public getPhi(): number {
    return this.getEffectivePhi();
  }

  public getTheta(): number {
    return this.theta;
  }

  public getDots(): ReadonlyArray<GlobeDot> {
    return this.dots;
  }

  public resize(): void {
    if (!this.canvas || !this.renderer || !this.camera) {
      return;
    }

    const width =
      this.container?.clientWidth ||
      this.canvas.clientWidth ||
      this.canvas.offsetWidth ||
      300;
    const height =
      this.container?.clientHeight ||
      this.canvas.clientHeight ||
      this.canvas.offsetHeight ||
      300;

    const dpr = this.getDevicePixelRatio();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    const aspect = width / Math.max(height, 1);
    if (aspect >= 1) {
      this.camera.left = -aspect;
      this.camera.right = aspect;
      this.camera.top = 1;
      this.camera.bottom = -1;
    } else {
      this.camera.left = -1;
      this.camera.right = 1;
      this.camera.top = 1 / aspect;
      this.camera.bottom = -1 / aspect;
    }
    this.camera.updateProjectionMatrix();

    if (this.pointsMat) {
      this.pointsMat.uniforms.uPixelRatio.value = dpr;
    }
    this.renderFrame();
  }

  private getDevicePixelRatio(): number {
    return Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  }

  private getEffectivePhi(): number {
    return this.phi + this.pointerOffset / DRAG_SENSITIVITY;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.pointerStartX === null && !this.prefersReducedMotion) {
        this.phi += this.autoRotateSpeed;
      }
      this.renderFrame();
      this.animFrameId = requestAnimationFrame(tick);
    };
    this.animFrameId = requestAnimationFrame(tick);
  }

  private renderFrame(): void {
    if (this.pointsMat) {
      this.pointsMat.uniforms.uPhi.value = this.getEffectivePhi();
      this.pointsMat.uniforms.uTheta.value = this.theta;
    }
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private onWindowResize = (): void => {
    this.resize();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerStartX = e.clientX - this.pointerOffset;
    if (this.canvas) {
      this.canvas.style.cursor = 'grabbing';
      if (typeof this.canvas.setPointerCapture === 'function') {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback in headless test environments
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerStartX !== null) {
      this.pointerOffset = e.clientX - this.pointerStartX;
    }
  };

  private onPointerUp = (e?: PointerEvent): void => {
    this.pointerStartX = null;
    if (this.canvas) {
      this.canvas.style.cursor = 'grab';
      if (e && typeof this.canvas.releasePointerCapture === 'function') {
        try {
          this.canvas.releasePointerCapture(e.pointerId);
        } catch {
          // Safe fallback
        }
      }
    }
  };

  public destroy(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    window.removeEventListener('resize', this.onWindowResize);

    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.onPointerDown);
      this.canvas.removeEventListener('pointermove', this.onPointerMove);
      this.canvas.removeEventListener('pointerup', this.onPointerUp);
      this.canvas.removeEventListener('pointercancel', this.onPointerUp);
      this.canvas.removeEventListener('pointerleave', this.onPointerUp);
      if (this.ownsCanvas && this.canvas.parentElement) {
        this.canvas.parentElement.removeChild(this.canvas);
      }
      this.canvas = null;
      this.ownsCanvas = false;
    }

    this.backdropGeo?.dispose();
    this.backdropGeo = null;
    this.backdropMat?.dispose();
    this.backdropMat = null;

    this.pointsGeo?.dispose();
    this.pointsGeo = null;
    this.pointsMat?.dispose();
    this.pointsMat = null;
    this.colorAttr = null;
    this.accentAttr = null;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.container = null;
    this.dots = [];
    this.pointerStartX = null;
    this.pointerOffset = 0;
    this.phi = this.initialPhi;
  }
}
