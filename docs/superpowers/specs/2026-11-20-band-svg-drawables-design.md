# Band, Splash Wordmark & Nav Anchor Pure-Vector SVG Drawables Design

- **Date:** 2026-11-20
- **Branch:** `feat/band-svg-drawables`
- **Status:** Approved Design Spec
- **Supersedes:** `docs/plans/012-canvas-text-resolution-and-font-sync.md` (Canvas 2D `fillText` optical baseline / font-weight normalization)

---

## 1. Problem Statement & Root Cause

During the portfolio opening sequence and band interactions, the splash wordmark (`ZEIAD MOHAMMED ®`) and marquee items (`MOBILE ARCHITECTURE & MOTION`, `✦`, `HIGH-PERFORMANCE SYSTEMS`, `●`, `VIEW ENGINEERING WORK`) are rendered in two different pipelines:

1. **DOM Mode** (intro reveal, elastic curtain collapse, satellite reveal, and band-to-nav glide): HTML text spans styled with Tailwind CSS (`--brand-font`, `tracking-[0.05em]`, `underline-offset-4`, `.trademark-wrapper`).
2. **Canvas/WebGL Mode** (while `data-mirrored="true"` is active during continuous marquee scrolling & hover deformation): `BandPhysicsEngine.drawBandSnapshot()` (`portfolio/src/engines/band/bandPhysics.ts`) snapshots DOM bounds and redraws text using Canvas 2D `ctx.fillText(...)` with `textBaseline = 'middle'`, a `+1` optical baseline offset (`air + 1`), `normalizeFontWeight()`, `ctx.letterSpacing`, and `ctx.measureText()` underline rectangles.

Because OS/browser HTML subpixel layout (DirectWrite / CoreText + flexbox glyph centering + symbol fallback fonts for `✦` / `●`) and Canvas 2D `ctx.fillText()` em-box rasterization follow fundamentally different metric models, switching between DOM and WebGL Canvas produces visible fractional shifts, vertical jumps, underline drift, and character-spacing divergence.

Additionally:
- `BandPhysicsEngine.updateDimensions()` rounds `barWidth` and `barHeight` (`Math.round(rect.height)`) and uses `ctx.scale(ssaaScale, ssaaScale)` against rounded `offscreen` pixel dimensions, creating minor stretch/edge mismatches against `#brand-bar`'s fluid `clamp(...)` height.
- `NavBarController` (`navBar.ts`) renders `[data-nav-anchor]` as HTML text with `tracking-wider text-xs sm:text-sm` and `align-super`, giving a different aspect ratio and `®` position than `wordmark.ts`. When `transitionTimeline.ts` scales `.flying-wordmark-clone` by `g.width / lockupRect.width` and swaps to `[data-nav-anchor]`, the wordmark snaps on landing.

---

## 2. Solution Architecture

Replace all text/glyph rendering in the splash wordmark, marquee track, WebGL band snapshot, and docked nav anchor with **shared, deterministic pure-vector `<path>` SVG drawables** paired with **synchronous Canvas 2D `Path2D` rendering**.

### 2.1 Shared Pure-Vector Drawables (`portfolio/src/engines/band/bandDrawables.ts`)
- Define 6 vector drawables (`BandDrawableId`):
  - `'wordmark'` (`ZEIAD MOHAMMED ®`, `viewBox="0 0 264.72 26"`): 14 individual glyph `<g>` groups (13 letters from `Segoe UI Bold 700` at 26px scale with `0.35em` space gap + superscript `®` at 14px scale).
  - `'phrase1'` (`MOBILE ARCHITECTURE & MOTION`, `viewBox="0 0 228.1 18"`): `Segoe UI Semibold 600` at 13px scale with `0.05em` letter-spacing, baseline `y = 13.55` (cap midpoint aligned at `9.0 = H / 2`).
  - `'symbol1'` (`✦`, `viewBox="0 0 10 10"`): Symmetric 4-point concave star `<path>` centered at `(5, 5)`.
  - `'phrase2'` (`HIGH-PERFORMANCE SYSTEMS`, `viewBox="0 0 202.76 18"`): `Segoe UI Semibold 600` at 13px scale with `0.05em` letter-spacing, baseline `y = 13.55` (cap midpoint aligned at `9.0 = H / 2`).
  - `'symbol2'` (`●`, `viewBox="0 0 8 8"`): Geometric circle Bezier `<path>` centered at `(4, 4)` with radius `3`.
  - `'action'` (`VIEW ENGINEERING WORK`, `viewBox="0 0 179.74 18"`): `Segoe UI Bold 700` at 13px scale with `0.05em` letter-spacing, baseline `y = 13.55` (identical cap midpoint `9.0 = H / 2`), plus an integrated underline `<path>` bar (`y = 16.5..17.65`) spanning the full text width.
- Every `<svg>` carries `data-drawable="<id>"`, `fill="currentColor"`, `viewBox="0 0 W H"`, and an accessible `<title>` + `aria-label` (or `aria-hidden="true"` when explicitly marked decorative).
- `getDrawablePath2D(id)` lazily constructs and caches `Path2D[]` objects per `BandDrawableId` (returning `[]` safely when `Path2D` is unavailable in headless environments).

### 2.2 DOM Rendering & Preserved Kinetic Choreography
- **`wordmark.ts`**:
  - `createWordmarkHtml(isHero = false, variant: 'band' | 'nav' = 'band')`:
    - `'band'` variant wraps the `wordmark` `<svg>` (`h-[22px] md:h-[26px] w-auto overflow-visible`) inside `<span class="track-render-item wordmark-label inline-flex items-center text-[#0d0d0d] select-none">`.
    - `'nav'` variant renders the bare `wordmark` `<svg>` (`h-[12px] sm:h-[14px] w-auto overflow-visible`) with `fill="currentColor"` and no `track-render-item` / `hero-char` / `text-[#0d0d0d]` classes.
  - Inside `'band'` SVG, each of the 13 letters + `®` is wrapped in `<g class="hero-char">` (or `static-char`), with `trademark-char` on `®`. Because `viewBox` height `26` matches `26px` desktop CSS height (`1 SVG unit = 1 CSS px`) and `<svg>` has `overflow-visible`, GSAP's `bocLetters` stagger (`opacity: 0 -> 1, y: 16 -> 0`) animates identically without clipping.
  - `calculateHeroScale()` remains unchanged.
- **`marqueeTrack.ts`**:
  - Preserves 6 non-nested `.track-render-item` containers per `.marquee-unit`, `data-marquee-lockup="true"`, `#hero-wordmark-wrapper` / `#hero-wordmark`, `.satellite-item` initial `opacity-0`, and `calculateTrackCenterOffset()`.
  - Replaces inline text in `phrase1`, `symbol1`, `phrase2`, `symbol2`, and `action` with `renderDrawableSvgHtml(...)` (`h-[17px] md:h-[18px] w-auto block` for the three phrases so their baselines and cap midpoints lock together; `h-[10px] w-[10px]` for `symbol1`; `h-[8px] w-[8px]` for `symbol2`).
- **`introTimeline.ts` & `index.ts`**:
  - Widen `.hero-char` selector and `chars` parameter types to accept `HTMLElement | SVGElement` (covering `<g class="hero-char">`).
  - Keep `bocLetters`, `bocOvershoot`, `elasticCollapse`, `.satellite-item` reveal, `MarqueeMotionController`, `EnterPillController`, and `data-mirrored="true"` sequencing intact.

### 2.3 Synchronous Vector Canvas Snapshot (`bandPhysics.ts`)
- Remove `normalizeFontWeight()`, `ctx.fillText()`, `ctx.letterSpacing`, `ctx.measureText()`, and `+ 1` baseline offsets.
- In `updateDimensions()`:
  - Keep unrounded floating-point `this.barWidth = Math.max(1, rect.width)` and `this.barHeight = Math.max(1, rect.height)` for CSS style dimensions and drawing math; round only backing pixel buffers (`canvas.width`, `canvas.height`, `offscreen.width`, `offscreen.height`).
- In `drawBandSnapshot()`:
  - Map logical band coordinates `(0..barWidth, 0..totalHeight)` cleanly to the SSAA buffer via `ctx.setTransform(this.offscreen.width / this.barWidth, 0, 0, this.offscreen.height / this.totalHeight, 0, 0)`.
  - Draw solid `#ff4421` rect at `(0, air, this.barWidth, this.barHeight)`.
  - Iterate `#brand-track .track-render-item`:
    - Skip items with `opacity <= 0.05`.
    - Resolve `[data-drawable]` SVG element and its `BAND_DRAWABLES[id]`.
    - Measure `r = drawableEl.getBoundingClientRect()`. Skip zero-sized rects or horizontally offscreen rects (outside `[barRect.left - cfg.pullX, barRect.right + cfg.pullX]` when `barRect.width > 0`).
    - Translate to `(r.left - barRect.left, r.top - barRect.top + air)`, scale by `(r.width / def.width, r.height / def.height)`, and `ctx.fill(path2d)` for every cached `Path2D` with `#0d0d0d` and `ctx.globalAlpha = opacity`.

### 2.4 Shared Nav Anchor & Zero-Jump Landing (`navBar.ts` & `transitionTimeline.ts`)
- **`navBar.ts`** uses `createWordmarkHtml(false, 'nav')` inside `<a href="/" data-nav-home="true" ...>`, inheriting `text-white` via `fill="currentColor"`.
- Because `activeLockup` and `navLink` render the identical `264.72 x 26` vector geometry, `transitionTimeline.ts` scaling `.flying-wordmark-clone` by `g.width / lockupRect.width` matches both width and height uniformly while tweening CSS `color` from `#0d0d0d` to `#ffffff` through `currentColor`, landing onto `[data-nav-anchor]` with zero jump.

---

## 3. Scope Boundaries & Verification
- **Owned Files:** `portfolio/src/engines/band/**`, `docs/superpowers/specs/2026-11-20-band-svg-drawables-design.md`, `docs/plans/048-band-svg-drawables.md`, `docs/plans/012-canvas-text-resolution-and-font-sync.md`.
- **Unmodified:** `portfolio/index.html`, `portfolio/src/main.ts`, `portfolio/src/style.css`, `portfolio/package.json`, `portfolio/package-lock.json`, and all non-band engines/components.
- **Verification Gate:** Full TDD across all `band/` unit tests (`bandDrawables`, `wordmark`, `marqueeTrack`, `bandPhysics`, `navBar`, `introTimeline`, `transitionTimeline`, `engine`), full `npm test`, and strict `npm run build` (`tsc && vite build`).
