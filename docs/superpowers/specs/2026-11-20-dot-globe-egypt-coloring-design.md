# Dot Globe Engine & Egypt Land Coloring Design Specification

- **Date**: 2026-11-20
- **Branch**: `feat/dot-globe-egypt`
- **Status**: Approved Design (Phase 1 Proposal #6 approved via `#12`)
- **Author**: `globe-egypt`

---

## 1. Problem & Goal

The portfolio Bento Grid (`ProfileBio.ts` → `ProfileGlobe.ts`) previously used `cobe` to render the interactive 3D dotted globe card ("Based in **Egypt**, available globally"). `cobe`'s single fullscreen fragment shader only supports a single uniform `vec3 baseColor` for all land dots, making it impossible to tint a specific country or region of land dots without rebuilding the renderer.

**Goal**:
1. Build a self-contained, drop-in reusable `DotGlobeEngine` under `portfolio/src/engines/globe/` implementing the portfolio `Engine` contract (`id`, `mount`, `destroy`, `resize?`), written from scratch in TypeScript + Three.js (`0.160.0` already installed) with zero copied files from `cobe` or demos.
2. Provide a clean, ordered dot-coloring API (`GlobeColorRule`) supporting:
   - **`polygon`**: GeoJSON-style `[lon, lat]` rings
   - **`indices`**: explicit dot index lists / sets
   - **`predicate`**: custom `(dot: GlobeDot) => boolean` matchers
3. Export an accurate `EGYPT_LAND_POLYGON` and `createEgyptColorRule(color = '#ff4421')` helper, and update `ProfileGlobeComponent` (`ProfileGlobe`) to replace `cobe` with `DotGlobeEngine`, coloring Egypt's land dots `#ff4421` by default and orienting `initialPhi` toward Egypt/EMEA on mount so the highlighted region is immediately visible before slowly rotating.

---

## 2. Architecture & Isolation

### 2.1 Layering & File Ownership

| File | Responsibility |
| :--- | :--- |
| `portfolio/src/engines/globe/types.ts` | Pure contracts: `GlobeColorInput`, `GlobeDot`, `GeoRing`, `GlobeColorRule`, `DotGlobeEngineOptions` |
| `portfolio/src/engines/globe/geoMath.ts` | Fibonacci sphere generator, spherical `(lat, lon) ↔ [x, y, z]` conversions, AABB-accelerated point-in-polygon (`isPointInPolygon`), color parsing (`parseGlobeColor`), ordered rule resolution (`resolveDotColors`) |
| `portfolio/src/engines/globe/worldLandData.ts` | Clean from-scratch `[lon, lat]` polygons for Earth's continents and major islands (`WORLD_LAND_POLYGONS`), `EGYPT_LAND_POLYGON` (mainland + Sinai), `EGYPT_CENTER_LON`, `EGYPT_FOCUS_PHI`, and `createEgyptColorRule` |
| `portfolio/src/engines/globe/globeShaders.ts` | Three.js `ShaderMaterial` factories for (1) dark Fresnel sphere + outer atmospheric halo backdrop, and (2) SDF anti-aliased `THREE.Points` land dots with limb shading |
| `portfolio/src/engines/globe/DotGlobeEngine.ts` | Self-contained `Engine` class managing canvas resolution/creation, Fibonacci land sampling, GPU buffers, `rAF` rotation loop, horizontal pointer drag physics, `ResizeObserver`/resize, dynamic `setColorRules()`, and full GPU/DOM disposal |
| `portfolio/src/engines/globe/index.ts` | Public barrel export for the globe engine module |
| `portfolio/src/components/home/ProfileGlobe.ts` | Bento card UI component preserving all `data-*` markers, classes, XSS sanitization, `ProfileGlobeComponent` / `ProfileGlobe` exports, `(location?, options?)` constructor, and delegating rendering/drag/resize/destroy to `DotGlobeEngine` |

### 2.2 Global Constraints (Binding Requirements)
- **Zero New Dependencies**: Use installed `three` (`^0.160.0`) and standard browser APIs only; do not modify `package.json` or `package-lock.json`.
- **Zero Copy**: No binary PNG blobs, shaders, or source code copied from `cobe` or demo directories; all code authored cleanly from scratch.
- **Engine Contract**: `DotGlobeEngine` implements `Engine` from `@/domain/types` (`readonly id = 'dot-globe'`, `mount(container: HTMLElement)`, `destroy()`, `resize()`).
- **Caller Compatibility**:
  - `ProfileGlobe.ts` keeps named exports `ProfileGlobeComponent` and `ProfileGlobe`.
  - Constructor: `new ProfileGlobeComponent(location: string = 'Egypt', options?: ProfileGlobeOptions)`.
  - Preserves DOM markers: `[data-bento-globe="true"]`, `[data-globe-subtitle]`, `[data-globe-title]`, `[data-globe-glow]`, `canvas[data-globe-canvas]`.
  - Preserves visual behavior: slow auto-rotation (`0.001` rad/frame default), `theta = 0.3`, `scale = 1.2`, horizontal pointer drag (`grab`/`grabbing`), ambient `#ff4421/15` glow wrapper.
  - Default `initialPhi` orients toward Egypt (`EGYPT_FOCUS_PHI = -0.55` rad ≈ `-31.5°`, placing Egypt/Cairo near the front-center of the sphere on mount).
  - Graceful fallback when WebGL is unavailable (e.g. `happy-dom` tests): `mount()` must never throw and DOM card renders completely.
  - Zero-leak `destroy()`: cancels `rAF`, removes canvas pointer listeners and `window` `resize` listener, disconnects `ResizeObserver`, disposes Three.js geometries, materials, and renderer, removes owned DOM elements, and is idempotent across repeated `destroy()` or `mount()` calls.

---

## 3. Dot Coloring API & Math Details

### 3.1 Spherical Coordinate Convention
- Right-handed unit sphere (`+X` east at 90°E, `+Y` North Pole, `+Z` front at `lon + phi = 0°`):
  - `x = cos(latRad) * sin(lonRad)`
  - `y = sin(latRad)`
  - `z = cos(latRad) * cos(lonRad)`
- Rotation by `(phi, theta)`:
  - Yaw around Y by `phi`: `x1 = x * cos(phi) + z * sin(phi)`, `z1 = -x * sin(phi) + z * cos(phi)`.
  - Tilt around X by `theta` (positive `theta` tilts North Pole toward viewer `+Z`): `y2 = y * cos(theta) - z1 * sin(theta)`, `z2 = y * sin(theta) + z1 * cos(theta)`.
- With `EGYPT_FOCUS_PHI = -0.55` (~`-31.5°`) and `theta = 0.3`, Egypt (`~22°N–31.6°N`, `~25°E–36.9°E`) starts squarely in the upper-front center of the globe and slowly rotates eastward as `phi` increments (`+0.001`/frame).

### 3.2 Coloring Rules & Precedence
- Each `GlobeColorInput` accepts either a 6-digit hex string (`'#ff4421'`, `'ff4421'`, or 3-digit `'#f42'`, with invalid input safely falling back to `fallbackColor`) or normalized `[r, g, b]` tuple clamped to `[0, 1]`.
- `resolveDotColors(dots, rules, baseColor)`:
  - Evaluates rules in array order over each land dot.
  - **Last matching rule wins**, allowing layered region highlights and specific index/predicate overrides.
  - Returns a packed `Float32Array(dots.length * 3)` RGB buffer and an `accentFlags` `Float32Array(dots.length)` (`1.0` if matched by any rule, `0.0` if base color) so highlighted regions retain vivid contrast near the sphere limb.

### 3.3 Dynamic Updates
- `DotGlobeEngine.setColorRules(rules)` updates `aColor` and `aAccent` GPU attributes in-place (`needsUpdate = true`) without regenerating the Fibonacci lattice or reallocating geometry.

---

## 4. Testing Strategy (Strict TDD)

1. **`portfolio/src/engines/globe/__tests__/geoMath.test.ts`**:
   - Fibonacci lattice count, unit-length normalization, and lat/lon round-trip bounds.
   - `parseGlobeColor` for 6-digit hex, 3-digit hex, uppercase/no-hash, RGB tuples with clamping, and malformed input fallback.
   - `isPointInPolygon` with concave polygons, edges/empty rings, and `EGYPT_LAND_POLYGON` hits (Cairo, Alexandria, Aswan, Sharm El-Sheikh/Sinai) vs rejects (Tripoli/Libya, Khartoum/Sudan, Riyadh/Saudi Arabia, Mediterranean Sea, Red Sea).
   - `resolveDotColors` ordering ("last matching rule wins") across `polygon`, `indices`, and `predicate` rules.
2. **`portfolio/src/engines/globe/__tests__/DotGlobeEngine.test.ts`**:
   - `Engine` contract (`id === 'dot-globe'`, `mount`, `resize`, `destroy`).
   - Mounting into an empty container creates and later removes `<canvas>`; mounting into a container holding an existing `<canvas>` reuses it without removing the external element.
   - Exposes `getDots()` with land points including dots matching `EGYPT_LAND_POLYGON`, and supports `setColorRules()` at runtime.
   - Auto-rotation increments `phi` slowly (`> 0` and `<= 0.002` per frame by default) starting from `EGYPT_FOCUS_PHI`.
   - Pointer drag (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerleave`) updates cursor (`grab`/`grabbing`) and rotation delta cleanly.
   - Full `destroy()` cleanup (cancels `rAF`, removes listeners, disconnects `ResizeObserver`, disposes renderer/geometries/materials, idempotent).
   - Graceful WebGL failure handling without throwing.
3. **`portfolio/src/components/home/__tests__/ProfileGlobe.test.ts`**:
   - Preserve all Bento card DOM, class, XSS escaping, glow, subtitle/title, and alias (`ProfileGlobe`) assertions.
   - Verify `DotGlobeEngine` instantiation defaults to `accentColor: '#ff4421'` with Egypt coloring rule and `initialPhi: EGYPT_FOCUS_PHI`.
   - Verify custom `options.accentColor` and `options.colorRules` forwarding.
   - Verify `resize()`, pointer interactions, WebGL fallback, repeated `mount()`, and zero-leak `destroy()`.
