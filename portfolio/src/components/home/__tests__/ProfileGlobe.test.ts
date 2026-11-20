import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { DotGlobeEngine, EGYPT_LAND_POLYGON, EGYPT_FOCUS_PHI } from '@/engines/globe';
import { ProfileGlobeComponent, ProfileGlobe } from '../ProfileGlobe';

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
    setClearColor,
    render,
  };
}

describe('ProfileGlobeComponent', () => {
  let container: HTMLElement;
  let mockRenderer: ReturnType<typeof createMockWebGLRenderer>;

  beforeEach(() => {
    mockRenderer = createMockWebGLRenderer();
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
      return mockRenderer.instance as any;
    });

    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    container.remove();
  });

  describe('Exports and Alias', () => {
    it('exports both ProfileGlobeComponent and ProfileGlobe alias', () => {
      expect(ProfileGlobeComponent).toBeDefined();
      expect(ProfileGlobe).toBe(ProfileGlobeComponent);
    });
  });

  describe('DOM Structure and Bento Card Styling', () => {
    it('renders root element with data-bento-globe attribute and bento card classes', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const root = container.querySelector<HTMLElement>('[data-bento-globe="true"]');
      expect(root).toBeTruthy();
      expect(root?.className).toContain('p-5');
      expect(root?.className).toContain('sm:p-6');
      expect(root?.className).toContain('rounded-2xl');
      expect(root?.className).toContain('bg-white/[0.02]');
      expect(root?.className).toContain('border');
      expect(root?.className).toContain('border-white/10');
      expect(root?.className).toContain('backdrop-blur-sm');
      expect(root?.className).toContain('shadow-[0_8px_32px_rgba(0,0,0,0.37)]');
      expect(root?.className).toContain('flex');
      expect(root?.className).toContain('flex-col');
      expect(root?.className).toContain('justify-between');
      expect(root?.className).toContain('h-full');
      expect(root?.className).toContain('select-text');
      expect(root?.className).toContain('group/globe');
      expect(root?.className).toContain('overflow-hidden');
      expect(root?.className).toContain('relative');
      expect(root?.className).toContain('transition-colors');
      expect(root?.className).toContain('duration-200');
      expect(root?.className).toContain('hover:border-white/20');

      globe.destroy();
    });

    it('renders subtitle with exact uppercase tracking and typography', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const subtitle = container.querySelector<HTMLElement>('[data-globe-subtitle]');
      expect(subtitle).toBeTruthy();
      expect(subtitle?.textContent?.trim()).toBe('FLEXIBLE WITH TIMEZONES');
      expect(subtitle?.className).toContain('text-[11px]');
      expect(subtitle?.className).toContain('uppercase');
      expect(subtitle?.className).toContain('tracking-[0.2em]');
      expect(subtitle?.className).toContain('font-semibold');
      expect(subtitle?.className).toContain('text-neutral-400');
      expect(subtitle?.className).toContain('mb-1.5');
      expect(subtitle?.className).toContain('block');

      globe.destroy();
    });

    it('renders dynamic title with default country Egypt when no location is passed', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const title = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(title).toBeTruthy();
      expect(title?.className).toContain('text-base');
      expect(title?.className).toContain('sm:text-lg');
      expect(title?.className).toContain('font-bold');
      expect(title?.className).toContain('text-neutral-100');
      expect(title?.className).toContain('leading-snug');
      expect(title?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">Egypt</span>'
      );
      expect(title?.innerHTML).toContain(
        '<span class="text-neutral-400 font-normal">available globally</span>'
      );

      globe.destroy();
    });

    it('parses location correctly from location strings', () => {
      const globeSF = new ProfileGlobeComponent('San Francisco, CA');
      globeSF.mount(container);

      const titleSF = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(titleSF?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">San Francisco</span>'
      );
      expect(titleSF?.innerHTML).toContain(
        '<span class="text-neutral-400 font-normal">available globally</span>'
      );
      globeSF.destroy();

      const globeTokyo = new ProfileGlobeComponent('Tokyo, Japan');
      globeTokyo.mount(container);

      const titleTokyo = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(titleTokyo?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">Tokyo</span>'
      );
      globeTokyo.destroy();
    });

    it('falls back to Egypt for empty or whitespace-only locations', () => {
      const globeEmpty = new ProfileGlobeComponent('   ');
      globeEmpty.mount(container);

      const title = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(title?.innerHTML).toContain(
        'Based in <span class="text-[#ff4421] font-bold">Egypt</span>'
      );
      globeEmpty.destroy();
    });

    it('escapes unsafe HTML characters in location to prevent XSS', () => {
      const globeXSS = new ProfileGlobeComponent('<img src=x onerror=alert(1)>, Egypt');
      globeXSS.mount(container);

      const title = container.querySelector<HTMLElement>('[data-globe-title]');
      expect(title?.innerHTML).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(title?.querySelector('img')).toBeNull();
      globeXSS.destroy();
    });

    it('renders ambient glow wrapper behind the canvas', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const glow = container.querySelector<HTMLElement>('[data-globe-glow]');
      expect(glow).toBeTruthy();
      expect(glow?.getAttribute('aria-hidden')).toBe('true');
      expect(glow?.innerHTML).toContain('bg-[#ff4421]/15');

      globe.destroy();
    });

    it('renders stage and canvas element with data-globe-canvas attribute and grab cursor classes', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const stage = container.querySelector<HTMLElement>('[data-globe-stage]');
      expect(stage).toBeTruthy();

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-globe-canvas]');
      expect(canvas).toBeTruthy();
      expect(canvas?.className).toContain('cursor-grab');
      expect(canvas?.className).toContain('active:cursor-grabbing');
      expect(canvas?.className).toContain('touch-none');

      globe.destroy();
    });
  });

  describe('DotGlobeEngine Integration & Egypt Coloring', () => {
    it('configures DotGlobeEngine with Egypt #ff4421 rule, scale 1.2, theta 0.3, autoRotateSpeed 0.001, and Egypt initialPhi', () => {
      const mountSpy = vi.spyOn(DotGlobeEngine.prototype, 'mount');
      let rafCallback: FrameRequestCallback | null = null;
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
        rafCallback = cb;
        return 1;
      });

      const globe = new ProfileGlobeComponent('Egypt');
      globe.mount(container);

      expect(mountSpy).toHaveBeenCalledTimes(1);
      const engine = globe.getEngine();
      expect(engine).toBeInstanceOf(DotGlobeEngine);
      expect(engine?.getPhi()).toBeCloseTo(EGYPT_FOCUS_PHI, 4);
      expect(engine?.getTheta()).toBeCloseTo(0.3, 4);

      // Verify default Egypt #ff4421 accent coloring and scale 1.2 (radius = 0.8 * 1.2 = 0.96)
      expect(mockRenderer.render).toHaveBeenCalled();
      const renderedScene = mockRenderer.render.mock.calls[0][0] as THREE.Scene;
      const pointsMesh = renderedScene.children.find(
        (child): child is THREE.Points => child instanceof THREE.Points
      );
      expect(pointsMesh).toBeTruthy();

      const pointsMat = pointsMesh!.material as THREE.ShaderMaterial;
      expect(pointsMat.uniforms.uRadius.value).toBeCloseTo(0.8 * 1.2, 4);

      const accentAttr = pointsMesh!.geometry.getAttribute('aAccent') as THREE.BufferAttribute;
      const colorAttr = pointsMesh!.geometry.getAttribute('aColor') as THREE.BufferAttribute;
      let accentedCount = 0;
      for (let i = 0; i < accentAttr.count; i++) {
        if (accentAttr.getX(i) > 0.5) {
          accentedCount++;
          expect(colorAttr.getX(i)).toBeCloseTo(1, 2);
          expect(colorAttr.getY(i)).toBeCloseTo(0x44 / 255, 2);
          expect(colorAttr.getZ(i)).toBeCloseTo(0x21 / 255, 2);
        }
      }
      expect(accentedCount).toBeGreaterThan(0);

      // Verify slow auto-rotation step (0.001 per frame)
      expect(rafCallback).not.toBeNull();
      const phiBeforeTick = engine!.getPhi();
      rafCallback!(16);
      expect(engine!.getPhi() - phiBeforeTick).toBeCloseTo(0.001, 5);

      globe.destroy();
    });

    it('supports custom accentColor and custom colorRules via options', () => {
      const setColorRulesSpy = vi.spyOn(DotGlobeEngine.prototype, 'setColorRules');
      const globe = new ProfileGlobeComponent('Egypt', {
        accentColor: '#00ffaa',
      });
      globe.mount(container);

      expect(globe.getEngine()).toBeTruthy();
      globe.setColorRules([
        { type: 'polygon', ring: EGYPT_LAND_POLYGON, color: '#ffffff' },
      ]);
      expect(setColorRulesSpy).toHaveBeenCalledTimes(1);

      globe.destroy();
    });

    it('handles WebGL initialization error gracefully without throwing in mount', () => {
      vi.mocked(THREE.WebGLRenderer).mockImplementationOnce(function () {
        throw new Error('WebGL context lost or unsupported');
      });

      const globe = new ProfileGlobeComponent();
      expect(() => globe.mount(container)).not.toThrow();
      expect(container.querySelector('[data-bento-globe="true"]')).toBeTruthy();
      expect(() => globe.destroy()).not.toThrow();
    });
  });

  describe('Drag Interaction & Resize', () => {
    it('switches cursor style and updates phi on pointer drag', () => {
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-globe-canvas]')!;
      const initialPhi = globe.getEngine()!.getPhi();

      canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, pointerId: 1 }));
      expect(canvas.style.cursor).toBe('grabbing');

      canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, pointerId: 1 }));
      expect(globe.getEngine()!.getPhi()).toBeGreaterThan(initialPhi);

      canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: 200, pointerId: 1 }));
      expect(canvas.style.cursor).toBe('grab');

      globe.destroy();
    });

    it('forwards resize() to DotGlobeEngine', () => {
      const resizeSpy = vi.spyOn(DotGlobeEngine.prototype, 'resize');
      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      resizeSpy.mockClear();
      globe.resize();
      expect(resizeSpy).toHaveBeenCalledTimes(1);

      globe.destroy();
    });
  });

  describe('Lifecycle and Cleanup', () => {
    it('calls engine.destroy(), cancels rAF, removes listeners, and detaches root DOM on destroy', () => {
      const engineDestroySpy = vi.spyOn(DotGlobeEngine.prototype, 'destroy');
      const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');

      const globe = new ProfileGlobeComponent();
      globe.mount(container);

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-globe-canvas]')!;
      const removeSpy = vi.spyOn(canvas, 'removeEventListener');
      const windowRemoveSpy = vi.spyOn(window, 'removeEventListener');

      globe.destroy();

      expect(engineDestroySpy).toHaveBeenCalledTimes(1);
      expect(cancelSpy).toHaveBeenCalled();
      expect(removeSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function));
      expect(removeSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function));
      expect(windowRemoveSpy).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(container.querySelector('[data-bento-globe="true"]')).toBeNull();
    });

    it('is safe against multiple sequential destroy calls and supports repeated mount()', () => {
      const engineDestroySpy = vi.spyOn(DotGlobeEngine.prototype, 'destroy');
      const globe = new ProfileGlobeComponent();
      globe.mount(container);
      expect(engineDestroySpy).not.toHaveBeenCalled();

      globe.mount(container);
      expect(engineDestroySpy).toHaveBeenCalledTimes(1);

      expect(() => {
        globe.destroy();
        globe.destroy();
      }).not.toThrow();
      expect(engineDestroySpy).toHaveBeenCalledTimes(2);
    });
  });
});
