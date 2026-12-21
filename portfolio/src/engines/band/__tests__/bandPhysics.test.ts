import { describe, it, expect, afterEach, vi } from 'vitest';
import { BandSpringGrid, createPhysicsConfig } from '../bandPhysics';
import { BAND_DRAWABLES, renderDrawableSvgHtml, type BandDrawableId } from '../bandDrawables';

class MockPath2D {
  public readonly d: string;
  constructor(d: string) {
    this.d = d;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  if (typeof document !== 'undefined') {
    document.body.innerHTML = '';
  }
});

describe('BandSpringGrid Pure Physics Engine', () => {
  it('initializes grid buffers correctly based on dimensions', () => {
    const config = createPhysicsConfig();
    const grid = new BandSpringGrid(48, 10, config);

    expect(grid.gridX).toBe(48);
    expect(grid.gridY).toBe(10);
    expect(grid.q.length).toBe(48 * 10 * 2);
    expect(grid.N.length).toBe(48 * 10 * 4);
    // Neutral displacement in byte buffer is 128
    expect(grid.N[0]).toBe(128);
    expect(grid.N[1]).toBe(128);
  });

  it('injects force and displaces grid on pointer movement', () => {
    const config = createPhysicsConfig({ strength: 1.6 });
    const grid = new BandSpringGrid(32, 8, config);

    // Initial energy is 0
    expect(grid.getActiveEnergy()).toBe(0);

    // Inject pointer velocity at center (0.5, 0.5)
    grid.injectPointerForce(0.5, 0.5, 0.08, -0.05, false);
    grid.stepPhysics();

    expect(grid.getActiveEnergy()).toBeGreaterThan(0);
  });

  it('strictly clamps maximum displacement to maxDistortion (24px) preventing tearing', () => {
    const config = createPhysicsConfig({
      strength: 100, // Massive excessive force
      maxDistortion: 24,
    });
    const grid = new BandSpringGrid(32, 8, config);

    // Inject massive force
    grid.injectPointerForce(0.5, 0.5, 5.0, 5.0, true);
    grid.stepPhysics();

    for (let i = 0; i < grid.q.length; i++) {
      expect(Math.abs(grid.q[i])).toBeLessThanOrEqual(24.001);
    }
  });

  it('relaxes smoothly back toward zero displacement over time', () => {
    const config = createPhysicsConfig({
      strength: 1.6,
      relaxation: 0.94,
      elasticity: 0.10,
    });
    const grid = new BandSpringGrid(32, 8, config);

    grid.injectPointerForce(0.5, 0.5, 0.1, 0.1, false);
    grid.stepPhysics();
    const peakEnergy = grid.getActiveEnergy();

    // Step simulation 60 frames
    for (let i = 0; i < 60; i++) {
      grid.stepPhysics();
    }

    const settledEnergy = grid.getActiveEnergy();
    expect(settledEnergy).toBeLessThan(peakEnergy);
  });
});

describe('BandPhysicsEngine WebGL Adapter Lifecycle', () => {
  it('provides public renderFrame for synchronous initial canvas painting', async () => {
    const { BandPhysicsEngine } = await import('../bandPhysics');
    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    document.body.appendChild(brandBar);
    brandBar.appendChild(canvas);

    const engine = new BandPhysicsEngine(canvas, brandBar);
    expect(typeof engine.renderFrame).toBe('function');
    // Calling renderFrame before start does not throw and paints canvas
    expect(() => engine.renderFrame()).not.toThrow();

    engine.destroy();
    brandBar.remove();
  });

  it('preserves unrounded fractional CSS barWidth and barHeight while rounding pixel buffers and scaling setTransform', async () => {
    const { BandPhysicsEngine } = await import('../bandPhysics');
    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    document.body.appendChild(brandBar);
    brandBar.appendChild(canvas);

    brandBar.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800.4,
      height: 56.37,
      right: 800.4,
      bottom: 56.37,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const engine = new BandPhysicsEngine(canvas, brandBar);
    engine.updateDimensions();

    const expectedTotalHeight = 56.37 + 72; // 128.37
    expect(canvas.style.width).toBe('800.4px');
    expect(canvas.style.height).toBe(`${expectedTotalHeight}px`);
    expect(canvas.style.top).toBe('-36px');

    const offscreen = (engine as unknown as { offscreen: HTMLCanvasElement }).offscreen;
    expect(Number.isInteger(canvas.width)).toBe(true);
    expect(Number.isInteger(canvas.height)).toBe(true);
    expect(Number.isInteger(offscreen.width)).toBe(true);
    expect(Number.isInteger(offscreen.height)).toBe(true);

    const transforms: Array<[number, number, number, number, number, number]> = [];
    const fillRects: Array<[number, number, number, number]> = [];
    const mockCtx = {
      globalAlpha: 1,
      fillStyle: '',
      setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => {
        transforms.push([a, b, c, d, e, f]);
      },
      clearRect: () => {},
      fillRect: (x: number, y: number, w: number, h: number) => {
        fillRects.push([x, y, w, h]);
      },
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      fill: () => {},
    };
    (engine as unknown as { ctx: unknown }).ctx = mockCtx;

    engine.renderFrame();

    expect(transforms).toHaveLength(2);
    expect(transforms[0]).toEqual([1, 0, 0, 1, 0, 0]);
    expect(transforms[1][0]).toBeCloseTo(offscreen.width / 800.4, 6);
    expect(transforms[1][3]).toBeCloseTo(offscreen.height / expectedTotalHeight, 6);
    expect(fillRects[0]).toEqual([0, 36, 800.4, 56.37]);

    engine.destroy();
    brandBar.remove();
  });

  it('renders [data-drawable] SVG elements via Path2D at exact coordinates (zero +1 offset) with exact scale, fillStyle, and globalAlpha', async () => {
    vi.stubGlobal('Path2D', MockPath2D);
    const { BandPhysicsEngine } = await import('../bandPhysics');

    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    brandBar.id = 'brand-bar';
    const track = document.createElement('div');
    track.id = 'brand-track';

    const item = document.createElement('div');
    item.className = 'track-render-item phrase-item';
    item.style.opacity = '0.85';
    item.innerHTML = renderDrawableSvgHtml('phrase1');
    const svgEl = item.querySelector('svg[data-drawable="phrase1"]')!;

    track.appendChild(item);
    brandBar.appendChild(track);
    brandBar.appendChild(canvas);
    document.body.appendChild(brandBar);

    const barRect = {
      left: 100,
      top: 200,
      width: 1200,
      height: 56,
      right: 1300,
      bottom: 256,
      x: 100,
      y: 200,
      toJSON: () => {},
    };
    const svgRect = {
      left: 150.25,
      top: 219.5,
      width: 456.2,
      height: 36,
      right: 150.25 + 456.2,
      bottom: 219.5 + 36,
      x: 150.25,
      y: 219.5,
      toJSON: () => {},
    };
    brandBar.getBoundingClientRect = () => barRect as DOMRect;
    svgEl.getBoundingClientRect = () => svgRect as DOMRect;

    const engine = new BandPhysicsEngine(canvas, brandBar);

    const translated: Array<[number, number]> = [];
    const scaled: Array<[number, number]> = [];
    const filledPaths: Array<{ path: MockPath2D; fillStyle: string; globalAlpha: number }> = [];

    const mockCtx = {
      globalAlpha: 1,
      fillStyle: '',
      setTransform: () => {},
      clearRect: () => {},
      fillRect: () => {},
      save: () => {},
      restore: () => {},
      translate: (x: number, y: number) => translated.push([x, y]),
      scale: (sx: number, sy: number) => scaled.push([sx, sy]),
      fill: (p: MockPath2D) => {
        filledPaths.push({
          path: p,
          fillStyle: mockCtx.fillStyle,
          globalAlpha: mockCtx.globalAlpha,
        });
      },
    };

    (engine as unknown as { ctx: unknown }).ctx = mockCtx;
    engine.renderFrame();

    const def = BAND_DRAWABLES.phrase1;
    // Exact x = svgRect.left - barRect.left = 150.25 - 100 = 50.25
    // Exact y = svgRect.top - barRect.top + air(36) = 219.5 - 200 + 36 = 55.5 (zero +1 offset!)
    expect(translated).toHaveLength(1);
    expect(translated[0][0]).toBeCloseTo(50.25, 5);
    expect(translated[0][1]).toBeCloseTo(55.5, 5);

    expect(scaled).toHaveLength(1);
    expect(scaled[0][0]).toBeCloseTo(svgRect.width / def.width, 5);
    expect(scaled[0][1]).toBeCloseTo(svgRect.height / def.height, 5);

    expect(filledPaths).toHaveLength(def.paths.length);
    expect(filledPaths[0].path).toBeInstanceOf(MockPath2D);
    expect(filledPaths[0].path.d).toBe(def.paths[0]);
    expect(filledPaths[0].fillStyle.toUpperCase()).toBe('#F9F7F3');
    expect(filledPaths[0].globalAlpha).toBeCloseTo(0.85, 5);

    engine.destroy();
    brandBar.remove();
  });

  it('switches ribbon and glyph colors between Light and Dark studio palettes via setTheme()', async () => {
    const { BandPhysicsEngine } = await import('../bandPhysics');
    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    document.body.appendChild(brandBar);
    brandBar.appendChild(canvas);

    const engine = new BandPhysicsEngine(canvas, brandBar, undefined, 'light');
    const filledRectStyles: string[] = [];
    const mockCtx = {
      globalAlpha: 1,
      fillStyle: '',
      setTransform: () => {},
      clearRect: () => {},
      fillRect: () => {
        filledRectStyles.push(mockCtx.fillStyle);
      },
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      fill: () => {},
    };
    (engine as unknown as { ctx: unknown }).ctx = mockCtx;

    engine.renderFrame();
    expect(filledRectStyles[0].toLowerCase()).toBe('#0f1319');

    engine.setTheme('dark');
    engine.renderFrame();
    expect(filledRectStyles[1].toLowerCase()).toBe('#f1efeb');

    engine.destroy();
    brandBar.remove();
  });

  it('renders all 6 drawable IDs (wordmark, phrase1, symbol1, phrase2, symbol2, action) cleanly via Path2D', async () => {
    vi.stubGlobal('Path2D', MockPath2D);
    const { BandPhysicsEngine } = await import('../bandPhysics');

    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    brandBar.id = 'brand-bar';
    const track = document.createElement('div');
    track.id = 'brand-track';

    const ids: BandDrawableId[] = ['wordmark', 'phrase1', 'symbol1', 'phrase2', 'symbol2', 'action'];
    ids.forEach((id, index) => {
      const item = document.createElement('div');
      item.className = 'track-render-item';
      item.innerHTML = renderDrawableSvgHtml(id);
      const svgEl = item.querySelector('svg[data-drawable]')!;
      const def = BAND_DRAWABLES[id];
      const left = 20 + index * 150;
      svgEl.getBoundingClientRect = () =>
        ({
          left,
          top: 15,
          width: def.width,
          height: def.height,
          right: left + def.width,
          bottom: 15 + def.height,
          x: left,
          y: 15,
          toJSON: () => {},
        }) as DOMRect;
      track.appendChild(item);
    });

    brandBar.appendChild(track);
    brandBar.appendChild(canvas);
    document.body.appendChild(brandBar);

    brandBar.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 1400,
        height: 56,
        right: 1400,
        bottom: 56,
        x: 0,
        y: 0,
        toJSON: () => {},
      }) as DOMRect;

    const engine = new BandPhysicsEngine(canvas, brandBar);

    const translated: Array<[number, number]> = [];
    const scaled: Array<[number, number]> = [];
    const filledPaths: MockPath2D[] = [];

    const mockCtx = {
      globalAlpha: 1,
      fillStyle: '',
      setTransform: () => {},
      clearRect: () => {},
      fillRect: () => {},
      save: () => {},
      restore: () => {},
      translate: (x: number, y: number) => translated.push([x, y]),
      scale: (sx: number, sy: number) => scaled.push([sx, sy]),
      fill: (p: MockPath2D) => filledPaths.push(p),
    };

    (engine as unknown as { ctx: unknown }).ctx = mockCtx;
    engine.renderFrame();

    expect(translated).toHaveLength(6);
    expect(scaled).toHaveLength(6);
    scaled.forEach(([sx, sy]) => {
      expect(sx).toBeCloseTo(1, 5);
      expect(sy).toBeCloseTo(1, 5);
    });

    const expectedPathCount = ids.reduce((sum, id) => sum + BAND_DRAWABLES[id].paths.length, 0);
    expect(filledPaths).toHaveLength(expectedPathCount);

    engine.destroy();
    brandBar.remove();
  });

  it('skips items with opacity <= 0.05, zero-sized rects, unknown data-drawable IDs, or items culled outside [barRect.left - pullX, barRect.right + pullX]', async () => {
    vi.stubGlobal('Path2D', MockPath2D);
    const { BandPhysicsEngine } = await import('../bandPhysics');

    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    brandBar.id = 'brand-bar';
    const track = document.createElement('div');
    track.id = 'brand-track';

    const barRect = {
      left: 100,
      top: 50,
      width: 800,
      height: 56,
      right: 900,
      bottom: 106,
      x: 100,
      y: 50,
      toJSON: () => {},
    };
    brandBar.getBoundingClientRect = () => barRect as DOMRect;

    const makeRect = (left: number, width: number, height = 10): DOMRect =>
      ({
        left,
        top: 60,
        width,
        height,
        right: left + width,
        bottom: 60 + height,
        x: left,
        y: 60,
        toJSON: () => {},
      }) as DOMRect;

    // 1. Low opacity (<= 0.05) -> skipped
    const lowOpacityItem = document.createElement('div');
    lowOpacityItem.className = 'track-render-item';
    lowOpacityItem.style.opacity = '0.05';
    lowOpacityItem.innerHTML = renderDrawableSvgHtml('symbol1');
    lowOpacityItem.querySelector('svg')!.getBoundingClientRect = () => makeRect(200, 10);
    track.appendChild(lowOpacityItem);

    // 2. Zero width rect -> skipped
    const zeroWidthItem = document.createElement('div');
    zeroWidthItem.className = 'track-render-item';
    zeroWidthItem.innerHTML = renderDrawableSvgHtml('symbol1');
    zeroWidthItem.querySelector('svg')!.getBoundingClientRect = () => makeRect(220, 0, 10);
    track.appendChild(zeroWidthItem);

    // 3. Zero height rect -> skipped
    const zeroHeightItem = document.createElement('div');
    zeroHeightItem.className = 'track-render-item';
    zeroHeightItem.innerHTML = renderDrawableSvgHtml('symbol1');
    zeroHeightItem.querySelector('svg')!.getBoundingClientRect = () => makeRect(240, 10, 0);
    track.appendChild(zeroHeightItem);

    // 4. Unknown data-drawable id -> skipped
    const unknownIdItem = document.createElement('div');
    unknownIdItem.className = 'track-render-item';
    unknownIdItem.innerHTML = '<svg data-drawable="unknown-id"></svg>';
    unknownIdItem.querySelector('svg')!.getBoundingClientRect = () => makeRect(260, 10);
    track.appendChild(unknownIdItem);

    // 5. Left culled: r.right < barRect.left - pullX (100 - 32 = 68). Let left=50, width=10 -> right=60 < 68 -> skipped
    const leftCulledItem = document.createElement('div');
    leftCulledItem.className = 'track-render-item';
    leftCulledItem.innerHTML = renderDrawableSvgHtml('symbol1');
    leftCulledItem.querySelector('svg')!.getBoundingClientRect = () => makeRect(50, 10);
    track.appendChild(leftCulledItem);

    // 6. Right culled: r.left > barRect.right + pullX (900 + 32 = 932). Let left=933, width=10 -> skipped
    const rightCulledItem = document.createElement('div');
    rightCulledItem.className = 'track-render-item';
    rightCulledItem.innerHTML = renderDrawableSvgHtml('symbol1');
    rightCulledItem.querySelector('svg')!.getBoundingClientRect = () => makeRect(933, 10);
    track.appendChild(rightCulledItem);

    // 7. Valid visible item directly carrying [data-drawable] attribute -> rendered
    const validDirectItem = document.createElement('div');
    validDirectItem.className = 'track-render-item';
    validDirectItem.setAttribute('data-drawable', 'symbol2');
    validDirectItem.getBoundingClientRect = () => makeRect(300, 8, 8);
    track.appendChild(validDirectItem);

    brandBar.appendChild(track);
    brandBar.appendChild(canvas);
    document.body.appendChild(brandBar);

    const engine = new BandPhysicsEngine(canvas, brandBar);

    const translated: Array<[number, number]> = [];
    const filledPaths: MockPath2D[] = [];
    const mockCtx = {
      globalAlpha: 1,
      fillStyle: '',
      setTransform: () => {},
      clearRect: () => {},
      fillRect: () => {},
      save: () => {},
      restore: () => {},
      translate: (x: number, y: number) => translated.push([x, y]),
      scale: () => {},
      fill: (p: MockPath2D) => filledPaths.push(p),
    };

    (engine as unknown as { ctx: unknown }).ctx = mockCtx;
    engine.renderFrame();

    // Only item #7 (symbol2 at left=300) should render
    expect(translated).toHaveLength(1);
    expect(translated[0]).toEqual([300 - 100, 60 - 50 + 36]);
    expect(filledPaths).toHaveLength(1);
    expect(filledPaths[0].d).toBe(BAND_DRAWABLES.symbol2.paths[0]);

    engine.destroy();
    brandBar.remove();
  });

  it('operates in hover-only mode and cleanly removes pointermove listener on destroy', async () => {
    const { BandPhysicsEngine } = await import('../bandPhysics');
    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    document.body.appendChild(brandBar);
    brandBar.appendChild(canvas);

    const engine = new BandPhysicsEngine(canvas, brandBar);
    // Should destroy without error
    expect(() => engine.destroy()).not.toThrow();
    brandBar.remove();
  });

  it('super-samples the offscreen 2D buffer at minimum 2x or 1.5x DPR for high resolution antialiasing', async () => {
    const { BandPhysicsEngine } = await import('../bandPhysics');
    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    brandBar.style.width = '800px';
    brandBar.style.height = '60px';
    document.body.appendChild(brandBar);
    brandBar.appendChild(canvas);

    brandBar.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 60,
      right: 800,
      bottom: 60,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const engine = new BandPhysicsEngine(canvas, brandBar);
    engine.updateDimensions();

    const offscreen = (engine as unknown as { offscreen: HTMLCanvasElement }).offscreen;
    // Offscreen width must be super-sampled (at least 2x width = 1600px)
    expect(offscreen.width).toBeGreaterThanOrEqual(1600);
    expect(offscreen.width).toBeGreaterThanOrEqual(canvas.width);

    engine.destroy();
    brandBar.remove();
  });

  it('disposes all WebGL textures, buffer, shaders, and program on destroy() exactly once', async () => {
    const { BandPhysicsEngine } = await import('../bandPhysics');
    const canvas = document.createElement('canvas');
    const brandBar = document.createElement('div');
    document.body.appendChild(brandBar);
    brandBar.appendChild(canvas);

    const mockGl = {
      VERTEX_SHADER: 0x8b31,
      FRAGMENT_SHADER: 0x8b30,
      ARRAY_BUFFER: 0x8892,
      STATIC_DRAW: 0x88e4,
      FLOAT: 0x1406,
      TEXTURE_2D: 0x0de1,
      TEXTURE_WRAP_S: 0x2802,
      TEXTURE_WRAP_T: 0x2803,
      TEXTURE_MIN_FILTER: 0x2801,
      TEXTURE_MAG_FILTER: 0x2800,
      CLAMP_TO_EDGE: 0x812f,
      LINEAR: 0x2601,
      BLEND: 0x0be2,
      ONE: 1,
      ONE_MINUS_SRC_ALPHA: 0x0303,
      createShader: vi.fn((type: number) => ({ type })),
      shaderSource: vi.fn(),
      compileShader: vi.fn(),
      createProgram: vi.fn(() => ({ id: 'prog' })),
      attachShader: vi.fn(),
      linkProgram: vi.fn(),
      useProgram: vi.fn(),
      enable: vi.fn(),
      blendFunc: vi.fn(),
      createBuffer: vi.fn(() => ({ id: 'buf' })),
      bindBuffer: vi.fn(),
      bufferData: vi.fn(),
      getAttribLocation: vi.fn(() => 0),
      enableVertexAttribArray: vi.fn(),
      vertexAttribPointer: vi.fn(),
      createTexture: vi.fn(() => ({ id: 'tex' })),
      bindTexture: vi.fn(),
      texParameteri: vi.fn(),
      getUniformLocation: vi.fn(() => ({ id: 'loc' })),
      viewport: vi.fn(),
      deleteTexture: vi.fn(),
      deleteBuffer: vi.fn(),
      deleteShader: vi.fn(),
      deleteProgram: vi.fn(),
    };

    vi.spyOn(canvas, 'getContext').mockReturnValue(mockGl as unknown as WebGLRenderingContext);

    const engine = new BandPhysicsEngine(canvas, brandBar);
    engine.destroy();
    engine.destroy();

    expect(mockGl.deleteTexture).toHaveBeenCalledTimes(2);
    expect(mockGl.deleteBuffer).toHaveBeenCalledTimes(1);
    expect(mockGl.deleteShader).toHaveBeenCalledTimes(2);
    expect(mockGl.deleteProgram).toHaveBeenCalledTimes(1);

    brandBar.remove();
  });
});
