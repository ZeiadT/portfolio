# Luxury Golden Engraved Profile Card Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Transform the 3D profile card pop-up into an opulent, minimalist, dark & gold engraved digital collectible featuring the personal vector cat mask logo crest, 20% camera zoom out, taller grayscale portrait, enlarged typography, static 3/2/1 star skills, and a blur-fade "Click anywhere to close" dismissal hint.

**Architecture:** Render the vector cat mask logo directly into the high-resolution golden guilloche canvas and SVG back textures with metallic gold foil gradients. Enforce strict concentric optical corner math ($R_{\text{inner}} = R_{\text{outer}} - \text{padding}$) across all front card frames, desaturate portrait pixels in-canvas to fine-art grayscale, scale camera distance to $Z = 10.0$, remove particle clutter, and replace DOM button bars with a serene blur-fade dismissal prompt.

**Tech Stack:** Three.js (^0.160.0), Vanilla TypeScript, HTML5 Canvas 2D, GSAP 3, Tailwind CSS v4, Inline Vector SVGs, Vitest.

---

## Global Constraints
- Strictly follow `docs/rules.md` and `AGENTS.md` (Clean Architecture, zero direct file copying, full lifecycle disposal, strict TDD).
- Enforce concentric corner radius formula: $R_{\text{inner}} = R_{\text{outer}} - \text{padding}$ for all nested rounded rectangles.
- Card color palette is strictly deep matte obsidian cardstock (`#08080c` to `#0d0d12`) with pure metallic champagne and warm gold inks (`#ffd700`, `#e5b85c`, `#d4af37`, `#c59b27`, `#fcd34d`). No external cyan/blue/green colors.
- Maintain 100% green test suite on `npm --prefix portfolio test` and clean production build on `npm --prefix portfolio run build`.

---

## Tasks

### Task 1: Vector Cat Mask Logo Integration in Golden Card Back
**Files:**
- Modify: `portfolio/src/engines/card/three/CardTextureGenerator.ts`
- Test: `portfolio/src/engines/card/three/__tests__/CardTextureGenerator.test.ts`

**Interfaces:**
- Consumes: Vector path from `assets/logo.svg` (`M 74.00 104.38 L 461.36 369.00 ... Z`).
- Produces: `CardTextureGenerator.generateGoldenCardBackSvg` and `drawGoldenCardBackContent` rendering the cat mask path in the central crest.

- [x] **Step 1: Write failing test in `CardTextureGenerator.test.ts`**
  Add unit test verifying `generateGoldenCardBackSvg` contains the cat mask vector path and does not render the old Ace diamond shape.
- [x] **Step 2: Run test to verify it fails**
  `npm --prefix portfolio test -- src/engines/card/three/__tests__/CardTextureGenerator.test.ts`
- [x] **Step 3: Implement cat mask logo crest in `CardTextureGenerator.ts`**
  Incorporate the clean path `M 74.00 104.38 ...` into `generateGoldenCardBackSvg` and `drawGoldenCardBackContent`, scaled and centered with `url(#gold-foil-grad)` fill.
- [x] **Step 4: Run test to verify it passes**
  `npm --prefix portfolio test -- src/engines/card/three/__tests__/CardTextureGenerator.test.ts`
- [x] **Step 5: Commit**
  `git commit -m "feat(card): integrate vector cat mask crest in golden card back"`

---

### Task 2: Front Face Layout Redesign (Concentric Radii, Grayscale Portrait, Enlarged Typography, Skills with 3/2/1 Stars, Monochrome Gold Stats)
**Files:**
- Modify: `portfolio/src/engines/card/three/CardTextureGenerator.ts`
- Test: `portfolio/src/engines/card/three/__tests__/CardTextureGenerator.test.ts`

**Interfaces:**
- Consumes: `FrontCardTextureOptions` (`imageElement`, `starsProgress`, `barsProgress`, `veilOpacity`, `foilWipeProgress`).
- Produces: `CardTextureGenerator.drawFrontCardContent` rendering:
  - Concentric radii ($R_{\text{inner}} = R_{\text{outer}} - \text{padding}$).
  - Taller portrait ($520\text{px}$) with grayscale desaturated photo rendering.
  - Enlarged candidate name ($44\text{px}$) and RARE EDITION badge ($180 \times 44\text{px}$).
  - Skills: "Hard worker" (★★★), "Passionate designer" (★★), "Perfection seeker" (★).
  - Monochrome gold engraved stat counters and progress bars.

- [x] **Step 1: Write failing tests in `CardTextureGenerator.test.ts`**
  Add unit tests for concentric corner radius calculation, grayscale conversion, updated skills text, static stars (3, 2, 1), and monochrome gold palette.
- [x] **Step 2: Run tests to verify failure**
  `npm --prefix portfolio test -- src/engines/card/three/__tests__/CardTextureGenerator.test.ts`
- [x] **Step 3: Implement front face redesign in `CardTextureGenerator.ts`**
  Update `drawFrontCardContent`:
  - Calculate `innerRadius = Math.max(0, outerRadius - padding)`.
  - Draw grayscale portrait via pixel luminance or canvas filter `grayscale(100%)`.
  - Scale up name font to `bold 44px sans-serif`.
  - Render static golden 5-point stars (★★★, ★★, ★) for the 3 skills.
  - Render stat progress bars in warm gold (`#ffd700` and `#ffd70033`).
- [x] **Step 4: Run tests to verify pass**
  `npm --prefix portfolio test -- src/engines/card/three/__tests__/CardTextureGenerator.test.ts`
- [x] **Step 5: Commit**
  `git commit -m "feat(card): front face luxury golden engraving, taller grayscale portrait, and 3/2/1 star skills"`

---

### Task 3: ThreeCardModel 20% Zoom Out & Particle System Removal
**Files:**
- Modify: `portfolio/src/engines/card/three/ThreeCardModel.ts`
- Test: `portfolio/src/engines/card/three/__tests__/ThreeCardModel.test.ts`

**Interfaces:**
- Consumes: `ThreeCardModelOptions`.
- Produces: `ThreeCardModel` with camera positioned at $Z = 10.0$ and clean removal of orbital particle group.

- [x] **Step 1: Write failing tests in `ThreeCardModel.test.ts`**
  Verify camera is mounted at $Z = 10.0$ and `celestial-particles` group is not created in the scene.
- [x] **Step 2: Run tests to verify failure**
  `npm --prefix portfolio test -- src/engines/card/three/__tests__/ThreeCardModel.test.ts`
- [x] **Step 3: Update `ThreeCardModel.ts`**
  - Set `camera.position.set(0, 0, 10.0);` in `mount()`.
  - Remove `initCelestialParticleField()`, `particleGroup`, and `particleData`.
- [x] **Step 4: Run tests to verify pass**
  `npm --prefix portfolio test -- src/engines/card/three/__tests__/ThreeCardModel.test.ts`
- [x] **Step 5: Commit**
  `git commit -m "feat(card): zoom out card by 20% and remove orbital particle system"`

---

### Task 4: Blur-Fade Dismissal Prompt & Click-Anywhere-To-Close
**Files:**
- Modify: `portfolio/src/engines/card/CardSummonEngine.ts`
- Test: `portfolio/src/engines/card/__tests__/CardSummonEngine.test.ts`

**Interfaces:**
- Consumes: Modal DOM elements and GSAP timeline.
- Produces: `data-summon-dismiss-hint` element that blur-fades in after Phase 4, with click-anywhere dismissal.

- [x] **Step 1: Write failing tests in `CardSummonEngine.test.ts`**
  Verify `data-summon-controls` is removed, `data-summon-dismiss-hint` is created with text `"Click anywhere to close"`, blur-fades in after reveal, and clicking on modal or card closes the dialog.
- [x] **Step 2: Run tests to verify failure**
  `npm --prefix portfolio test -- src/engines/card/__tests__/CardSummonEngine.test.ts`
- [x] **Step 3: Implement dismissal prompt & click-anywhere in `CardSummonEngine.ts`**
  - Remove `controlsEl` button bar.
  - Create `dismissHintEl` with classes `text-xs font-mono tracking-widest uppercase text-amber-200/60 backdrop-blur-md px-4 py-2 rounded-full`.
  - Add GSAP tween to `openTimeline` at $t = 2.05\text{s}$: `fromTo(dismissHintEl, { opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power2.out' })`.
  - Wire click on modal container and card directly to `this.close()`.
  - Clean up `dismissHintEl` on `destroy()` and `close()`.
- [x] **Step 4: Run tests to verify pass**
  `npm --prefix portfolio test -- src/engines/card/__tests__/CardSummonEngine.test.ts`
- [x] **Step 5: Commit**
  `git commit -m "feat(card): blur-fade dismissal hint and click-anywhere-to-close UX"`

---

### Task 5: End-to-End Test Suite, Production Build & Visual Verification
**Files:**
- All modified files

- [x] **Step 1: Run full Vitest test suite**
  `npm --prefix portfolio test` (verify all tests pass with 0 failures).
- [x] **Step 2: Run production build**
  `npm --prefix portfolio run build` (verify clean build in under 3s with 0 type errors).
- [x] **Step 3: Visual inspection**
  Inspect `http://localhost:3000/` to verify the card appearance, cat logo crest, grayscale portrait, 20% zoom out, and blur-fade prompt.
- [x] **Step 4: Final commit**
  `git commit -m "chore(card): verify full test suite and clean production build"`

---

## Atelier Mineral v2 Migration Update (2026-12-20)
- Replaced default `primaryColor` `'#ff4421'` with Signal Cobalt `'#1753CB'` and `accentColor` with Studio Brass `'#DEAF56'` across `CardSummonEngine`, `CardTextureGenerator`, `EditorialCardFaceRenderer`, and `MythicCardFaceRenderer`.
- Updated modal backdrop to `bg-[var(--scrim-modal)]` and replaced `transition-all` with property-specific transitions.

## Atelier Mineral Dual-Theme & Z-Crest Redesign Update (2026-12-21)
- **Dual-Theme Porcelain Light + Obsidian Dark Faces**: Added `mode?: ThemeMode` (default `'light'`) to `CardSummonTheme` and `setTheme(mode)` across `CardSummonEngine`, `ThreeCardModel`, and `ProfileHeader`, sourcing colors directly from `getStudioPalette(mode)`.
  - Light (primary): Porcelain `#FFFFFF` → `#F3F4F7` plate, `#F1EFEB` recessed wells, `#0F1319` / `#4A525C` / `#626871` inks, Signal Cobalt `#1753CB`, Studio Brass `#94680F`, neutral `rgba(0,0,0,0.10)` portrait inset outline.
  - Dark (peer): Obsidian `#141820` → `#0E1117` plate, `#1B1F26` recessed wells, `#F1EFEB` / `#ABB2BB` / `#8E949D` inks, Signal Cobalt `#77ABF7`, Studio Brass `#DEAF56`, neutral `rgba(255,255,255,0.10)` portrait inset outline.
- **Disciplined 60/30/10 Engraving**: Surfaces and typography carry full grayscale hierarchy; Signal Cobalt and Studio Brass appear strictly on engraving frames, indicator dot, rarity badge, stars, stat fills, and the central crest.
- **Concentric Corners & Portrait Outline**: Preserved `R_outer = R_inner + padding` across canvas (`72 → 48 → 36 → 30`, `16 → 8`) and DOM (`24px → 18px / 8px → 4px / 6px`), and applied `outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10` on the portrait image.
- **Z-in-a-Box Brand Crest**: Removed legacy `CAT_MASK_PATH` and replaced card-back star crest usage with `portfolio/public/logo.svg` geometry (`<rect x="3" y="3" width="18" height="18" rx="5" />`, `<path d="M8 9h8l-8 6h8" />`, `stroke-width="1.8"`, round caps/joins).
- **Test Plan**: Write failing tests first (RED) covering Light/Dark palette resolution, Z-in-a-box crest in SVG/Canvas/DOM, neutral portrait inset outline, concentric corners, live `setTheme(mode)` texture/material updates without leaks, and `ProfileHeader.setTheme` forwarding; verify all kinematics and empirical stress invariants remain GREEN.


- Updated card-back etched pattern stops (`patternMid` / `patternDeep`) in `CardTextureGenerator.resolveCardPalette()` to faded blue (`rgba(23, 83, 203, 0.22 -> 0.14)` light, `rgba(119, 171, 247, 0.30) -> rgba(41, 102, 204, 0.18)` dark) while keeping all card gradients unchanged.

- Fixed `drawGoldenCardBackContent` `destination-out` bug by isolating the etched pattern + radial fade mask on an offscreen canvas so the 3-stop radial background gradient toward the center stays 100% intact.
- Switched the card-back pattern to a tonal etched/debossed engraving (warm-slate recess + white lip on Light porcelain; deep obsidian recess + subtle metallic catchlight on Dark slate) clipped strictly inside the yellow/Studio Brass outer border (`x=24, rx=48` on 1050×1470; `x=8, rx=16` on 350×490) and removed the blue middle border stroke.
- Upgraded the centered Z-in-a-box crest to a 3D raised brass emblem with stacked side-wall extrusion layers, ground contact shadow, specular top face, and top-left bevel catchlight.

## Card-Back Reversed Pattern Gradient, Static Grey Base & Crest Rollback (2026-12-21)
- **Reversed radial gradient (dark inside → blue outside) masked onto pattern**: Moved the 3-stop radial gradient off the background and onto the etched pattern layer (`source-in` offscreen mask on Canvas; `gradientUnits="userSpaceOnUse"` radial gradient fill on SVG), reversing the stops so dark sits inside and blue sits outside (`#07090D → #11161F → #202735` dark; `#0F1319 → #1F3A68 → #1753CB` light). Preserved the outer Studio Brass clip (`inner-brass-border-clip`) and inward radial fade mask (`card-pattern-radial-mask`).
- **Static grey card-back background**: Filled the base card surface with the solid static grey previously assigned to the pattern (`#141820` dark, `#E9E6E1` light) with no background gradient.
- **Rolled back Z-crest logo change**: Removed the 7-layer 3D extrusion walls and top-left bevel catchlight, restoring the flat embossed Studio Brass Z-in-a-box crest and its prior `brassStops` / `embossOpacity` from `92f73ca`.
- **Test Plan**: Assert in `CardTextureGenerator.test.ts` that (1) base `<rect>` uses solid static grey `#E9E6E1` / `#141820` (no `gold-back-bg` gradient), (2) pattern uses the reversed dark-inside → blue-outside radial gradient (`pattern-radial-color-grad`) clipped to `inner-brass-border-clip`, and (3) `data-summon-card-crest-extrusion` and `data-summon-card-crest-bevel` are absent.
- **Blue threshold adjustment (+10%)**: Shifted `pattern-radial-color-grad` / `patternGrad` stops inward by 10% (`0%` dark → `48%` mid → `90%` blue, previously `0% → 58% → 100%`) across both `CardTextureGenerator.ts` and `CardSummonEngine.ts`.
