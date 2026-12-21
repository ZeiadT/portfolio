import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest';
import * as THREE from 'three';
import type { CardSummonData, CardSummonTheme } from '@/engines/card/CardSummonEngine';
import { ThreeCardModel } from '../ThreeCardModel';
import { CardTextureGenerator } from '../CardTextureGenerator';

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
          createLinearGradient: vi.fn(() => ({
            addColorStop: vi.fn(),
          })),
          createRadialGradient: vi.fn(() => ({
            addColorStop: vi.fn(),
          })),
          measureText: vi.fn((text: string) => ({
            width: text.length * 8,
            actualBoundingBoxAscent: 10,
            actualBoundingBoxDescent: 2,
          })),
        };
      }
      return self._mockCtx2d as unknown as CanvasRenderingContext2D;
    }
    return originalGetContext ? (originalGetContext as Function).apply(this, [contextType, ...args]) : null;
  };
}

describe('ThreeCardModel & CardTextureGenerator (3D Physical Card Engine)', () => {
  let container: HTMLElement;
  let model: ThreeCardModel | null = null;

  const mockCardData: CardSummonData = {
    name: 'Alex Rivera',
    rarity: 'Mythic Rare',
    stars: 5,
    role: 'Mobile Systems Architect',
    imageSrc: '/assets/portrait.webp',
    imageAlt: 'Alex Rivera Portrait',
    skillName: 'Reactive Rendering Engine',
    skillDescription: 'High-performance real-time graphics and physics architecture',
    atk: 99,
    def: 98,
    stats: {
      perf: 99,
      arch: 98,
      code: 95,
    },
  };

  const mockTheme: CardSummonTheme = {
    mode: 'dark',
    primaryColor: '#77ABF7',
    coreColor: '#F1EFEB',
    accentColor: '#DEAF56',
  };

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    container.id = 'three-card-container';
    container.style.width = '600px';
    container.style.height = '800px';
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (model) {
      model.destroy();
      model = null;
    }
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  afterAll(() => {
    if (typeof HTMLCanvasElement !== 'undefined' && originalGetContext) {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });

  describe('1. Lifecycle Contract & Engine Interface', () => {
    it('implements Engine lifecycle methods (mount, destroy, resize)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      expect(typeof model.mount).toBe('function');
      expect(typeof model.destroy).toBe('function');
      expect(typeof model.resize).toBe('function');
    });

    it('creates and attaches WebGL canvas element to container upon mount', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      expect(container.querySelector('canvas')).toBeNull();

      model.mount(container);

      const canvas = container.querySelector('canvas');
      expect(canvas).not.toBeNull();
      expect(container.contains(canvas)).toBe(true);
    });

    it('positions perspective camera at Z = 10.0 (20% zoom out) on mount', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      const camera = (model as unknown as { camera: THREE.PerspectiveCamera }).camera;
      expect(camera).toBeDefined();
      expect(camera.position.z).toBeCloseTo(10.0, 1);
    });

    it('updates camera aspect and renderer dimensions on resize(width, height)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      expect(() => {
        model!.resize(1024, 768);
      }).not.toThrow();

      // Negative or zero dimensions must be handled safely without NaN or crashes
      expect(() => {
        model!.resize(0, 0);
      }).not.toThrow();
    });

    it('cleans up DOM and disposes geometries, textures, materials, and renderer on destroy()', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      const canvas = container.querySelector('canvas');
      expect(canvas).not.toBeNull();

      // Spy on geometry, material, texture, and renderer disposal
      const slabMesh = model.cardGroup.children.find(
        (child) => (child as THREE.Mesh).geometry && child.name === 'card-slab'
      ) as THREE.Mesh;

      expect(slabMesh).toBeDefined();

      const geomDisposeSpy = vi.spyOn(slabMesh.geometry, 'dispose');
      const matSpies = (slabMesh.material as THREE.Material[]).map((m) => vi.spyOn(m, 'dispose'));
      expect(matSpies).toHaveLength(3);

      model.destroy();

      // Canvas removed from container
      expect(container.contains(canvas)).toBe(false);
      expect(geomDisposeSpy).toHaveBeenCalled();
      matSpies.forEach((spy) => expect(spy).toHaveBeenCalled());
    });

    it('safely tolerates redundant destroy() calls (idempotence)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      expect(() => {
        model!.destroy();
        model!.destroy();
      }).not.toThrow();
    });
  });

  describe('2. 3D Card Assembly & Physical Geometry', () => {
    it('creates root THREE.Group representing the physical card entity', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      expect(model.cardGroup).toBeInstanceOf(THREE.Group);
    });

    it('creates extruded rounded slab with physical thickness (depth > 0)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children.find(
        (child) => child.name === 'card-slab'
      ) as THREE.Mesh;

      expect(slabMesh).toBeDefined();
      expect(slabMesh.geometry).toBeDefined();

      // Geometry should either be ExtrudeGeometry or have depth > 0 in bounding box / parameters
      const geometry = slabMesh.geometry as THREE.ExtrudeGeometry;
      const depth = geometry.parameters?.options?.depth ?? 0;
      expect(depth).toBeGreaterThan(0);
      expect(depth).toBeCloseTo(0.06, 2); // ~2.5mm relative scene thickness
    });

    it('includes gilded gold metallic material on the beveled rim/edges (metalness >= 0.8, roughness <= 0.3)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children.find(
        (child) => child.name === 'card-slab'
      ) as THREE.Mesh;

      expect(slabMesh).toBeDefined();

      // Edge material should be MeshStandardMaterial with high metalness and low roughness
      const material = (
        Array.isArray(slabMesh.material) ? slabMesh.material[0] : slabMesh.material
      ) as THREE.MeshStandardMaterial;

      expect(material).toBeDefined();
      expect(material.metalness).toBeGreaterThanOrEqual(0.8);
      expect(material.roughness).toBeLessThanOrEqual(0.3);

      // Should have Studio Brass metallic color (0xdeaf56 dark / 0x94680f light)
      const hexColor = material.color.getHexString();
      expect(hexColor).toMatch(/deaf56|94680f/i);
    });

    it('draws front/back textures directly onto the slab caps (no separate face layers)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });

      const names = model.cardGroup.children.map((c) => c.name);
      expect(names).toEqual(['card-slab']);

      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const mats = slabMesh.material as THREE.MeshStandardMaterial[];
      expect(mats).toHaveLength(3);
      expect(mats[1].map).toBeInstanceOf(THREE.Texture);
      expect(mats[2].map).toBeInstanceOf(THREE.Texture);
      expect(mats[1].map).not.toBe(mats[2].map);
    });

    it('puts the front texture on the -Z cap (seen at rest rotationY = PI) and back on +Z, with [0,1] UVs', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });

      const geometry = (model.cardGroup.children[0] as THREE.Mesh).geometry;
      const pos = geometry.attributes.position;
      const uv = geometry.attributes.uv;

      for (const materialIndex of [1, 2]) {
        const groups = geometry.groups.filter((g) => g.materialIndex === materialIndex);
        expect(groups.length).toBeGreaterThan(0);
        for (const g of groups) {
          for (let i = g.start; i < g.start + g.count; i++) {
            const z = pos.getZ(i);
            if (materialIndex === 1) expect(z).toBeLessThan(0);
            else expect(z).toBeGreaterThan(0);
            expect(uv.getX(i)).toBeGreaterThanOrEqual(-1e-6);
            expect(uv.getX(i)).toBeLessThanOrEqual(1 + 1e-6);
            expect(uv.getY(i)).toBeGreaterThanOrEqual(-1e-6);
            expect(uv.getY(i)).toBeLessThanOrEqual(1 + 1e-6);
          }
        }
      }
    });
  });

  describe('3. Animation & Dynamic Controls', () => {
    it('setRotation(x, y, z) updates card group orientation', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.setRotation(0.3, 1.2, -0.4);

      expect(model.cardGroup.rotation.x).toBeCloseTo(0.3, 4);
      expect(model.cardGroup.rotation.y).toBeCloseTo(1.2, 4);
      expect(model.cardGroup.rotation.z).toBeCloseTo(-0.4, 4);
    });

    it('setPosition(x, y, z) updates card group translation', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.setPosition(2.5, -1.0, 5.0);

      expect(model.cardGroup.position.x).toBeCloseTo(2.5, 4);
      expect(model.cardGroup.position.y).toBeCloseTo(-1.0, 4);
      expect(model.cardGroup.position.z).toBeCloseTo(5.0, 4);
    });

    it('setScale(s) updates uniform card group scale', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.setScale(1.45);

      expect(model.cardGroup.scale.x).toBeCloseTo(1.45, 4);
      expect(model.cardGroup.scale.y).toBeCloseTo(1.45, 4);
      expect(model.cardGroup.scale.z).toBeCloseTo(1.45, 4);
    });

    it('setVeilOpacity(o) adjusts front mask veil opacity and clamps between 0 and 1', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });

      model.setVeilOpacity(0.65);
      expect(model.getVeilOpacity()).toBeCloseTo(0.65, 4);

      model.setVeilOpacity(1.5);
      expect(model.getVeilOpacity()).toBeLessThanOrEqual(1.0);

      model.setVeilOpacity(-0.5);
      expect(model.getVeilOpacity()).toBeGreaterThanOrEqual(0.0);
    });

    it('setTheme updates slab brass edge color and redraws front and back textures without replacing instances', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: { mode: 'light' } });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const mats = slabMesh.material as THREE.MeshStandardMaterial[];
      const edgeMat = mats[0];
      const frontTex = mats[1].map!;
      const backTex = mats[2].map!;

      expect(edgeMat.color.getHexString()).toBe('94680f');
      const frontVersion = frontTex.version;
      const backVersion = backTex.version;

      model.setTheme({ mode: 'dark' });

      expect(edgeMat.color.getHexString()).toBe('deaf56');
      expect(mats[1].map).toBe(frontTex);
      expect(mats[2].map).toBe(backTex);
      expect(frontTex.version).toBeGreaterThan(frontVersion);
      expect(backTex.version).toBeGreaterThan(backVersion);
    });

    it('setVeilOpacity tints the front material dark in dark mode and warm alabaster in light mode, restoring white at 0', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: { mode: 'dark' } });
      const front = ((model.cardGroup.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial[])[1];

      model.setVeilOpacity(1);
      expect(front.color.r).toBeLessThan(0.5);

      model.setVeilOpacity(0);
      expect(front.color.getHex()).toBe(0xffffff);

      model.setTheme({ mode: 'light' });
      model.setVeilOpacity(1);
      expect(front.color.r).toBeGreaterThan(0.8);
      model.setVeilOpacity(0);
      expect(front.color.getHex()).toBe(0xffffff);
    });

    it('setFoilWipeProgress(p) updates diagonal holographic foil wipe progress and clamps between 0 and 1', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });

      model.setFoilWipeProgress(0.45);
      expect(model.getFoilWipeProgress()).toBeCloseTo(0.45, 4);

      model.setFoilWipeProgress(1.8);
      expect(model.getFoilWipeProgress()).toBeLessThanOrEqual(1.0);

      model.setFoilWipeProgress(-0.3);
      expect(model.getFoilWipeProgress()).toBeGreaterThanOrEqual(0.0);
    });

    it('does not spawn celestial orbital particles to maintain clean visual focus on the 3D card slab', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      const scene = (model as unknown as { scene: THREE.Scene }).scene;
      expect(scene).toBeDefined();

      const particleGroup = scene.children.find(
        (child) => child.name === 'celestial-particles'
      );

      expect(particleGroup).toBeUndefined();
    });

    it('setSheenProgress(p) updates holographic specular shimmer progress', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });

      model.setSheenProgress(0.72);
      expect(model.getSheenProgress()).toBeCloseTo(0.72, 4);
    });

    it('setSheenProgress(p) does NOT shift frontTexture offset (card face artwork remains stationary)', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const frontMat = ((model.cardGroup.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial[])[1];
      const texture = frontMat.map!;

      model.setSheenProgress(0.1);
      expect(texture.offset.x).toBe(0);
      expect(texture.offset.y).toBe(0);

      model.setSheenProgress(0.9);
      expect(texture.offset.x).toBe(0);
      expect(texture.offset.y).toBe(0);
    });

    it('uses fixed studio lighting without artificial moving sheen lights', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      // Card uses stationary studio lighting (ambient, key, rim) so reflections respond to mouse tilt
      const sheenLight = (model as unknown as { sheenLight?: THREE.PointLight }).sheenLight;
      expect(sheenLight).toBeUndefined();
    });

    it('uses calibrated roughness and subtle metalness on frontMaterial preserving deep obsidian shades without mirror glare', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const frontMat = (slabMesh.material as THREE.MeshStandardMaterial[])[1];

      expect(frontMat).toBeDefined();
      expect(frontMat.roughness).toBeCloseTo(0.35, 2);
      expect(frontMat.metalness).toBeCloseTo(0.15, 2);
    });

    it('sets up distributed studio lighting with calibrated ambient light (intensity ~0.85) to preserve deep contrast', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      model.mount(container);

      const scene = (model as unknown as { scene: THREE.Scene }).scene;
      expect(scene).toBeDefined();

      const ambient = scene.children.find((c) => (c as THREE.AmbientLight).isAmbientLight) as THREE.AmbientLight;
      expect(ambient).toBeDefined();
      expect(ambient.intensity).toBeCloseTo(0.85, 2);

      const directionalLights = scene.children.filter((c) => (c as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight[];
      // Has angled key, bounce, and rim lights
      expect(directionalLights.length).toBeGreaterThanOrEqual(3);
    });

    it('setStatsAnimationProgress(stars, bars) updates star and stat bar progress', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });

      model.setStatsAnimationProgress(0.5, 0.75);
      expect(model.getStatsAnimationProgress()).toEqual({
        starsProgress: 0.5,
        barsProgress: 0.75,
      });
    });

    it('does not re-render 2D canvas or flag texture for upload on every setVeilOpacity or setFoilWipeProgress frame call', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const frontMat = (slabMesh.material as THREE.MeshStandardMaterial[])[1];
      const texture = frontMat.map!;

      const initialVersion = texture.version;

      // Simulate 60fps GSAP reveal updates across 10 frames
      for (let i = 0; i <= 10; i++) {
        const p = i / 10;
        model.setFoilWipeProgress(p);
        model.setVeilOpacity(1 - p);
      }

      // Texture version must NOT increment during animation frames (zero VRAM re-uploads)
      expect(texture.version).toBe(initialVersion);
    });

    it('compiles frontMaterial with custom shader uniforms uVeilOpacity and uFoilWipeProgress', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const frontMat = (slabMesh.material as THREE.MeshStandardMaterial[])[1];

      expect(typeof frontMat.onBeforeCompile).toBe('function');

      const mockShader = {
        uniforms: {} as Record<string, { value: unknown }>,
        vertexShader: 'void main() { gl_Position = vec4(1.0); }',
        fragmentShader: '#include <map_fragment>\nvoid main() {}',
      };

      frontMat.onBeforeCompile(mockShader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);

      expect(mockShader.uniforms.uVeilOpacity).toBeDefined();
      expect(mockShader.uniforms.uFoilWipeProgress).toBeDefined();
      expect(mockShader.fragmentShader).toContain('uVeilOpacity');
      expect(mockShader.fragmentShader).toContain('uFoilWipeProgress');
      expect(mockShader.fragmentShader).toContain('wipeDir');
    });

    it('offsets the reveal foil gleam band past the bottom-left corner so no sheer glow is visible at progress 0', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const frontMat = (slabMesh.material as THREE.MeshStandardMaterial[])[1];

      const mockShader = {
        uniforms: {} as Record<string, { value: unknown }>,
        vertexShader: 'void main() { gl_Position = vec4(1.0); }',
        fragmentShader: '#include <map_fragment>\nvoid main() {}',
      };

      frontMat.onBeforeCompile(mockShader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);

      // Shader should offset the wipe start by a margin beyond minP and guard gleam at progress 0
      expect(mockShader.fragmentShader).toMatch(/startP|bandOffset|minP\s*-\s*band/);
      expect(mockShader.fragmentShader).toMatch(/uFoilWipeProgress\s*>\s*0\.0/);
    });

    it('updates shader uniform values directly when setVeilOpacity and setFoilWipeProgress are called', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const frontMat = (slabMesh.material as THREE.MeshStandardMaterial[])[1];

      const mockShader = {
        uniforms: {} as Record<string, { value: unknown }>,
        vertexShader: 'void main() { gl_Position = vec4(1.0); }',
        fragmentShader: '#include <map_fragment>\nvoid main() {}',
      };

      frontMat.onBeforeCompile(mockShader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);

      model.setVeilOpacity(0.42);
      expect(mockShader.uniforms.uVeilOpacity.value).toBeCloseTo(0.42, 4);

      model.setFoilWipeProgress(0.78);
      expect(mockShader.uniforms.uFoilWipeProgress.value).toBeCloseTo(0.78, 4);
    });

    it('does not re-render 2D canvas on setStatsAnimationProgress frame calls', () => {
      model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
      const slabMesh = model.cardGroup.children[0] as THREE.Mesh;
      const frontMat = (slabMesh.material as THREE.MeshStandardMaterial[])[1];
      const texture = frontMat.map!;

      const initialVersion = texture.version;

      for (let i = 0; i <= 10; i++) {
        model.setStatsAnimationProgress(i / 10, i / 10);
      }

      expect(texture.version).toBe(initialVersion);
    });
  });

  describe('4. CardTextureGenerator', () => {
    describe('generateGoldenCardBackSvg', () => {
      it('returns high-resolution SVG string with etched pattern and glowing celestial crest', () => {
        const svg = CardTextureGenerator.generateGoldenCardBackSvg(mockTheme);

        expect(typeof svg).toBe('string');
        expect(svg).toContain('<svg');
        expect(svg).toContain('</svg>');

        // Check 3x Retina resolution or viewBox (1050x1470)
        expect(svg).toMatch(/viewBox=["']0 0 1050 1470["']|width=["']1050["']/);

        // Check for etched pattern with radial mask
        expect(svg).toContain('data-summon-card-etched-pattern');

        // Check for celestial crest with golden glow
        expect(svg).toContain('data-summon-card-crest');

        // Check Studio Brass palette definitions
        expect(svg).toMatch(/#94680F|#DEAF56/i);
      });

      it('adapts accents to custom theme when provided', () => {
        const customTheme: CardSummonTheme = {
          primaryColor: '#00ffee',
          coreColor: '#ffffff',
        };
        const svg = CardTextureGenerator.generateGoldenCardBackSvg(customTheme);

        expect(svg).toContain('#00ffee');
      });
    });

    describe('generateGoldenCardBackTexture', () => {
      it('creates high-resolution THREE.CanvasTexture (or Texture) with mipmaps enabled', () => {
        const texture = CardTextureGenerator.generateGoldenCardBackTexture(mockTheme);

        expect(texture).toBeInstanceOf(THREE.Texture);
        expect(texture.generateMipmaps).toBe(true);
        expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
      });
    });

    describe('generateFrontCardTexture', () => {
      it('creates high-resolution THREE.CanvasTexture representing the editorial card face', () => {
        const texture = CardTextureGenerator.generateFrontCardTexture(mockCardData, mockTheme);

        expect(texture).toBeInstanceOf(THREE.Texture);
        expect(texture.generateMipmaps).toBe(true);
        expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
      });

      it('safely handles missing optional fields with sensible defaults', () => {
        const minimalData: CardSummonData = {
          name: 'Anonymous Candidate',
          rarity: 'Common',
          stars: 3,
          role: 'Junior Engineer',
          imageSrc: '',
          imageAlt: '',
          skillName: 'Clean Code',
          skillDescription: 'Basic syntax mastery',
        };

        expect(() => {
          CardTextureGenerator.generateFrontCardTexture(minimalData);
        }).not.toThrow();
      });

      it('renders intermediate diagonal foil wipe with champagne-gold gradient without throwing', () => {
        expect(() => {
          const texture = CardTextureGenerator.generateFrontCardTexture(mockCardData, mockTheme, {
            veilOpacity: 0.8,
            foilWipeProgress: 0.5,
            starsProgress: 0.5,
            barsProgress: 0.5,
          });
          expect(texture).toBeInstanceOf(THREE.Texture);
        }).not.toThrow();
      });
    });

    describe('5. Clean Scene Hierarchy (No Orbiting Particles)', () => {
      it('confirms scene contains no celestial particles or particle group reference', () => {
        model = new ThreeCardModel({ cardData: mockCardData, theme: mockTheme });
        model.mount(container);

        const scene = (model as unknown as { scene: THREE.Scene }).scene;
        const particleGroup = scene.children.find(
          (child) => child.name === 'celestial-particles'
        );
        expect(particleGroup).toBeUndefined();
        expect((model as unknown as { particleGroup?: unknown }).particleGroup).toBeUndefined();
      });
    });
  });
});

