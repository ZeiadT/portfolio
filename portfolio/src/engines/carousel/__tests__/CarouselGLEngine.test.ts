import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import * as THREE from 'three';
import gsap from 'gsap';
import { CarouselGLEngine } from '../index';
import { PROJECTS } from '@/data/projects';

// Polyfill Canvas 2D context for headless happy-dom environment
const originalGetContext = typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement.prototype.getContext : undefined;

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, contextType: string, ...args: unknown[]) {
    if (contextType === '2d') {
      const self = this as unknown as { _mockCtx2d?: Record<string, unknown> };
      if (!self._mockCtx2d) {
        self._mockCtx2d = {
          canvas: this,
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          font: '',
          textAlign: 'left',
          textBaseline: 'alphabetic',
          globalAlpha: 1,
          shadowColor: '',
          shadowBlur: 0,
          shadowOffsetX: 0,
          shadowOffsetY: 0,
          fillRect: vi.fn(),
          clearRect: vi.fn(),
          strokeRect: vi.fn(),
          rect: vi.fn(),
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
          clip: vi.fn(),
          roundRect: vi.fn(),
          createLinearGradient: vi.fn(() => ({
            addColorStop: vi.fn(),
          })),
          createRadialGradient: vi.fn(() => ({
            addColorStop: vi.fn(),
          })),
          measureText: vi.fn((text: string) => ({
            width: text.length * 10,
            actualBoundingBoxAscent: 12,
            actualBoundingBoxDescent: 4,
          })),
        };
      }
      return self._mockCtx2d as unknown as CanvasRenderingContext2D;
    }
    return originalGetContext ? (originalGetContext as Function).apply(this, [contextType, ...args]) : null;
  };
}

describe('Task 6: Complete 3D WebGL Carousel Engine (CarouselGLEngine)', () => {
  let container: HTMLElement;
  let engine: CarouselGLEngine | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'carousel-container';
    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 1200 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 800 });
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (engine) {
      engine.destroy();
      engine = null;
    }
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  afterAll(() => {
    if (typeof HTMLCanvasElement !== 'undefined' && originalGetContext) {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });

  describe('1. Engine Contract & Initialization', () => {
    it('implements Engine contract with id="carousel-gl", mount, destroy, resize', () => {
      engine = new CarouselGLEngine(PROJECTS);
      expect(engine.id).toBe('carousel-gl');
      expect(typeof engine.mount).toBe('function');
      expect(typeof engine.destroy).toBe('function');
      expect(typeof engine.resize).toBe('function');
      expect(engine.getProjects()).toEqual(PROJECTS);
    });

    it('attaches renderer canvas to container upon mount', () => {
      engine = new CarouselGLEngine(PROJECTS);
      expect(container.querySelector('canvas')).toBeNull();

      engine.mount(container);

      const canvas = container.querySelector('canvas');
      expect(canvas).not.toBeNull();
      expect(container.contains(canvas)).toBe(true);
    });

    it('initializes Three.js scene, camera, and track group', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const scene = engine.getScene();
      const camera = engine.getCamera();
      const track = engine.getTrack();

      expect(scene).toBeInstanceOf(THREE.Scene);
      expect(camera).toBeInstanceOf(THREE.PerspectiveCamera);
      expect(camera?.position.z).toBeCloseTo(8.0, 1);
      expect(camera?.fov).toBe(50);
      expect(track).toBeInstanceOf(THREE.Group);
      expect(scene?.children).toContain(track);
    });

    it('creates 18 mesh tiles representing 6 projects across 3 replicas (-1, 0, 1)', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const tiles = engine.getTiles();
      expect(tiles).toHaveLength(18); // 6 projects * 3 replicas

      // Check center replica (rep = 0)
      const centerTiles = tiles.filter((t) => t.rep === 0);
      expect(centerTiles).toHaveLength(6);
      expect(centerTiles[0].index).toBe(0);
      expect(centerTiles[0].project.id).toBe('dusk');

      // Check replica positions
      centerTiles.forEach((t) => {
        expect(t.mesh.userData.rep).toBe(0);
        expect(t.mesh.userData.logicalIndex).toBe(t.index);
      });
    });

    it('initializes AudioClickSynth, VermilionParticleBurst, and CarouselGestureController', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      expect(engine.getAudioSynth()).not.toBeNull();
      expect(engine.getParticleBurst()).not.toBeNull();
      expect(engine.getGestureController()).not.toBeNull();
    });
  });

  describe('2. Kinematics, Navigation & Active Focus (uGray)', () => {
    it('initializes selectedIndex to 0 with center tile at uGray = 0 and outer tiles at uGray = 1', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      expect(engine.getSelectedIndex()).toBe(0);

      const tiles = engine.getTiles();
      const centerActiveTile = tiles.find((t) => t.rep === 0 && t.index === 0);
      const centerInactiveTile = tiles.find((t) => t.rep === 0 && t.index === 1);

      expect(centerActiveTile?.material.uniforms.uGray.value).toBe(0);
      expect(centerInactiveTile?.material.uniforms.uGray.value).toBe(1);
    });

    it('navigates to specified index immediately with setSelectedIndex(index, true)', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      engine.setSelectedIndex(2, true);
      expect(engine.getSelectedIndex()).toBe(2);

      const track = engine.getTrack();
      // Scroll coordinate for index 2: (-2 + (6 - 1) / 2) * TILE_UNIT = 0.5 * TILE_UNIT
      expect(track?.position.x).toBeCloseTo(0.5 * CarouselGLEngine.TILE_UNIT, 2);
    });

    it('clamps out-of-bound indices within [0, totalProjects - 1]', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      engine.setSelectedIndex(-3, true);
      expect(engine.getSelectedIndex()).toBe(0);

      engine.setSelectedIndex(99, true);
      expect(engine.getSelectedIndex()).toBe(PROJECTS.length - 1);
    });

    it('advances with next() and rewinds with prev()', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      expect(engine.getSelectedIndex()).toBe(0);
      engine.next();
      expect(engine.getSelectedIndex()).toBe(1);
      engine.next();
      expect(engine.getSelectedIndex()).toBe(2);
      engine.prev();
      expect(engine.getSelectedIndex()).toBe(1);
    });

    it('triggers AudioClickSynth on index transition', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const audioSynth = engine.getAudioSynth();
      const triggerSpy = vi.spyOn(audioSynth!, 'triggerIndexCrossing');

      engine.setSelectedIndex(3, true);
      expect(triggerSpy).toHaveBeenCalledWith(3);
    });

    it('smoothly interpolates track position and desaturation uniforms during animation frames', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      // Smooth navigation
      engine.setSelectedIndex(1, false);

      // Trigger frame updates
      engine.renderFrame(0.016);
      engine.renderFrame(0.016);
      engine.renderFrame(0.016);

      const tiles = engine.getTiles();
      const targetActiveTile = tiles.find((t) => t.rep === 0 && t.index === 1);
      // As it centers, uGray should be lerping towards 0
      expect(targetActiveTile?.material.uniforms.uGray.value).toBeLessThan(1.0);
    });
  });

  describe('3. Easter Egg: Vermilion Particle Burst', () => {
    it('triggers particle burst on triggerShockwave() at active card position', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const burst = engine.getParticleBurst();
      expect(burst?.isActive).toBe(false);

      engine.triggerShockwave();
      expect(burst?.isActive).toBe(true);
    });

    it('triggers particle burst on card double click from gesture controller', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const burst = engine.getParticleBurst();
      const triggerSpy = vi.spyOn(burst!, 'trigger');

      // Double-click pointer events on container (with 150ms delay < 300ms)
      container.dispatchEvent(new PointerEvent('pointerdown', { clientX: 600, clientY: 400 }));
      container.dispatchEvent(new PointerEvent('pointerup', { clientX: 600, clientY: 400 }));

      vi.advanceTimersByTime(150);

      container.dispatchEvent(new PointerEvent('pointerdown', { clientX: 600, clientY: 400 }));
      container.dispatchEvent(new PointerEvent('pointerup', { clientX: 600, clientY: 400 }));

      expect(triggerSpy).toHaveBeenCalled();
    });

    it('updates particle burst during render frames', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const burst = engine.getParticleBurst();
      const updateSpy = vi.spyOn(burst!, 'update');

      engine.renderFrame(0.016);
      expect(updateSpy).toHaveBeenCalledWith(0.016);
    });
  });

  describe('4. Raycast & Project Selection Callback', () => {
    it('invokes onProjectSelect callback and navigates to clicked project', () => {
      const onSelect = vi.fn();
      engine = new CarouselGLEngine(PROJECTS, { onProjectSelect: onSelect });
      engine.mount(container);

      // Simulate click event on center active card
      const rect = container.getBoundingClientRect();
      const clientX = rect.left + container.clientWidth / 2;
      const clientY = rect.top + container.clientHeight / 2;

      const clickEvent = new MouseEvent('click', {
        clientX,
        clientY,
        bubbles: true,
      });

      container.dispatchEvent(clickEvent);

      // Should have triggered onProjectSelect for project 0 (Dusk)
      expect(onSelect).toHaveBeenCalledWith(PROJECTS[0], 0);
    });

    it('updates callback if setOnProjectSelect is called dynamically', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const newSelect = vi.fn();
      engine.setOnProjectSelect(newSelect);

      const rect = container.getBoundingClientRect();
      const clickEvent = new MouseEvent('click', {
        clientX: rect.left + container.clientWidth / 2,
        clientY: rect.top + container.clientHeight / 2,
        bubbles: true,
      });

      container.dispatchEvent(clickEvent);
      expect(newSelect).toHaveBeenCalledWith(PROJECTS[0], 0);
    });

    it('suppresses onProjectSelect and double-click shockwave after a >6px swipe, while <=6px click still selects', () => {
      const onSelect = vi.fn();
      engine = new CarouselGLEngine(PROJECTS, { onProjectSelect: onSelect, autoScroll: false });
      engine.mount(container);

      const burst = engine.getParticleBurst()!;
      const burstSpy = vi.spyOn(burst, 'trigger');

      // Advance past t=0 so performance.now() reflects normal runtime (> 300ms)
      vi.advanceTimersByTime(1000);

      // Swipe > 6px over center card, release, then synthetic click fires
      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 600, clientY: 400, button: 0, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 625, clientY: 400, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 625, clientY: 400, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new MouseEvent('click', { clientX: 625, clientY: 400, button: 0, bubbles: true })
      );

      expect(onSelect).not.toHaveBeenCalled();

      // Quick tap within 300ms right after swipe must NOT fire double-click shockwave
      vi.advanceTimersByTime(120);
      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 625, clientY: 400, button: 0, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 628, clientY: 402, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 628, clientY: 402, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new MouseEvent('click', { clientX: 628, clientY: 402, button: 0, bubbles: true })
      );

      expect(burstSpy).not.toHaveBeenCalled();
      // Stationary micro-jitter tap (<= 6px) DOES invoke onProjectSelect
      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('ignores non-primary button clicks', () => {
      const onSelect = vi.fn();
      engine = new CarouselGLEngine(PROJECTS, { onProjectSelect: onSelect });
      engine.mount(container);

      container.dispatchEvent(
        new MouseEvent('click', { clientX: 600, clientY: 400, button: 2, bubbles: true })
      );
      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe('5. Responsive Resize & Shader Uniforms', () => {
    it('updates camera aspect ratio and renderer size on resize', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      Object.defineProperty(container, 'clientWidth', { configurable: true, value: 800 });
      Object.defineProperty(container, 'clientHeight', { configurable: true, value: 600 });

      engine.resize();

      const camera = engine.getCamera();
      expect(camera?.aspect).toBeCloseTo(800 / 600, 2);
    });

    it('updates uViewportWidth uniform across all tile materials on resize', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      Object.defineProperty(container, 'clientWidth', { configurable: true, value: 1600 });
      Object.defineProperty(container, 'clientHeight', { configurable: true, value: 900 });

      engine.resize();

      const tiles = engine.getTiles();
      const expectedVpWidth = engine.getViewportWidth();
      expect(expectedVpWidth).toBeGreaterThan(0);

      tiles.forEach((t) => {
        expect(t.material.uniforms.uViewportWidth.value).toBeCloseTo(expectedVpWidth, 2);
      });
    });
  });

  describe('6. Resource Disposal & Memory Leaks (destroy)', () => {
    it('cancels animation frame on destroy', () => {
      const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      engine.destroy();
      expect(cancelSpy).toHaveBeenCalled();
    });

    it('removes canvas element from container on destroy', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      expect(container.querySelector('canvas')).not.toBeNull();
      engine.destroy();
      expect(container.querySelector('canvas')).toBeNull();
    });

    it('disposes all Three.js geometries, materials, and card textures', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const tiles = engine.getTiles();
      const geomDisposeSpy = vi.spyOn(tiles[0].mesh.geometry, 'dispose');
      const matDisposeSpy = vi.spyOn(tiles[0].material, 'dispose');
      const cardTextureDisposeSpy = vi.spyOn(tiles[0].cardTexture, 'dispose');

      engine.destroy();

      expect(geomDisposeSpy).toHaveBeenCalled();
      expect(matDisposeSpy).toHaveBeenCalled();
      expect(cardTextureDisposeSpy).toHaveBeenCalled();
    });

    it('destroys gesture controller, audio synth, and particle burst on destroy', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const gesture = engine.getGestureController();
      const audio = engine.getAudioSynth();
      const burst = engine.getParticleBurst();

      const gestureSpy = vi.spyOn(gesture!, 'destroy');
      const audioSpy = vi.spyOn(audio!, 'destroy');
      const burstSpy = vi.spyOn(burst!, 'destroy');

      engine.destroy();

      expect(gestureSpy).toHaveBeenCalled();
      expect(audioSpy).toHaveBeenCalled();
      expect(burstSpy).toHaveBeenCalled();
      expect(engine.getScene()).toBeNull();
      expect(engine.getTrack()).toBeNull();
      expect(engine.getTiles()).toHaveLength(0);
    });

    it('is safe against multiple sequential destroy calls', () => {
      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      expect(() => {
        engine?.destroy();
        engine?.destroy();
      }).not.toThrow();
    });
  });

  describe('7. Larger 16:9 Card Scaling & Responsive Narrow Viewport Camera Z', () => {
    it('defines larger 16:9 card dimensions (TILE_HEIGHT = 4.6, TILE_GAP = 0.25, PlaneGeometry 24x16)', () => {
      expect(CarouselGLEngine.TILE_HEIGHT).toBe(4.6);
      expect(CarouselGLEngine.TILE_WIDTH).toBeCloseTo(4.6 * (16 / 9), 5);
      expect(CarouselGLEngine.TILE_GAP).toBe(0.25);
      expect(CarouselGLEngine.TILE_UNIT).toBeCloseTo(CarouselGLEngine.TILE_WIDTH + 0.25, 5);
      expect(CarouselGLEngine.AUTO_SCROLL_SPEED).toBe(0.55);

      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const firstTile = engine.getTiles()[0];
      expect(firstTile.mesh.geometry.parameters.width).toBeCloseTo(CarouselGLEngine.TILE_WIDTH, 5);
      expect(firstTile.mesh.geometry.parameters.height).toBeCloseTo(4.6, 5);
      expect(firstTile.mesh.geometry.parameters.widthSegments).toBe(24);
      expect(firstTile.mesh.geometry.parameters.heightSegments).toBe(16);
      expect(firstTile.material.uniforms.uTileHalfH.value).toBeCloseTo(2.3, 5);
    });

    it('pulls back camera.position.z on narrow portrait viewports so card width * 1.08 fits horizontally', () => {
      Object.defineProperty(container, 'clientWidth', { configurable: true, value: 375 });
      Object.defineProperty(container, 'clientHeight', { configurable: true, value: 812 });

      engine = new CarouselGLEngine(PROJECTS);
      engine.mount(container);

      const camera = engine.getCamera();
      expect(camera?.position.z).toBeGreaterThan(CarouselGLEngine.CAM_Z);
      expect(engine.getViewportWidth()).toBeCloseTo(CarouselGLEngine.TILE_WIDTH * 1.08, 3);

      // Resizing back to desktop 1200x800 restores base CAM_Z = 8.0
      Object.defineProperty(container, 'clientWidth', { configurable: true, value: 1200 });
      Object.defineProperty(container, 'clientHeight', { configurable: true, value: 800 });
      engine.resize();
      expect(camera?.position.z).toBeCloseTo(CarouselGLEngine.CAM_Z, 3);
    });
  });

  describe('8. Continuous Auto-Scroll, Infinite 3-Replica Wrap & Cross-Replica Focus', () => {
    it('drifts continuously via auto-scroll in renderFrame(dt) without triggering audio ticks', () => {
      const onIndexChange = vi.fn();
      engine = new CarouselGLEngine(PROJECTS, {
        autoScroll: true,
        autoScrollSpeed: 2.0,
        onIndexChange,
      });
      engine.mount(container);

      expect(engine.getAutoScrollActive()).toBe(true);
      const initialX = engine.getTrack()!.position.x;

      const audioSynth = engine.getAudioSynth()!;
      const audioSpy = vi.spyOn(audioSynth, 'triggerIndexCrossing');

      // Advance one 100ms step
      engine.renderFrame(0.1);
      const afterOneStep = engine.getTrack()!.position.x;
      expect(afterOneStep).toBeCloseTo(initialX - 0.2, 4);

      // Advance enough steps to cross at least one project index boundary
      for (let i = 0; i < 30; i++) {
        engine.renderFrame(0.1);
      }

      expect(onIndexChange).toHaveBeenCalled();
      expect(audioSpy).not.toHaveBeenCalled();
    });

    it('wraps seamlessly across 3-replica periodic boundary without velocity/warp spikes or uGray flicker', () => {
      engine = new CarouselGLEngine(PROJECTS, {
        autoScroll: true,
        autoScrollSpeed: 5.0,
      });
      engine.mount(container);

      const span = PROJECTS.length * CarouselGLEngine.TILE_UNIT;
      const halfSpan = span / 2;

      // Jump to last project (near -halfSpan) and drift across the wrap boundary
      engine.setSelectedIndex(PROJECTS.length - 1, true);
      const initialNegX = engine.getTrack()!.position.x;
      expect(initialNegX).toBeLessThan(0);

      let wrappedToPositive = false;
      let prevWarp = 0;
      for (let i = 0; i < 40; i++) {
        engine.renderFrame(0.05);
        const x = engine.getTrack()!.position.x;
        expect(x).toBeGreaterThanOrEqual(-halfSpan);
        expect(x).toBeLessThan(halfSpan);
        if (x > 0) {
          wrappedToPositive = true;
        }

        // Warp intensity must stay continuous and negative during negative auto-scroll drift
        // (a wrap spike where delta jumps by +span would flip warp positive or cause a large jump)
        const warp = engine.getTiles()[0].material.uniforms.uWarpIntensity.value;
        expect(warp).toBeLessThanOrEqual(0);
        expect(Math.abs(warp - prevWarp)).toBeLessThan(0.08);
        prevWarp = warp;
      }

      expect(wrappedToPositive).toBe(true);

      // Active center tile should resolve across any replica and remain focused (low uGray)
      const centerTile = engine.getCenterTile();
      expect(centerTile).not.toBeNull();
      expect(centerTile!.index).toBe(engine.getSelectedIndex());
      expect(centerTile!.material.uniforms.uGray.value).toBeLessThan(0.6);
    });

    it('wraps pointer drag infinitely across replica boundaries without clamping at ends', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: false });
      engine.mount(container);

      const span = PROJECTS.length * CarouselGLEngine.TILE_UNIT;
      const halfSpan = span / 2;
      const minClamped = -2.5 * CarouselGLEngine.TILE_UNIT;

      // Jump to last project (-2.5 * TILE_UNIT) and drag left past -3.0 * TILE_UNIT wrap boundary
      engine.setSelectedIndex(PROJECTS.length - 1, true);
      container.dispatchEvent(new PointerEvent('pointerdown', { clientX: 600, clientY: 400, button: 0 }));
      container.dispatchEvent(new PointerEvent('pointermove', { clientX: 600 - 500, clientY: 400 }));
      const xAfterWrap = engine.getTrack()!.position.x;
      expect(xAfterWrap).toBeGreaterThanOrEqual(-halfSpan);
      expect(xAfterWrap).toBeLessThan(halfSpan);
      // Because -2.5 * unit - 6.0 wraps across -3.0 * unit into positive range (> 0), not clamped at minClamped
      expect(xAfterWrap).not.toBeCloseTo(minClamped, 2);
      expect(xAfterWrap).toBeGreaterThan(0);
      container.dispatchEvent(new PointerEvent('pointerup', { clientX: 100, clientY: 400 }));
    });

    it('takes shortest wrapped delta when setSelectedIndex animates from last project back to 0', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: false });
      engine.mount(container);

      engine.setSelectedIndex(PROJECTS.length - 1, true);
      const startX = engine.getTrack()!.position.x; // (-5 + 2.5) * unit = -2.5 * unit
      const targetX = 2.5 * CarouselGLEngine.TILE_UNIT; // scrollForIndex(0)

      // Animated transition from index 5 (-2.5 * unit) to index 0 (+2.5 * unit) has shortestWrappedDelta = -1.0 * unit
      // So mid-flight scrollX passes outside (startX, targetX) via -halfSpan wrap, never through x = 0
      engine.setSelectedIndex(0, false);
      gsap.globalTimeline.time(gsap.globalTimeline.time() + 0.15);
      engine.renderFrame(0.016);
      const nextX = engine.getTrack()!.position.x;

      expect(nextX < startX || nextX > targetX).toBe(true);
    });
  });

  describe('9. prefers-reduced-motion Support & Headless Safety', () => {
    it('disables auto-scroll when prefers-reduced-motion matches and toggles live on media query change', () => {
      let changeHandler: ((e: MediaQueryListEvent) => void) | null = null;
      const removeListenerSpy = vi.fn();
      const matchMediaMock = vi.fn().mockImplementation(() => ({
        matches: true,
        addEventListener: (_event: string, cb: (e: MediaQueryListEvent) => void) => {
          changeHandler = cb;
        },
        removeEventListener: removeListenerSpy,
      }));
      vi.stubGlobal('matchMedia', matchMediaMock);

      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      expect(engine.getAutoScrollActive()).toBe(false);
      const startX = engine.getTrack()!.position.x;
      engine.renderFrame(0.1);
      expect(engine.getTrack()!.position.x).toBeCloseTo(startX, 5);

      // Live toggle off reduced motion -> auto-scroll resumes
      expect(changeHandler).not.toBeNull();
      changeHandler!({ matches: false } as MediaQueryListEvent);
      expect(engine.getAutoScrollActive()).toBe(true);
      engine.renderFrame(0.1);
      expect(engine.getTrack()!.position.x).toBeLessThan(startX);

      engine.destroy();
      expect(removeListenerSpy).toHaveBeenCalled();
      vi.unstubAllGlobals();
    });

    it('guards safely when window.matchMedia returns minimal object without addEventListener/removeEventListener', () => {
      vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));

      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      expect(() => {
        engine!.mount(container);
        engine!.destroy();
      }).not.toThrow();

      vi.unstubAllGlobals();
    });
  });

  describe('10. Hover-Stop, Loop-Safe Horizontal Adjustment, Per-Tile Hover Tilt & Resume', () => {
    it('pauses auto-scroll on hover and holds still without tweening when hovered card is already comfortably inside viewport', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      const initialX = engine.getTrack()!.position.x;

      // Hover at center of container (hits centered card 0, which has worldX = 0 and adjustDelta = 0)
      container.dispatchEvent(
        new PointerEvent('pointerenter', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );

      expect(engine.getIsHovered()).toBe(true);
      expect(engine.getAutoScrollActive()).toBe(false);

      // Advance frames while hovered: scrollX must hold completely still
      engine.renderFrame(0.1);
      engine.renderFrame(0.1);
      expect(engine.getTrack()!.position.x).toBeCloseTo(initialX, 5);
    });

    it('nudges partially clipped edge card into safe viewport margin once without infinite hover feedback loop', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      const initialX = engine.getTrack()!.position.x;

      // Hover near the right edge of the 1200x800 viewport where index 1 (worldX = +TILE_UNIT) is partially clipped
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1150, clientY: 400, pointerType: 'mouse' })
      );

      expect(engine.getIsHovered()).toBe(true);

      // Deterministically advance GSAP globalTimeline past the 0.45s hover settle tween
      for (let i = 0; i < 10; i++) {
        gsap.globalTimeline.time(gsap.globalTimeline.time() + 0.06);
        engine.renderFrame(0.016);
      }

      const settledX = engine.getTrack()!.position.x;
      // Right-clipped card (cardWorldX > 0) requires a negative scrollX adjustment to bring its right edge inside safeHalf
      expect(settledX).toBeLessThan(initialX);

      // Verify card 1 right edge is now inside viewportWidth / 2
      const tile1 = engine.getTiles().find((t) => t.rep === 0 && t.index === 1)!;
      const worldX1 = tile1.mesh.position.x + settledX;
      expect(worldX1 + CarouselGLEngine.TILE_WIDTH / 2).toBeLessThanOrEqual(
        engine.getViewportWidth() / 2 + 0.05
      );

      // Sub-4px jitter or repeated pointermove over the same settled card must NOT start another tween
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1151, clientY: 401, pointerType: 'mouse' })
      );
      for (let i = 0; i < 5; i++) {
        gsap.globalTimeline.time(gsap.globalTimeline.time() + 0.1);
        engine.renderFrame(0.016);
      }
      expect(engine.getTrack()!.position.x).toBeCloseTo(settledX, 4);
    });

    it('resumes auto-scroll on pointerleave when not dragging, and stays paused if dragging is active', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      container.dispatchEvent(
        new PointerEvent('pointerenter', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(true);
      expect(engine.getAutoScrollActive()).toBe(false);

      // Leave while not dragging -> auto-scroll resumes immediately
      container.dispatchEvent(
        new PointerEvent('pointerleave', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getAutoScrollActive()).toBe(true);

      const xBefore = engine.getTrack()!.position.x;
      engine.renderFrame(0.1);
      expect(engine.getTrack()!.position.x).toBeLessThan(xBefore);

      // Start dragging, then leave while still holding pointerdown -> stays paused until pointerup
      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 600, clientY: 400, button: 0, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new PointerEvent('pointerleave', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getAutoScrollActive()).toBe(false);

      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getAutoScrollActive()).toBe(true);
    });

    it('keeps empty viewport space unhovered, auto-scrolling, grab-cursored, and all 18 tiles flat at (0, 0)', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      expect(container.style.cursor).toBe('grab');

      // Top-right empty corner, top empty band, and inter-card gap (~1052px in 1200x800)
      const emptyCoords = [
        { x: 1200, y: 0 },
        { x: 600, y: 50 },
        { x: 1052, y: 400 },
      ];

      for (const pos of emptyCoords) {
        container.dispatchEvent(
          new PointerEvent('pointermove', { clientX: pos.x, clientY: pos.y, pointerType: 'mouse' })
        );
        engine.renderFrame(0.05);

        expect(engine.getIsHovered()).toBe(false);
        expect(engine.getHoveredTile()).toBeNull();
        expect(engine.getAutoScrollActive()).toBe(true);
        expect(container.style.cursor).toBe('grab');

        const track = engine.getTrack()!;
        expect(track.parent).toBe(engine.getScene());
        expect(track.rotation.x).toBe(0);
        expect(track.rotation.y).toBe(0);

        engine.getTiles().forEach((tile) => {
          expect(tile.mesh.rotation.x).toBe(0);
          expect(tile.mesh.rotation.y).toBe(0);
        });
      }
    });

    it('tilts only the hovered card mesh via local raycast UV (±7°) while keeping track and other 17 tiles flat, then resets in empty space', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      // Hover upper-right quadrant of centered card 0 (worldX=0 spans ~[161px, 1039px], y spans ~[153px, 647px])
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 780, clientY: 280, pointerType: 'mouse' })
      );

      const hoveredTile = engine.getHoveredTile();
      expect(engine.getIsHovered()).toBe(true);
      expect(hoveredTile).not.toBeNull();
      expect(hoveredTile!.rep).toBe(0);
      expect(hoveredTile!.index).toBe(0);
      expect(container.style.cursor).toBe('pointer');
      expect(engine.getAutoScrollActive()).toBe(false);

      for (let i = 0; i < 25; i++) {
        engine.renderFrame(0.05);
      }

      const maxRad = THREE.MathUtils.degToRad(CarouselGLEngine.MAX_CARD_TILT_DEG);
      expect(hoveredTile!.mesh.rotation.y).toBeGreaterThan(0);
      expect(hoveredTile!.mesh.rotation.y).toBeLessThanOrEqual(maxRad + 1e-4);
      expect(hoveredTile!.mesh.rotation.x).toBeLessThan(0);
      expect(hoveredTile!.mesh.rotation.x).toBeGreaterThanOrEqual(-maxRad - 1e-4);

      const track = engine.getTrack()!;
      expect(track.parent).toBe(engine.getScene());
      expect(track.rotation.x).toBe(0);
      expect(track.rotation.y).toBe(0);

      // All 17 other tiles must remain completely flat at (0, 0)
      engine.getTiles().forEach((tile) => {
        if (tile !== hoveredTile) {
          expect(tile.mesh.rotation.x).toBe(0);
          expect(tile.mesh.rotation.y).toBe(0);
        }
      });

      // Moving pointer into empty space clears hover and lerps the tilted tile back to (0, 0)
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 600, clientY: 50, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getHoveredTile()).toBeNull();
      expect(container.style.cursor).toBe('grab');

      for (let i = 0; i < 40; i++) {
        engine.renderFrame(0.05);
      }
      expect(hoveredTile!.mesh.rotation.x).toBe(0);
      expect(hoveredTile!.mesh.rotation.y).toBe(0);
    });

    it('detects hover automatically when auto-scroll moves a card beneath a stationary cursor parked in empty gap', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true, autoScrollSpeed: 2.0 });
      engine.mount(container);

      // Park cursor in the gap between card 0 and card 1 (~1052px in 1200x800)
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1052, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getHoveredTile()).toBeNull();
      expect(container.style.cursor).toBe('grab');

      // Advance simulation without moving the mouse: card 1 scrolls leftward under (1052, 400)
      for (let i = 0; i < 10 && !engine.getIsHovered(); i++) {
        engine.renderFrame(0.05);
      }

      expect(engine.getIsHovered()).toBe(true);
      expect(engine.getHoveredTile()?.index).toBe(1);
      expect(container.style.cursor).toBe('pointer');
      expect(engine.getAutoScrollActive()).toBe(false);
    });

    it('coasts with 0.92 damping after fast swipe release, disables hover-pin until velocity <= 0.35, and resumes auto-scroll over empty space', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      // Park pointer at right-clipped card 1 edge (1150, 400) and perform a fast swipe
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1150, clientY: 400, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 1150, clientY: 400, button: 0, pointerType: 'mouse' })
      );
      expect(container.style.cursor).toBe('grabbing');

      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1120, clientY: 400, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 1120, clientY: 400, pointerType: 'mouse' })
      );

      // Right after swipe release: coasting active, auto-scroll off, hover-pin disabled, cursor 'grab'
      expect(engine.getIsCoasting()).toBe(true);
      expect(engine.getAutoScrollActive()).toBe(false);
      expect(engine.getIsHovered()).toBe(false);
      expect(container.style.cursor).toBe('grab');

      // Initial coasting frames (velocity > PIN_REENABLE_VELOCITY): track moves, hover stays disabled
      const scrollAtRelease = engine.getTrack()!.position.x;
      engine.renderFrame(0.016);
      expect(engine.getTrack()!.position.x).toBeLessThan(scrollAtRelease);
      expect(engine.getIsHovered()).toBe(false);

      // Move pointer over center card location (600, 400) while still coasting fast
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(false);

      // Step frames until velocity crosses <= 0.35 and hands off cleanly to hover over card
      let handedOffToHover = false;
      for (let i = 0; i < 100; i++) {
        engine.renderFrame(0.016);
        if (engine.getIsHovered()) {
          handedOffToHover = true;
          break;
        }
      }
      expect(handedOffToHover).toBe(true);
      expect(engine.getIsCoasting()).toBe(false);
      expect(container.style.cursor).toBe('pointer');

      // Now test coasting over empty space (600, 50): coasts all the way below 0.04, then resumes auto-scroll
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 600, clientY: 50, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 600, clientY: 50, button: 0, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 575, clientY: 50, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 575, clientY: 50, pointerType: 'mouse' })
      );
      expect(engine.getIsCoasting()).toBe(true);
      expect(engine.getAutoScrollActive()).toBe(false);

      for (let i = 0; i < 120 && engine.getIsCoasting(); i++) {
        engine.renderFrame(0.016);
      }

      expect(engine.getIsCoasting()).toBe(false);
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getAutoScrollActive()).toBe(true);
    });

    it('keeps hover-pin disabled during snapTween until snapRemainingDelta <= 0.25', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: false });
      engine.mount(container);

      // Park pointer at center where card 0 currently is, then snap to index 2 (large delta > 0.25)
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(true);

      engine.setSelectedIndex(2, false);
      gsap.globalTimeline.time(gsap.globalTimeline.time() + 0.05);
      engine.renderFrame(0.016);

      // Mid-snap (> 0.25 remaining): hover stays disabled
      expect(engine.getIsHovered()).toBe(false);

      // Near completion (0.8s duration -> advance to 0.78s, remaining delta <= 0.25): hover re-enables on card 2
      gsap.globalTimeline.time(gsap.globalTimeline.time() + 0.73);
      engine.renderFrame(0.016);

      expect(engine.getIsHovered()).toBe(true);
      expect(engine.getHoveredTile()?.index).toBe(2);
    });

    it('eases auto-scroll speed in from 0 to full speed over 0.6s after hover ends (pointerleave or empty space)', () => {
      expect(CarouselGLEngine.AUTO_SCROLL_EASE_IN_DURATION).toBe(0.6);

      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true, autoScrollSpeed: 1.0 });
      engine.mount(container);

      // Initial mount cruises at full autoScrollSpeed
      expect(engine.getCurrentAutoScrollSpeed()).toBeCloseTo(1.0, 5);

      // Hovering a card pauses auto-scroll and resets ramp to 0
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(true);
      expect(engine.getCurrentAutoScrollSpeed()).toBe(0);

      // End hover via pointerleave -> speed starts at 0 and eases in quadratically
      container.dispatchEvent(
        new PointerEvent('pointerleave', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getAutoScrollActive()).toBe(true);
      expect(engine.getCurrentAutoScrollSpeed()).toBe(0);

      const x0 = engine.getTrack()!.position.x;
      engine.renderFrame(0.15); // t = 0.25 -> (0.25)^2 = 0.0625
      const speedAt150ms = engine.getCurrentAutoScrollSpeed();
      expect(speedAt150ms).toBeCloseTo(0.0625, 4);
      expect(engine.getTrack()!.position.x).toBeCloseTo(x0 - 0.0625 * 0.15, 5);

      engine.renderFrame(0.15); // t = 0.50 -> (0.50)^2 = 0.25
      const speedAt300ms = engine.getCurrentAutoScrollSpeed();
      expect(speedAt300ms).toBeCloseTo(0.25, 4);
      expect(speedAt300ms).toBeGreaterThan(speedAt150ms);

      // Re-hovering mid-ramp resets ramp back to 0
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 600, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getCurrentAutoScrollSpeed()).toBe(0);

      // Move off card into empty space -> resumes from 0 and reaches full speed at >= 0.6s
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1200, clientY: 0, pointerType: 'mouse' })
      );
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getCurrentAutoScrollSpeed()).toBe(0);

      engine.renderFrame(0.3);
      expect(engine.getCurrentAutoScrollSpeed()).toBeCloseTo(0.25, 4);
      engine.renderFrame(0.3);
      expect(engine.getCurrentAutoScrollSpeed()).toBeCloseTo(1.0, 5);
    });

    it('exposes calibrated phase-2 constants and clears coasting, hover, pointer, and cursor state on destroy()', () => {
      expect(CarouselGLEngine.MAX_CARD_TILT_DEG).toBe(7);
      expect(CarouselGLEngine.TILT_LERP_SPEED).toBe(12);
      expect(CarouselGLEngine.PIN_REENABLE_VELOCITY).toBe(0.35);
      expect(CarouselGLEngine.SWIPE_STOP_VELOCITY).toBe(0.04);
      expect(CarouselGLEngine.PIN_REENABLE_SNAP_DELTA).toBe(0.25);
      expect(CarouselGLEngine.MAX_INERTIA_SPEED).toBe(24.0);

      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 600, clientY: 400, button: 0, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 520, clientY: 400, pointerType: 'mouse' })
      );
      vi.advanceTimersByTime(16);
      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 520, clientY: 400, pointerType: 'mouse' })
      );
      expect(engine.getIsCoasting()).toBe(true);

      engine.destroy();
      expect(engine.getIsCoasting()).toBe(false);
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getHoveredTile()).toBeNull();
      expect(engine.getAutoScrollActive()).toBe(false);
      expect(container.style.cursor).toBe('');

      // Post-destroy calls are safe no-ops
      expect(() => {
        engine!.renderFrame(0.016);
        container.dispatchEvent(new PointerEvent('pointermove', { clientX: 600, clientY: 400 }));
      }).not.toThrow();
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getIsCoasting()).toBe(false);
    });

    it('highlights a hovered side card toward full color (uGray -> 0) and cleans up active hover tween on destroy()', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      const tile1 = engine.getTiles().find((t) => t.rep === 0 && t.index === 1)!;
      expect(tile1.material.uniforms.uGray.value).toBe(1);

      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1150, clientY: 400, pointerType: 'mouse' })
      );
      engine.renderFrame(0.016);
      engine.renderFrame(0.016);

      expect(tile1.material.uniforms.uGray.value).toBeLessThan(1);

      engine.destroy();
      expect(engine.getIsHovered()).toBe(false);
      expect(engine.getAutoScrollActive()).toBe(false);
    });

    it('drags smoothly from current rendered scrollX when interrupting an in-flight hoverTween without jumping to its target', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: true });
      engine.mount(container);

      // Start hoverTween on right-clipped edge card (index 1)
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1150, clientY: 400, pointerType: 'mouse' })
      );

      // Advance only partially through the 0.45s hoverTween (e.g. ~0.05s)
      gsap.globalTimeline.time(gsap.globalTimeline.time() + 0.05);
      engine.renderFrame(0.016);
      const midTweenX = engine.getTrack()!.position.x;

      // Immediately grab and drag by 10px (+0.12 world units): must move from midTweenX, not teleport to tween end
      container.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: 1150, clientY: 400, button: 0, pointerType: 'mouse' })
      );
      container.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 1160, clientY: 400, pointerType: 'mouse' })
      );

      const afterDragX = engine.getTrack()!.position.x;
      expect(afterDragX).toBeCloseTo(midTweenX + 10 * CarouselGLEngine.DRAG_SENSITIVITY, 3);

      container.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 1160, clientY: 400, pointerType: 'mouse' })
      );
    });

    it('shares 6 ProjectCardTextures across 18 tiles, hot-swaps uTexture & disposes old 6 on setTheme(), preserves scrollX/index, and suppresses shockwave under reduced motion', () => {
      engine = new CarouselGLEngine(PROJECTS, { autoScroll: false, theme: 'light' });
      engine.mount(container);

      const tiles = engine.getTiles();
      expect(tiles).toHaveLength(18);
      const uniqueInitial = new Set(tiles.map((t) => t.cardTexture));
      expect(uniqueInitial.size).toBe(6);

      const disposeSpies = Array.from(uniqueInitial).map((ct) => vi.spyOn(ct, 'dispose'));

      engine.setSelectedIndex(2, true);
      const scrollBefore = engine.getScrollX();
      expect(engine.getSelectedIndex()).toBe(2);

      engine.setTheme('dark');
      expect(engine.getTheme()).toBe('dark');
      expect(engine.getSelectedIndex()).toBe(2);
      expect(engine.getScrollX()).toBeCloseTo(scrollBefore, 6);

      const uniqueAfter = new Set(tiles.map((t) => t.cardTexture));
      expect(uniqueAfter.size).toBe(6);
      for (const tile of tiles) {
        expect(tile.material.uniforms.uTexture.value).toBe(tile.texture);
        expect(tile.cardTexture.getTheme()).toBe('dark');
        expect(uniqueInitial.has(tile.cardTexture)).toBe(false);
      }
      for (const spy of disposeSpies) {
        expect(spy).toHaveBeenCalledTimes(1);
      }
      expect(engine.getParticleBurst()?.material.blending).toBe(THREE.AdditiveBlending);

      // Guard triggerShockwave under prefers-reduced-motion
      (engine as any).prefersReducedMotion = true;
      const burst = engine.getParticleBurst()!;
      const triggerSpy = vi.spyOn(burst, 'trigger');
      engine.triggerShockwave();
      expect(triggerSpy).not.toHaveBeenCalled();
    });
  });
});
