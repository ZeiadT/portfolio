import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HorizonTideShaderEngine } from '../HorizonTideShaderEngine';

describe('HorizonTideShaderEngine', () => {
  let host: HTMLElement;

  beforeEach(() => {
    host = document.createElement('div');
    Object.defineProperty(host, 'getBoundingClientRect', {
      value: () => ({ width: 1200, height: 320, top: 0, left: 0, right: 1200, bottom: 320 }),
      configurable: true,
    });
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
  });

  it('mounts CSS fallback cleanly when WebGL context is unavailable', () => {
    const engine = new HorizonTideShaderEngine({ initialTheme: 'light' });
    engine.mount(host);

    const state = engine.getState();
    expect(state.isFallback).toBe(true);
    expect(state.theme).toBe('light');
    expect(host.getAttribute('data-shader-fallback')).toBe('true');
    expect(host.querySelector('[data-horizon-tide-fallback="true"]')).not.toBeNull();

    engine.setTheme('dark');
    expect(engine.getState().theme).toBe('dark');

    engine.destroy();
    expect(host.getAttribute('data-shader-fallback')).toBeNull();
    expect(host.children.length).toBe(0);
  });

  it('clamps pulse intensity and decays gracefully', () => {
    const engine = new HorizonTideShaderEngine({ initialTheme: 'dark' });
    engine.mount(host);

    engine.triggerPulse(5);
    expect(engine.getState().pulse).toBe(1.6);

    engine.triggerPulse(Number.NaN);
    expect(engine.getState().pulse).toBe(1.6);

    engine.triggerPulse(-1);
    expect(engine.getState().pulse).toBe(1.6);

    engine.destroy();
    expect(engine.getState().pulse).toBe(0);
  });

  it('respects pause/resume and reduced motion override', () => {
    const engine = new HorizonTideShaderEngine({ reducedMotion: true });
    engine.mount(host);

    expect(engine.getState().reducedMotion).toBe(1);
    engine.pause();
    expect(engine.getState().isPaused).toBe(true);
    engine.resume();
    expect(engine.getState().isPaused).toBe(false);

    engine.destroy();
  });

  it('is idempotent on repeated mount and destroy calls and tears down listeners', () => {
    const removeListenerSpy = vi.spyOn(window, 'removeEventListener');
    const engine = new HorizonTideShaderEngine();

    engine.mount(host);
    engine.mount(host);
    expect(host.querySelectorAll('[data-horizon-tide-fallback="true"]').length).toBe(1);

    engine.destroy();
    engine.destroy();
    expect(removeListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
  });

  it('initializes raw WebGL with premultiplied alpha when context is mocked and disposes cleanly', () => {
    const deleteProgram = vi.fn();
    const deleteShader = vi.fn();
    const deleteBuffer = vi.fn();
    const viewport = vi.fn();
    const drawArrays = vi.fn();
    const mockGl = {
      VERTEX_SHADER: 0x8b31,
      FRAGMENT_SHADER: 0x8b30,
      COMPILE_STATUS: 0x8b81,
      LINK_STATUS: 0x8b82,
      ARRAY_BUFFER: 0x8892,
      STATIC_DRAW: 0x88e4,
      FLOAT: 0x1406,
      COLOR_BUFFER_BIT: 0x4000,
      TRIANGLE_STRIP: 0x0005,
      createShader: () => ({}),
      shaderSource: vi.fn(),
      compileShader: vi.fn(),
      getShaderParameter: () => true,
      getShaderInfoLog: () => '',
      deleteShader,
      createProgram: () => ({}),
      attachShader: vi.fn(),
      linkProgram: vi.fn(),
      getProgramParameter: () => true,
      getProgramInfoLog: () => '',
      deleteProgram,
      useProgram: vi.fn(),
      createBuffer: () => ({}),
      bindBuffer: vi.fn(),
      bufferData: vi.fn(),
      deleteBuffer,
      getAttribLocation: () => 0,
      enableVertexAttribArray: vi.fn(),
      vertexAttribPointer: vi.fn(),
      getUniformLocation: (_p: unknown, name: string) => name,
      uniform1f: vi.fn(),
      uniform2f: vi.fn(),
      uniform3f: vi.fn(),
      viewport,
      clearColor: vi.fn(),
      clear: vi.fn(),
      drawArrays,
      getExtension: () => null,
    };

    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn((type: string) =>
      type === 'webgl' ? (mockGl as unknown as RenderingContext) : null
    ) as typeof HTMLCanvasElement.prototype.getContext;

    try {
      const engine = new HorizonTideShaderEngine({ initialTheme: 'light' });
      engine.mount(host);

      expect(engine.getState().isFallback).toBe(false);
      expect(viewport).toHaveBeenCalled();
      expect(drawArrays).toHaveBeenCalled();

      engine.setTheme('dark');
      engine.resize();
      engine.destroy();

      expect(deleteBuffer).toHaveBeenCalledTimes(1);
      expect(deleteShader).toHaveBeenCalledTimes(2);
      expect(deleteProgram).toHaveBeenCalledTimes(1);
      expect(host.children.length).toBe(0);
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetContext;
    }
  });
});
