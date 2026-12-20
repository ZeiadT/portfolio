import * as THREE from 'three';
import gsap from 'gsap';
import type { Engine, Project, ThemeMode } from '@/domain/types';
import { getStudioPalette } from '@/data/studioPalettes';
import { CarouselKinematics } from './CarouselKinematics';
import { AudioClickSynth } from './AudioClickSynth';
import { VermilionParticleBurst } from './VermilionParticleBurst';
import { ProjectCardTexture } from './ProjectCardTexture';
import { createCarouselMaterial } from './shaders/carouselShaders';
import { CarouselGestureController } from './CarouselGestureController';

export { CarouselKinematics } from './CarouselKinematics';
export { AudioClickSynth, type AudioClickSynthOptions } from './AudioClickSynth';
export {
  VermilionParticleBurst,
  AccentParticleBurst,
  VERMILION_HEX,
  DEFAULT_PARTICLE_HEX,
} from './VermilionParticleBurst';
export { ProjectCardTexture } from './ProjectCardTexture';
export {
  CAROUSEL_VERT_SHADER,
  CAROUSEL_FRAG_SHADER,
  createCarouselMaterial,
  createCarouselUniforms,
  type CarouselUniforms,
  type CarouselMaterialOptions,
} from './shaders/carouselShaders';
export {
  CarouselGestureController,
  type CarouselGestureControllerOptions,
} from './CarouselGestureController';

/**
 * Representation of an individual 3D carousel project card tile on the track
 */
export interface CarouselTile {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
  texture: THREE.CanvasTexture;
  cardTexture: ProjectCardTexture;
  project: Project;
  index: number;
  rep: number;
}

/**
 * Options configuring the CarouselGLEngine
 */
export interface CarouselGLEngineOptions {
  onProjectSelect?: (project: Project, index: number) => void;
  onIndexChange?: (index: number) => void;
  audioEnabled?: boolean;
  autoScroll?: boolean;
  autoScrollSpeed?: number;
  theme?: ThemeMode;
}

/**
 * Artemii 3D WebGL Carousel Engine (CarouselGLEngine)
 *
 * Implements a high-performance curved 3D WebGL project carousel engine:
 * - Curved cylindrical perspective track with Three.js (0.160+)
 * - 3-replica track geometry with 16:9 project cards
 * - Spring-damped inertial kinematics (0.92 damping)
 * - Zero-asset synthesized mechanical audio ticks (AudioClickSynth)
 * - Signal Cobalt kinetic particle shockwave burst (AccentParticleBurst / VermilionParticleBurst)
 * - High-DPI canvas texture generation with Swiss typography (ProjectCardTexture)
 * - Cylindrical roll vertex shader and Rec.601 luma desaturation fragment shader
 * - Unified pointer drag, inertia, mouse wheel, and keyboard snapping with GSAP power3.out
 * - Raycast click selection invoking onProjectSelect
 * - Resilient to headless test environments (fallback renderer)
 * - 100% self-contained lifecycle disposal (no memory leaks)
 */
export class CarouselGLEngine implements Engine {
  public readonly id = 'carousel-gl';

  // Physical & Camera Dimensions
  public static readonly CAM_FOV = 50;
  public static readonly CAM_Z = 8.0;
  public static readonly TILE_HEIGHT = 4.6;
  public static readonly TILE_WIDTH = CarouselGLEngine.TILE_HEIGHT * (16 / 9);
  public static readonly TILE_GAP = 0.25;
  public static readonly TILE_UNIT = CarouselGLEngine.TILE_WIDTH + CarouselGLEngine.TILE_GAP;
  public static readonly AUTO_SCROLL_SPEED = 0.55;
  public static readonly SPRING_DAMPING = 0.92;
  public static readonly DRAG_SENSITIVITY = 0.012;
  public static readonly SNAP_EASE = 'power3.out';
  public static readonly MAX_CARD_TILT_DEG = 7;
  public static readonly TILT_LERP_SPEED = 12;
  public static readonly PIN_REENABLE_VELOCITY = 0.35;
  public static readonly SWIPE_STOP_VELOCITY = 0.04;
  public static readonly PIN_REENABLE_SNAP_DELTA = 0.25;
  public static readonly MAX_INERTIA_SPEED = 24.0;
  public static readonly AUTO_SCROLL_EASE_IN_DURATION = 0.6;

  private container: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private track: THREE.Group | null = null;
  private tiles: CarouselTile[] = [];
  private projects: Project[] = [];
  private options: CarouselGLEngineOptions;

  private gestureController: CarouselGestureController | null = null;
  private audioSynth: AudioClickSynth | null = null;
  private particleBurst: VermilionParticleBurst | null = null;
  private sharedCardTextures: ProjectCardTexture[] = [];
  private themeMode: ThemeMode;

  private selectedIndex = 0;
  private scrollX = 0;
  private targetScrollX = 0;
  private lastScrollX = 0;
  private scrollVel = 0;
  private warpIntensity = 0;
  private viewportWidth = 10.0;
  private animId: number | null = null;
  private lastFrameTime = 0;
  private isDestroyed = false;
  private snapTween: gsap.core.Tween | null = null;
  private hoverTween: gsap.core.Tween | null = null;

  private autoScrollEnabled: boolean;
  private autoScrollSpeed: number;
  private autoScrollRampProgress = 1;
  private prefersReducedMotion = false;
  private reducedMotionQuery: MediaQueryList | null = null;
  private isHovered = false;
  private isHoverSettling = false;
  private hoveredTile: CarouselTile | null = null;
  private hoveredUv: THREE.Vector2 | null = null;
  private lastPointerPos: { x: number; y: number } | null = null;
  private lastHoverAdjustedKey: string | null = null;
  private settledPointerPos: { x: number; y: number } | null = null;
  private inertiaVelocity = 0;
  private isCoasting = false;
  private snapRemainingDelta = 0;
  private projectGrays: number[] = [];

  constructor(projects: Project[], options?: CarouselGLEngineOptions) {
    this.projects = projects;
    this.options = options ?? {};
    this.themeMode = this.options.theme ?? 'light';
    this.autoScrollEnabled = options?.autoScroll ?? true;
    this.autoScrollSpeed = options?.autoScrollSpeed ?? CarouselGLEngine.AUTO_SCROLL_SPEED;
  }

  /**
   * Mounts the engine into the specified DOM container.
   */
  public mount(container: HTMLElement): void {
    if (this.isDestroyed || this.container) return;
    this.container = container;

    const width = container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const height = container.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800);
    const aspect = width / Math.max(height, 1);

    // 1. Scene & Camera setup
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CarouselGLEngine.CAM_FOV, aspect, 0.1, 120);
    this.camera.position.set(0, 0, CarouselGLEngine.CAM_Z);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);

    this.updateViewportWidth(width, height);

    // 2. Hardware-accelerated WebGL Renderer with graceful headless fallback
    this.initRenderer(width, height);

    // 3. Track Group and 3-replica cylindrical tile meshes
    this.initTrack();

    // 4. Sub-systems: Synthesizer, Particles, Gestures
    this.audioSynth = new AudioClickSynth({ enabled: this.options.audioEnabled ?? true });
    this.particleBurst = new VermilionParticleBurst(this.scene, undefined, this.themeMode);

    this.gestureController = new CarouselGestureController({
      container: this.container,
      totalProjects: this.projects.length,
      onScrollDelta: this.handleScrollDelta,
      onIndexChange: (newIndex, snap) => {
        this.setSelectedIndex(newIndex, !snap);
      },
      onCardDoubleClick: (_index) => {
        this.triggerShockwave();
      },
      onDragStart: this.handleDragStart,
      onDragEnd: this.handleDragEnd,
      onHoverStart: this.handleHoverStart,
      onHoverEnd: this.handleHoverEnd,
      getCurrentIndex: () => this.selectedIndex,
    });
    this.updateCursor();

    // 5. Event Listeners & Reduced Motion Preference
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.resize);
      if (typeof window.matchMedia === 'function') {
        this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.prefersReducedMotion = Boolean(this.reducedMotionQuery?.matches);
        if (this.prefersReducedMotion) {
          this.autoScrollRampProgress = 0;
        }
        this.reducedMotionQuery?.addEventListener?.('change', this.handleReducedMotionChange);
      }
    }
    this.container.addEventListener('click', this.handleClick);

    // 6. Start RAF Render Loop
    this.lastFrameTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.animate();
  }

  private initRenderer(width: number, height: number): void {
    if (!this.container) return;

    const testCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    const hasWebGL = Boolean(
      testCanvas && (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
    );

    if (hasWebGL) {
      try {
        this.renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        this.renderer = this.createFallbackRenderer(width, height);
      }
    } else {
      this.renderer = this.createFallbackRenderer(width, height);
    }

    this.renderer.setSize(width, height);
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.renderer.setPixelRatio(dpr);

    if (this.renderer.domElement && this.container) {
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.container.appendChild(this.renderer.domElement);
    }
  }

  private createFallbackRenderer(width: number, height: number): THREE.WebGLRenderer {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return {
      domElement: canvas,
      setSize: (_w: number, _h: number) => {},
      setPixelRatio: (_ratio: number) => {},
      render: (_scene: THREE.Scene, _camera: THREE.Camera) => {},
      dispose: () => {},
    } as unknown as THREE.WebGLRenderer;
  }

  private initTrack(): void {
    if (!this.scene) return;

    this.track = new THREE.Group();
    this.scene.add(this.track);

    this.selectedIndex = 0;
    this.scrollX = CarouselKinematics.scrollForIndex(0, this.projects.length, CarouselGLEngine.TILE_UNIT);
    this.targetScrollX = this.scrollX;
    this.lastScrollX = this.scrollX;
    this.track.position.x = this.scrollX;

    const count = this.projects.length;
    this.tiles = [];
    this.projectGrays = this.projects.map((_, index) => (index === 0 ? 0.0 : 1.0));

    // Allocate 6 shared per-project card textures reused across all 3 track replicas
    this.sharedCardTextures = this.projects.map(
      (project) => new ProjectCardTexture(project, { theme: this.themeMode })
    );

    // 3 replicas (-1, 0, 1) for infinite curved track feel
    for (let rep = -1; rep <= 1; rep++) {
      this.projects.forEach((project, index) => {
        const cardTexture = this.sharedCardTextures[index];
        const texture = cardTexture.getTexture();
        const material = createCarouselMaterial({ texture });

        material.uniforms.uViewportWidth.value = this.viewportWidth;
        material.uniforms.uTileHalfH.value = CarouselGLEngine.TILE_HEIGHT / 2;
        material.uniforms.uGray.value = rep === 0 && index === 0 ? 0.0 : 1.0;

        const geometry = new THREE.PlaneGeometry(
          CarouselGLEngine.TILE_WIDTH,
          CarouselGLEngine.TILE_HEIGHT,
          24,
          16
        );
        const mesh = new THREE.Mesh(geometry, material);

        mesh.position.x = (rep * count + index - (count - 1) / 2) * CarouselGLEngine.TILE_UNIT;
        mesh.position.y = 0;
        mesh.position.z = 0;
        mesh.userData = { logicalIndex: index, rep };

        this.track!.add(mesh);
        this.tiles.push({
          mesh,
          material,
          texture,
          cardTexture,
          project,
          index,
          rep,
        });
      });
    }

    this.track.updateMatrixWorld(true);
  }

  private handleReducedMotionChange = (event: MediaQueryListEvent): void => {
    this.prefersReducedMotion = Boolean(event.matches);
    if (this.prefersReducedMotion) {
      this.autoScrollRampProgress = 0;
    }
  };

  private getPointerNDC(clientX: number, clientY: number): THREE.Vector2 | null {
    if (!this.container) return null;
    const rect = this.container.getBoundingClientRect();
    const width = rect.width || this.container.clientWidth || 1;
    const height = rect.height || this.container.clientHeight || 1;
    const localX = clientX - (rect.left || 0);
    const localY = clientY - (rect.top || 0);
    return new THREE.Vector2((localX / width) * 2 - 1, -(localY / height) * 2 + 1);
  }

  private applyWrappedScroll(nextScrollX: number): void {
    const wrapped = CarouselKinematics.wrapScroll(
      nextScrollX,
      this.projects.length,
      CarouselGLEngine.TILE_UNIT
    );
    const shift = wrapped - nextScrollX;
    this.scrollX = wrapped;
    this.targetScrollX += shift;
    this.lastScrollX += shift;
  }

  private raycastTileHit(
    clientX: number,
    clientY: number
  ): { tile: CarouselTile; uv: THREE.Vector2 | null } | null {
    if (!this.camera || !this.track || this.tiles.length === 0) return null;
    const mouse = this.getPointerNDC(clientX, clientY);
    if (!mouse) return null;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);

    // Raycast against un-tilted card planes so ±7° hover tilt never shrinks an edge under the cursor
    const savedRotations: Array<{ tile: CarouselTile; x: number; y: number }> = [];
    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      if (tile.mesh.rotation.x !== 0 || tile.mesh.rotation.y !== 0) {
        savedRotations.push({ tile, x: tile.mesh.rotation.x, y: tile.mesh.rotation.y });
        tile.mesh.rotation.x = 0;
        tile.mesh.rotation.y = 0;
      }
    }

    this.track.updateMatrixWorld(true);
    const meshes = this.tiles.map((t) => t.mesh);
    const hits = raycaster.intersectObjects(meshes);

    if (savedRotations.length > 0) {
      for (let i = 0; i < savedRotations.length; i++) {
        const entry = savedRotations[i];
        entry.tile.mesh.rotation.x = entry.x;
        entry.tile.mesh.rotation.y = entry.y;
      }
      this.track.updateMatrixWorld(true);
    }

    if (hits.length === 0) return null;

    const hit = hits[0];
    const tile = this.tiles.find((t) => t.mesh === hit.object);
    if (!tile) return null;

    return {
      tile,
      uv: hit.uv ? hit.uv.clone() : null,
    };
  }

  private updateCursor(): void {
    if (!this.container) return;
    if (this.gestureController?.isDragging) {
      this.container.style.cursor = 'grabbing';
    } else if (this.isHovered && this.hoveredTile !== null) {
      this.container.style.cursor = 'pointer';
    } else {
      this.container.style.cursor = 'grab';
    }
  }

  private clearHoverState(syncTargetOnTweenKill: boolean = true): void {
    this.isHovered = false;
    this.hoveredTile = null;
    this.hoveredUv = null;
    this.lastHoverAdjustedKey = null;
    this.settledPointerPos = null;
    this.isHoverSettling = false;

    if (this.hoverTween) {
      this.hoverTween.kill();
      this.hoverTween = null;
      if (syncTargetOnTweenKill) {
        this.targetScrollX = this.scrollX;
      }
    }
  }

  private isPinToScreenDisabled(): boolean {
    const isDragging = this.gestureController?.isDragging ?? false;
    return (
      isDragging ||
      (this.isCoasting && Math.abs(this.inertiaVelocity) > CarouselGLEngine.PIN_REENABLE_VELOCITY) ||
      (this.snapTween !== null &&
        this.snapRemainingDelta > CarouselGLEngine.PIN_REENABLE_SNAP_DELTA)
    );
  }

  private evaluateHoverAtPointer(clientX: number, clientY: number): void {
    if (this.isDestroyed) return;

    if (this.isPinToScreenDisabled()) {
      this.clearHoverState();
      this.updateCursor();
      return;
    }

    const hit = this.raycastTileHit(clientX, clientY);
    if (!hit) {
      this.clearHoverState();
      this.updateCursor();
      return;
    }

    if (this.isCoasting) {
      this.isCoasting = false;
      this.inertiaVelocity = 0;
      this.targetScrollX = this.scrollX;
    }

    this.isHovered = true;
    this.autoScrollRampProgress = 0;
    this.hoveredTile = hit.tile;
    this.hoveredUv = hit.uv;
    this.updateCursor();

    if (this.snapTween !== null || this.isHoverSettling) {
      return;
    }

    if (
      this.settledPointerPos &&
      Math.hypot(clientX - this.settledPointerPos.x, clientY - this.settledPointerPos.y) < 4
    ) {
      return;
    }

    const tileKey = `${hit.tile.rep}:${hit.tile.index}`;
    if (tileKey === this.lastHoverAdjustedKey) {
      return;
    }

    const safeMargin = Math.min(0.45, Math.max(0.15, this.viewportWidth * 0.025));
    const adjustDelta = CarouselKinematics.computeSafeVisibilityDelta(
      hit.tile.mesh.position.x + this.scrollX,
      CarouselGLEngine.TILE_WIDTH,
      this.viewportWidth,
      safeMargin
    );

    this.lastHoverAdjustedKey = tileKey;

    if (Math.abs(adjustDelta) <= 0.01) {
      this.settledPointerPos = null;
      return;
    }

    if (this.hoverTween) {
      this.hoverTween.kill();
      this.hoverTween = null;
    }

    this.isHoverSettling = true;
    this.settledPointerPos = { x: clientX, y: clientY };
    this.targetScrollX = this.scrollX + adjustDelta;

    const proxy = { x: 0 };
    let prevOffset = 0;

    this.hoverTween = gsap.to(proxy, {
      x: adjustDelta,
      duration: 0.45,
      ease: CarouselGLEngine.SNAP_EASE,
      onUpdate: () => {
        const step = proxy.x - prevOffset;
        prevOffset = proxy.x;
        this.applyWrappedScroll(this.scrollX + step);
        if (this.track) {
          this.track.position.x = this.scrollX;
        }
      },
      onComplete: () => {
        this.hoverTween = null;
        this.isHoverSettling = false;
        this.targetScrollX = this.scrollX;
      },
    });
  }

  private handleHoverStart = (clientX: number, clientY: number): void => {
    if (this.isDestroyed) return;
    this.lastPointerPos = { x: clientX, y: clientY };
    this.evaluateHoverAtPointer(clientX, clientY);
  };

  private handleHoverEnd = (): void => {
    if (this.isDestroyed) return;
    this.lastPointerPos = null;
    this.clearHoverState();
    this.updateCursor();
  };

  private killActiveTweens(syncTarget: boolean = true): boolean {
    let killed = false;
    if (this.snapTween) {
      this.snapTween.kill();
      this.snapTween = null;
      this.snapRemainingDelta = 0;
      killed = true;
    }
    if (this.hoverTween) {
      this.hoverTween.kill();
      this.hoverTween = null;
      killed = true;
    }
    if (killed && syncTarget) {
      this.targetScrollX = this.scrollX;
    }
    return killed;
  }

  private handleDragStart = (): void => {
    if (this.isDestroyed) return;
    this.killActiveTweens(true);
    this.clearHoverState(false);
    this.isCoasting = false;
    this.inertiaVelocity = 0;
    this.snapRemainingDelta = 0;
    this.autoScrollRampProgress = 0;
    this.updateCursor();
  };

  private handleDragEnd = (velocityPxPerSec: number): void => {
    if (this.isDestroyed) return;

    const rawVel = velocityPxPerSec * CarouselGLEngine.DRAG_SENSITIVITY;
    const clampedVel = Math.max(
      -CarouselGLEngine.MAX_INERTIA_SPEED,
      Math.min(CarouselGLEngine.MAX_INERTIA_SPEED, rawVel)
    );

    if (Math.abs(clampedVel) > CarouselGLEngine.SWIPE_STOP_VELOCITY) {
      this.inertiaVelocity = clampedVel;
      this.isCoasting = true;
      this.clearHoverState();
    } else {
      this.inertiaVelocity = 0;
      this.isCoasting = false;
      if (this.lastPointerPos !== null) {
        this.evaluateHoverAtPointer(this.lastPointerPos.x, this.lastPointerPos.y);
      }
    }

    this.updateCursor();
  };

  private handleScrollDelta = (delta: number): void => {
    if (this.isDestroyed || !this.track) return;

    const wasCoasting = this.isCoasting;
    const killedTween = this.killActiveTweens(true);
    if (wasCoasting && !killedTween) {
      this.targetScrollX = this.scrollX;
    }
    this.snapRemainingDelta = 0;
    this.isCoasting = false;
    this.inertiaVelocity = 0;
    this.autoScrollRampProgress = 0;
    this.clearHoverState(false);

    if (delta === 0) {
      return;
    }

    const nextTarget = this.targetScrollX + delta * CarouselGLEngine.DRAG_SENSITIVITY;
    this.targetScrollX = nextTarget;
    this.applyWrappedScroll(nextTarget);
    this.track.position.x = this.scrollX;

    const liveIndex = CarouselKinematics.wrappedIndexFromScroll(
      this.scrollX,
      this.projects.length,
      CarouselGLEngine.TILE_UNIT
    );

    if (liveIndex !== this.selectedIndex) {
      this.selectedIndex = liveIndex;
      this.gestureController?.setCurrentIndex(liveIndex);
      this.audioSynth?.triggerIndexCrossing(liveIndex);
      this.options.onIndexChange?.(liveIndex);
    }
  };

  private handleClick = (event: MouseEvent): void => {
    if (this.isDestroyed || !this.container || !this.scene) return;
    if (event.button !== 0 && event.button !== undefined) return;
    if (this.gestureController?.isDragging) return;
    if (this.gestureController?.consumeClickSuppression()) return;

    const hit = this.raycastTileHit(event.clientX, event.clientY);
    const hitTile = hit?.tile ?? null;
    if (hitTile && hitTile.index >= 0 && hitTile.index < this.projects.length) {
      this.setSelectedIndex(hitTile.index, false);
      this.options.onProjectSelect?.(this.projects[hitTile.index], hitTile.index);
    }
  };

  private animate = (): void => {
    if (this.isDestroyed) return;
    this.animId = requestAnimationFrame(this.animate);

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this.renderFrame(dt);
  };

  /**
   * Evaluates an individual simulation and animation frame.
   */
  public renderFrame(deltaTime: number = 0.016): void {
    if (this.isDestroyed || !this.track) return;

    const isDragging = this.gestureController?.isDragging ?? false;
    const isAutoScrolling = this.getAutoScrollActive();

    if (this.snapTween || this.hoverTween) {
      // Advance GSAP ticker if in a headless/manual frame environment
      gsap.ticker.tick();
    } else if (isAutoScrolling) {
      if (deltaTime > 0) {
        if (this.autoScrollRampProgress < 1) {
          this.autoScrollRampProgress = Math.min(
            1,
            this.autoScrollRampProgress + deltaTime / CarouselGLEngine.AUTO_SCROLL_EASE_IN_DURATION
          );
        }
        const easedFactor = this.autoScrollRampProgress * this.autoScrollRampProgress;
        this.targetScrollX -= this.autoScrollSpeed * easedFactor * deltaTime;
        this.applyWrappedScroll(this.targetScrollX);
      }
    } else if (!isDragging && this.isCoasting) {
      if (deltaTime > 0) {
        this.applyWrappedScroll(this.scrollX + this.inertiaVelocity * deltaTime);
        this.targetScrollX = this.scrollX;
      }
      const frameDamping = Math.pow(
        CarouselGLEngine.SPRING_DAMPING,
        Math.max(0.1, deltaTime * 60)
      );
      this.inertiaVelocity = CarouselKinematics.applyInertialDamping(
        this.inertiaVelocity,
        frameDamping
      );
      if (Math.abs(this.inertiaVelocity) < CarouselGLEngine.SWIPE_STOP_VELOCITY) {
        this.inertiaVelocity = 0;
        this.isCoasting = false;
      }
    } else if (!isDragging && Math.abs(this.targetScrollX - this.scrollX) > 0) {
      // Smooth interpolation to target scroll coordinate
      const nextScroll = this.scrollX + (this.targetScrollX - this.scrollX) * 0.15;
      this.applyWrappedScroll(nextScroll);
    }

    this.track.position.x = this.scrollX;

    if (this.lastPointerPos !== null) {
      this.evaluateHoverAtPointer(this.lastPointerPos.x, this.lastPointerPos.y);
    }

    // Kinematic velocity and warp deformation
    const delta = this.scrollX - this.lastScrollX;
    this.lastScrollX = this.scrollX;
    this.scrollVel = CarouselKinematics.applyInertialDamping(
      this.scrollVel + (delta - this.scrollVel) * 0.16,
      CarouselGLEngine.SPRING_DAMPING
    );
    this.warpIntensity = CarouselKinematics.calculateWarp(
      this.scrollVel,
      this.warpIntensity,
      isDragging
    );

    // Update tile uniforms, desaturation focus, and local UV tilt
    this.updateTileFocus(false);
    this.updateTileTilt(deltaTime);

    // If settled on a new index while drifting or auto-scrolling
    if (!isDragging) {
      const settledIndex = CarouselKinematics.wrappedIndexFromScroll(
        this.scrollX,
        this.projects.length,
        CarouselGLEngine.TILE_UNIT
      );
      if (settledIndex !== this.selectedIndex) {
        this.selectedIndex = settledIndex;
        this.gestureController?.setCurrentIndex(settledIndex);
        if (!isAutoScrolling) {
          this.audioSynth?.triggerIndexCrossing(settledIndex);
        }
        this.options.onIndexChange?.(settledIndex);
      }
    }

    // Update particle burst
    this.particleBurst?.update(deltaTime);

    // Render WebGL
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private updateTileFocus(immediate: boolean): void {
    const count = this.projects.length;
    if (count === 0) return;

    if (this.projectGrays.length !== count) {
      this.projectGrays = new Array<number>(count).fill(1.0);
    }

    const minDistByProject = new Array<number>(count).fill(Infinity);
    const nearestTileByProject = new Array<CarouselTile | null>(count).fill(null);

    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      const absWorldX = Math.abs(tile.mesh.position.x + this.scrollX);
      if (absWorldX < minDistByProject[tile.index]) {
        minDistByProject[tile.index] = absWorldX;
        nearestTileByProject[tile.index] = tile;
      }
    }

    for (let idx = 0; idx < count; idx++) {
      const isHoveredProject = this.hoveredTile?.index === idx;
      const targetGray = isHoveredProject
        ? 0.0
        : Math.min(1.0, Math.max(0.0, minDistByProject[idx] / CarouselGLEngine.TILE_UNIT));

      if (immediate) {
        this.projectGrays[idx] = targetGray;
      } else {
        this.projectGrays[idx] += (targetGray - this.projectGrays[idx]) * 0.15;
      }
    }

    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      tile.material.uniforms.uWarpIntensity.value = this.warpIntensity;

      if (nearestTileByProject[tile.index] === tile) {
        tile.material.uniforms.uGray.value = this.projectGrays[tile.index];
      } else {
        const absWorldX = Math.abs(tile.mesh.position.x + this.scrollX);
        tile.material.uniforms.uGray.value = Math.min(
          1.0,
          Math.max(0.0, absWorldX / CarouselGLEngine.TILE_UNIT)
        );
      }
    }
  }

  private updateTileTilt(dt: number): void {
    const isDragging = this.gestureController?.isDragging ?? false;
    const activeTile = !isDragging && this.isHovered ? this.hoveredTile : null;

    let activeTargetRotX = 0;
    let activeTargetRotY = 0;

    if (activeTile !== null) {
      const uvX = this.hoveredUv ? this.hoveredUv.x : 0.5;
      const uvY = this.hoveredUv ? this.hoveredUv.y : 0.5;
      const normX = Math.max(-1, Math.min(1, (uvX - 0.5) * 2));
      const normY = Math.max(-1, Math.min(1, (uvY - 0.5) * 2));
      activeTargetRotY = THREE.MathUtils.degToRad(normX * CarouselGLEngine.MAX_CARD_TILT_DEG);
      activeTargetRotX = THREE.MathUtils.degToRad(-normY * CarouselGLEngine.MAX_CARD_TILT_DEG);
    }

    const alpha = 1 - Math.exp(-CarouselGLEngine.TILT_LERP_SPEED * Math.max(0.001, dt));

    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      const isTarget = tile === activeTile;
      const targetX = isTarget ? activeTargetRotX : 0;
      const targetY = isTarget ? activeTargetRotY : 0;

      let nextX = tile.mesh.rotation.x + (targetX - tile.mesh.rotation.x) * alpha;
      let nextY = tile.mesh.rotation.y + (targetY - tile.mesh.rotation.y) * alpha;

      if (targetX === 0 && Math.abs(nextX) < 1e-4) nextX = 0;
      if (targetY === 0 && Math.abs(nextY) < 1e-4) nextY = 0;

      tile.mesh.rotation.x = nextX;
      tile.mesh.rotation.y = nextY;
    }
  }

  private updateViewportWidth(width: number, height: number): void {
    const safeHeight = Math.max(1, height);
    const aspect = width / safeHeight;
    const effectiveCamZ = CarouselKinematics.calculateEffectiveCamZ(
      CarouselGLEngine.CAM_Z,
      CarouselGLEngine.CAM_FOV,
      aspect,
      CarouselGLEngine.TILE_WIDTH * 1.08
    );

    if (this.camera) {
      this.camera.aspect = aspect;
      this.camera.position.z = effectiveCamZ;
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);
    }

    this.viewportWidth =
      2 * Math.tan((CarouselGLEngine.CAM_FOV * Math.PI) / 360) * effectiveCamZ * aspect;
  }

  /**
   * Resizes camera projection, viewport width uniform, and renderer dimensions.
   */
  public resize = (): void => {
    if (this.isDestroyed || !this.container || !this.renderer || !this.camera) return;

    const width = this.container.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const height = this.container.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 800);

    this.renderer.setSize(width, height);
    this.updateViewportWidth(width, height);

    this.tiles.forEach((tile) => {
      tile.material.uniforms.uViewportWidth.value = this.viewportWidth;
    });
  };

  /**
   * Navigates to a specific project index.
   *
   * @param index Target index to select
   * @param immediate If true, snaps instantaneously without animation
   */
  public setSelectedIndex(index: number, immediate: boolean = false): void {
    if (this.projects.length === 0) return;

    if (this.hoverTween) {
      this.hoverTween.kill();
      this.hoverTween = null;
    }
    this.isHoverSettling = false;
    this.lastHoverAdjustedKey = null;
    this.settledPointerPos = null;
    this.isCoasting = false;
    this.inertiaVelocity = 0;
    this.autoScrollRampProgress = 0;

    const clamped = Math.max(0, Math.min(this.projects.length - 1, Math.floor(index)));
    const previousIndex = this.selectedIndex;
    this.selectedIndex = clamped;
    const desiredScrollX = CarouselKinematics.scrollForIndex(
      clamped,
      this.projects.length,
      CarouselGLEngine.TILE_UNIT
    );

    if (this.gestureController) {
      this.gestureController.setCurrentIndex(clamped);
    }

    if (clamped !== previousIndex && this.audioSynth) {
      this.audioSynth.triggerIndexCrossing(clamped);
    }

    if (this.options.onIndexChange && clamped !== previousIndex) {
      this.options.onIndexChange(clamped);
    }

    if (immediate) {
      if (this.snapTween) {
        this.snapTween.kill();
        this.snapTween = null;
      }
      this.snapRemainingDelta = 0;
      this.targetScrollX = desiredScrollX;
      this.applyWrappedScroll(desiredScrollX);
      this.lastScrollX = this.scrollX;
      if (this.track) {
        this.track.position.x = this.scrollX;
      }
      this.updateTileFocus(true);
      if (this.lastPointerPos !== null) {
        this.evaluateHoverAtPointer(this.lastPointerPos.x, this.lastPointerPos.y);
      } else {
        this.updateCursor();
      }
    } else {
      if (this.snapTween) {
        this.snapTween.kill();
      }
      const span = this.projects.length * CarouselGLEngine.TILE_UNIT;
      const startScroll = this.scrollX;
      const shortestDelta = CarouselKinematics.shortestWrappedDelta(
        startScroll,
        desiredScrollX,
        span
      );
      this.targetScrollX = startScroll + shortestDelta;
      this.snapRemainingDelta = Math.abs(shortestDelta);

      const proxy = { x: startScroll };
      let prevProxyX = startScroll;
      const targetProxyX = startScroll + shortestDelta;

      this.snapTween = gsap.to(proxy, {
        x: targetProxyX,
        duration: 0.8,
        ease: CarouselGLEngine.SNAP_EASE,
        onUpdate: () => {
          const step = proxy.x - prevProxyX;
          prevProxyX = proxy.x;
          this.snapRemainingDelta = Math.abs(targetProxyX - proxy.x);
          this.applyWrappedScroll(this.scrollX + step);
          if (this.track) {
            this.track.position.x = this.scrollX;
          }
        },
        onComplete: () => {
          this.snapTween = null;
          this.snapRemainingDelta = 0;
          this.targetScrollX = this.scrollX;
        },
      });

      if (this.isPinToScreenDisabled()) {
        this.clearHoverState(false);
        this.updateCursor();
      }
    }
  }

  /**
   * Advances carousel to the next project.
   */
  public next(): void {
    this.setSelectedIndex(this.selectedIndex + 1, false);
  }

  /**
   * Rewinds carousel to the previous project.
   */
  public prev(): void {
    this.setSelectedIndex(this.selectedIndex - 1, false);
  }

  /**
   * Triggers the vermilion shockwave particle burst easter egg centered at
   * the active project card's 3D position.
   */
  public getTheme(): ThemeMode {
    return this.themeMode;
  }

  public getScrollX(): number {
    return this.scrollX;
  }

  public setTheme(mode: ThemeMode): void {
    this.themeMode = mode;
    const palette = getStudioPalette(mode);

    if (this.particleBurst) {
      this.particleBurst.setThemeStyle(palette.particleHex, mode);
    }

    if (this.tiles.length === 0) return;

    const oldTextures = this.sharedCardTextures;
    const nextTextures = this.projects.map(
      (project) => new ProjectCardTexture(project, { theme: mode })
    );
    this.sharedCardTextures = nextTextures;

    for (const tile of this.tiles) {
      const nextCardTex = nextTextures[tile.index];
      if (!nextCardTex) continue;
      const nextTex = nextCardTex.getTexture();
      tile.cardTexture = nextCardTex;
      tile.texture = nextTex;
      tile.material.uniforms.uTexture.value = nextTex;
    }

    for (const oldTex of oldTextures) {
      oldTex.dispose();
    }
  }

  public triggerShockwave(origin?: THREE.Vector3): void {
    if (this.isDestroyed || this.prefersReducedMotion || !this.particleBurst) return;

    if (origin) {
      this.particleBurst.trigger(origin);
      return;
    }

    const centerTile = this.getCenterTile();
    const pos = new THREE.Vector3();
    if (centerTile) {
      centerTile.mesh.getWorldPosition(pos);
    }
    this.particleBurst.trigger(pos);
  }

  public getCenterTile(): CarouselTile | null {
    let best: CarouselTile | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      if (tile.index !== this.selectedIndex) continue;
      const dist = Math.abs(tile.mesh.position.x + this.scrollX);
      if (dist < bestDist) {
        bestDist = dist;
        best = tile;
      }
    }

    return best ?? this.tiles[0] ?? null;
  }

  public getAutoScrollActive(): boolean {
    if (this.isDestroyed) return false;
    const isDragging = this.gestureController?.isDragging ?? false;
    return (
      this.autoScrollEnabled &&
      !this.prefersReducedMotion &&
      !isDragging &&
      !this.isCoasting &&
      !this.isHovered &&
      !this.snapTween &&
      !this.hoverTween &&
      this.projects.length > 1
    );
  }

  public getIsHovered(): boolean {
    return this.isHovered;
  }

  public getCurrentAutoScrollSpeed(): number {
    if (!this.getAutoScrollActive()) return 0;
    const easedFactor = this.autoScrollRampProgress * this.autoScrollRampProgress;
    return this.autoScrollSpeed * easedFactor;
  }

  public getIsCoasting(): boolean {
    return this.isCoasting;
  }

  public getHoveredTile(): CarouselTile | null {
    return this.hoveredTile;
  }

  public getSelectedIndex(): number {
    return this.selectedIndex;
  }

  public getProjects(): Project[] {
    return this.projects;
  }

  public getRenderer(): THREE.WebGLRenderer | null {
    return this.renderer;
  }

  public getScene(): THREE.Scene | null {
    return this.scene;
  }

  public getCamera(): THREE.PerspectiveCamera | null {
    return this.camera;
  }

  public getTrack(): THREE.Group | null {
    return this.track;
  }

  public getTiles(): CarouselTile[] {
    return this.tiles;
  }

  public getGestureController(): CarouselGestureController | null {
    return this.gestureController;
  }

  public getAudioSynth(): AudioClickSynth | null {
    return this.audioSynth;
  }

  public getParticleBurst(): VermilionParticleBurst | null {
    return this.particleBurst;
  }

  public getViewportWidth(): number {
    return this.viewportWidth;
  }

  public setOnProjectSelect(callback: (project: Project, index: number) => void): void {
    this.options.onProjectSelect = callback;
  }

  public setOnIndexChange(callback: (index: number) => void): void {
    this.options.onIndexChange = callback;
  }

  /**
   * Cleanly disposes all WebGL buffers, materials, textures, event listeners,
   * audio contexts, and cancels animation frame loops.
   */
  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    if (this.animId !== null) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }

    if (this.snapTween) {
      this.snapTween.kill();
      this.snapTween = null;
    }

    if (this.hoverTween) {
      this.hoverTween.kill();
      this.hoverTween = null;
    }
    this.snapRemainingDelta = 0;
    this.inertiaVelocity = 0;
    this.isCoasting = false;
    this.autoScrollRampProgress = 0;
    this.isHovered = false;
    this.isHoverSettling = false;
    this.hoveredTile = null;
    this.hoveredUv = null;
    this.lastPointerPos = null;
    this.lastHoverAdjustedKey = null;
    this.settledPointerPos = null;
    this.projectGrays = [];

    if (this.reducedMotionQuery) {
      this.reducedMotionQuery?.removeEventListener?.('change', this.handleReducedMotionChange);
      this.reducedMotionQuery = null;
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resize);
    }

    if (this.container) {
      this.container.removeEventListener('click', this.handleClick);
      this.container.style.cursor = '';
    }

    if (this.gestureController) {
      this.gestureController.destroy();
      this.gestureController = null;
    }

    if (this.audioSynth) {
      this.audioSynth.destroy();
      this.audioSynth = null;
    }

    if (this.particleBurst) {
      this.particleBurst.destroy();
      this.particleBurst = null;
    }

    this.tiles.forEach((tile) => {
      tile.mesh.geometry.dispose();
      tile.material.dispose();
    });
    this.tiles = [];

    this.sharedCardTextures.forEach((ct) => ct.dispose());
    this.sharedCardTextures = [];

    if (this.scene && this.track) {
      this.scene.remove(this.track);
    }
    this.track = null;

    if (this.renderer) {
      if (this.renderer.domElement && this.renderer.domElement.parentElement) {
        this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
      }
      this.renderer.dispose();
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.container = null;
  }
}
