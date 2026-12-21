import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { DotGlobeEngine } from '../DotGlobeEngine';
import { createEgyptColorRule, EGYPT_FOCUS_PHI } from '../worldLandData';
import type { GlobeColorRule } from '../types';

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  return {
    ...actual,
    WebGLRenderer: vi.fn(),
  };
});

function createMockWebGLRenderer() {
  const dispose = vi.fn();
  const setPixelRatio = vi.fn();
  const setSize = vi.fn();
  const setClearColor = vi.fn();
  const render = vi.fn();
  return {
    instance: { dispose, setPixelRatio, setSize, setClearColor, render },
    dispose,
    setPixelRatio,
    setSize,
    render,
  };
}

describe('DotGlobeEngine', () => {
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 320 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 320 });
    document.body.appendChild(container);
  });

  function mockWebGLEnvironment() {
    const mock = createMockWebGLRenderer();
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type === 'webgl2' || type === 'webgl') {
        return {} as unknown as WebGLRenderingContext;
      }
      return origGetContext ? origGetContext.apply(this, [type, ...args] as any) : null;
    });
    vi.spyOn(THREE, 'WebGLRenderer').mockImplementation(function () {
      return mock.instance as any;
    });
    return mock;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('implements the Engine contract with id "dot-globe"', () => {
    const engine = new DotGlobeEngine();
    expect(engine.id).toBe('dot-globe');
    expect(typeof engine.mount).toBe('function');
    expect(typeof engine.destroy).toBe('function');
    expect(typeof engine.resize).toBe('function');
  });

  it('creates and removes an owned canvas when mounted into an empty container', () => {
    mockWebGLEnvironment();
    const engine = new DotGlobeEngine();
    engine.mount(container);

    const canvas = container.querySelector('canvas');
    expect(canvas).toBeTruthy();
    expect(canvas?.style.cursor).toBe('grab');

    engine.destroy();
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('reuses an existing canvas inside container without removing it on destroy', () => {
    mockWebGLEnvironment();
    const existingCanvas = document.createElement('canvas');
    existingCanvas.setAttribute('data-globe-canvas', '');
    container.appendChild(existingCanvas);

    const engine = new DotGlobeEngine();
    engine.mount(container);

    expect(container.querySelectorAll('canvas')).toHaveLength(1);
    expect(container.querySelector('canvas')).toBe(existingCanvas);

    engine.destroy();
    expect(container.querySelector('canvas')).toBe(existingCanvas);
  });

  it('initializes oriented toward Egypt (EGYPT_FOCUS_PHI) and auto-rotates slowly', () => {
    mockWebGLEnvironment();
    const rafRef: { cb: FrameRequestCallback | null } = { cb: null };
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafRef.cb = cb;
      return 1;
    });

    const engine = new DotGlobeEngine({
      colorRules: [createEgyptColorRule('#1753CB')],
    });
    engine.mount(container);

    const initialPhi = engine.getPhi();
    expect(initialPhi).toBeCloseTo(EGYPT_FOCUS_PHI, 4);

    // Advance one animation frame
    expect(rafRef.cb).not.toBeNull();
    rafRef.cb!(16);
    const delta = engine.getPhi() - initialPhi;
    expect(delta).toBeGreaterThan(0);
    expect(delta).toBeLessThanOrEqual(0.002);

    engine.destroy();
  });

  it('supports runtime setColorRules() and exposes land dots', () => {
    mockWebGLEnvironment();
    const engine = new DotGlobeEngine({ mapSamples: 4000 });
    engine.mount(container);

    const dots = engine.getDots();
    expect(dots.length).toBeGreaterThan(900);

    const customRules: GlobeColorRule[] = [
      { type: 'indices', indices: [0, 1, 2], color: '#00ffaa' },
    ];
    expect(() => engine.setColorRules(customRules)).not.toThrow();

    engine.destroy();
  });

  it('handles pointer drag physics and cursor states cleanly', () => {
    mockWebGLEnvironment();
    const engine = new DotGlobeEngine();
    engine.mount(container);

    const canvas = container.querySelector('canvas')!;
    const startPhi = engine.getPhi();

    canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, pointerId: 1 }));
    expect(canvas.style.cursor).toBe('grabbing');

    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, pointerId: 1 }));
    expect(engine.getPhi()).toBeGreaterThan(startPhi);

    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: 200, pointerId: 1 }));
    expect(canvas.style.cursor).toBe('grab');

    engine.destroy();
  });

  it('updates renderer dimensions on resize()', () => {
    const mock = mockWebGLEnvironment();

    const engine = new DotGlobeEngine();
    engine.mount(container);

    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 400 });
    const renderCallsBefore = mock.render.mock.calls.length;
    engine.resize();

    expect(mock.setSize).toHaveBeenCalledWith(400, 400, false);
    expect(mock.render.mock.calls.length).toBeGreaterThan(renderCallsBefore);
    engine.destroy();
  });

  it('gracefully falls back without throwing when WebGL is unavailable or throws', () => {
    const engine = new DotGlobeEngine();
    expect(() => engine.mount(container)).not.toThrow();
    expect(container.querySelector('canvas')).toBeTruthy();
    expect(() => engine.resize()).not.toThrow();
    expect(() => engine.setColorRules([createEgyptColorRule()])).not.toThrow();
    expect(() => engine.destroy()).not.toThrow();

    mockWebGLEnvironment();
    vi.mocked(THREE.WebGLRenderer).mockImplementationOnce(function () {
      throw new Error('WebGL unavailable');
    });
    const throwingEngine = new DotGlobeEngine();
    expect(() => throwingEngine.mount(container)).not.toThrow();
    expect(() => throwingEngine.destroy()).not.toThrow();
  });

  it('disposes WebGL resources, rAF, and event listeners on destroy and is idempotent', () => {
    const mock = mockWebGLEnvironment();
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    const windowRemoveSpy = vi.spyOn(window, 'removeEventListener');

    const engine = new DotGlobeEngine();
    engine.mount(container);
    const canvas = container.querySelector('canvas')!;
    const canvasRemoveSpy = vi.spyOn(canvas, 'removeEventListener');

    engine.destroy();

    expect(cancelSpy).toHaveBeenCalled();
    expect(mock.dispose).toHaveBeenCalledTimes(1);
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function));
    expect(canvasRemoveSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function));
    expect(windowRemoveSpy).toHaveBeenCalledWith('resize', expect.any(Function));

    expect(() => {
      engine.destroy();
      engine.destroy();
    }).not.toThrow();
  });

  it('decouples sphereBaseColor from land dot baseColor, updates uLightMode via setStudioTheme(), and pauses spin under reduced motion', () => {
    const mock = mockWebGLEnvironment();
    const rafRef: { cb: FrameRequestCallback | null } = { cb: null };
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafRef.cb = cb;
      return 1;
    });

    const engine = new DotGlobeEngine({
      theme: 'light',
      mapSamples: 4000,
    });
    engine.mount(container);

    const renderedScene = mock.render.mock.calls[0][0] as THREE.Scene;
    const backdropMesh = renderedScene.children.find(
      (child): child is THREE.Mesh => child instanceof THREE.Mesh
    )!;
    const pointsMesh = renderedScene.children.find(
      (child): child is THREE.Points => child instanceof THREE.Points
    )!;
    const backdropMat = backdropMesh.material as THREE.ShaderMaterial;
    const pointsMat = pointsMesh.material as THREE.ShaderMaterial;

    expect(backdropMat.uniforms.uLightMode.value).toBe(1);
    expect(pointsMat.uniforms.uLightMode.value).toBe(1);
    expect(backdropMat.uniforms.uBaseColor.value.x).toBeCloseTo(0xee / 255, 2);
    expect(backdropMat.fragmentShader).toContain('r > 1.015');

    engine.setStudioTheme('dark');
    expect(backdropMat.uniforms.uLightMode.value).toBe(0);
    expect(pointsMat.uniforms.uLightMode.value).toBe(0);
    expect(backdropMat.uniforms.uBaseColor.value.x).toBeCloseTo(0x14 / 255, 2);
    expect(rafRef.cb).not.toBeNull();
    engine.destroy();

    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList));

    const reducedEngine = new DotGlobeEngine();
    reducedEngine.mount(container);
    const phi0 = reducedEngine.getPhi();
    rafRef.cb?.(32);
    expect(reducedEngine.getPhi()).toBeCloseTo(phi0, 6);
    reducedEngine.destroy();
  });
});
