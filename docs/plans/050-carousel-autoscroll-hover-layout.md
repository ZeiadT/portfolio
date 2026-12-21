# 3D Carousel Auto-Scroll, Hover Alignment & Full-Width Layout Implementation Plan

- **Status**: Approved — Ready for Execution
- **Created**: 2026-11-20
- **Last Updated**: 2026-11-30 (Phase 2 Amendment: Per-Project Hover, Swipe-vs-Click, Coasting & Local UV Card Tilt)
- **Design Spec**: `docs/superpowers/specs/2026-11-20-carousel-autoscroll-hover-layout-design.md`
- **Phase 2 Amendment Spec**: `docs/superpowers/specs/2026-11-30-carousel-hover-swipe-ux-design.md`
- **Phase 2 Implementation Plan**: `docs/plans/051-carousel-hover-swipe-ux.md`
- **Prior Plan**: `docs/plans/044-projects-3d-carousel-engine.md`

> [!NOTE]
> **Phase 2 UX & Visual Amendment (2026-11-30)**: Per `AGENTS.md`, Task 2 (`onHoverStart`/`onHoverEnd`) and Task 3 (hover-stop, safe-visibility nudge, per-tile tilt, drag coasting, and click handling) are amended by `docs/plans/051-carousel-hover-swipe-ux.md`:
> - Hover detection is strictly **per-project** (raycast hit required; empty-space fallback `getNearestTileToCenter()` removed; raycast re-evaluated per frame for stationary pointers).
> - Left-click swipes (`> 6px` displacement) suppress `click` (`onProjectSelect`) and double-click shockwaves, and launch `0.92`-damped inertial coasting on release.
> - Hover-stop & pin-to-screen (`hoverTween`) remain disabled during drag and slide animations until velocity/delta drops below small thresholds (`0.35` units/s coast, `0.25` units snap) just before stopping.
> - Only the single hovered card mesh rotates (`±7°` via local raycast UV `[-1, +1]`), with smooth exponential lerping back to `(0, 0)` on unhovered cards.

---

## 1. Goal & Context

Upgrade the Projects 3D WebGL Carousel Showcase (`CarouselGLEngine`, `ProjectsSection`, `#carousel-container`) to:
1. Auto-scroll smoothly and continuously across an infinite seamless 3-replica track while respecting `prefers-reduced-motion`.
2. Stop immediately on hover and adjust horizontal position minimally so any hovered/focused card is fully visible inside the viewport safe margin without feedback loops, resuming on `pointerleave` when not dragging while preserving drag, wheel, keyboard, Prev/Next buttons, double-click particle burst, and click-to-open-modal.
3. Expand the carousel stage to full edge-to-edge horizontal width (keeping the editorial section header aligned with page padding `px-4 lg:px-6`), increase vertical container/viewport height, and scale 16:9 tiles & camera framing larger vertically without top/bottom clipping during warp or tilt.

## Global Constraints
- **Branch & Worktree**: `feat/carousel-autoscroll-layout` in `C:\Users\zeiad\.gemini\antigravity\worktrees\c8954dba-3e1d-47a7-9539-51dfa5aa6de6\swarm-carousel-showcase-22d00904`.
- **Owned Files Only**:
  - `portfolio/src/engines/carousel/**`
  - `portfolio/src/components/home/ProjectsSection.ts`
  - `portfolio/src/components/home/__tests__/ProjectsSection.test.ts`
  - `portfolio/index.html` (ONLY `#carousel-container` on line 91)
  - `docs/superpowers/specs/2026-11-20-carousel-autoscroll-hover-layout-design.md`
  - `docs/plans/050-carousel-autoscroll-hover-layout.md`
- **Must NOT Touch**: `portfolio/src/engines/band/**`, `portfolio/src/components/home/ProfileGlobe.ts`, `portfolio/src/engines/globe/**`, `portfolio/src/style.css`, `portfolio/package.json`, `portfolio/package-lock.json`, `docs/plans/044-projects-3d-carousel-engine.md`.
- **Strict TDD (`AGENTS.md`)**: Write failing tests first (verify RED), then implement minimal working code (verify GREEN), preserving existing tests and contracts.
- **Component Isolation**: Maintain `Engine` (`id`, `mount`, `destroy`, `resize`) with zero leaks (GSAP tweens killed, rAF canceled, mediaQuery & DOM listeners removed, Three.js buffers disposed).
- **Exact Calibrated Constants**:
  - `CAM_FOV = 50`, `CAM_Z = 8.0` (base camera Z), `TILE_HEIGHT = 4.6`, `TILE_WIDTH = 4.6 * (16 / 9)`, `TILE_GAP = 0.25`, `TILE_UNIT = TILE_WIDTH + TILE_GAP`, `AUTO_SCROLL_SPEED = 0.55`, `SPRING_DAMPING = 0.92`, `SNAP_EASE = 'power3.out'`.

---

## Task 1: Periodic Wrap, Safe-Visibility & Responsive Camera Math (`CarouselKinematics`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselKinematics.test.ts`
- Modify: `portfolio/src/engines/carousel/CarouselKinematics.ts`

**Interfaces & Exact Math:**
Add static + instance-delegated methods on `CarouselKinematics` (without breaking existing `scrollForIndex`, `indexFromScroll`, `clampScroll`, `calculateWarp`, `applyInertialDamping`, `project3DToScreen`):
1. `wrapScroll(scrollX: number, countOrProjects: ItemCountOrProjects, unit: number): number`
   - Wraps `scrollX` periodically into `[-span / 2, +span / 2)` where `span = count * Math.abs(unit)`.
   - Returns `0` for `count <= 0`, `unit === 0`, or non-finite `scrollX`, and normalizes `-0` to `0`.
2. `wrappedIndexFromScroll(scrollX: number, countOrProjects: ItemCountOrProjects, unit: number): number`
   - Wraps `scrollX` first, then evaluates `raw = Math.round(-wrapped / unit + (count - 1) / 2)` and returns `((raw % count) + count) % count`. Returns `0` if `count <= 0 || unit === 0`.
3. `shortestWrappedDelta(fromScrollX: number, toScrollX: number, span: number): number`
   - Returns signed displacement in `[-span / 2, +span / 2)` from `fromScrollX` to `toScrollX` modulo `span` (or `toScrollX - fromScrollX` if `span <= 0` or non-finite). Normalizes `-0` to `0`.
4. `computeSafeVisibilityDelta(cardWorldX: number, cardWidth: number, viewportWidth: number, margin: number = 0): number`
   - `safeMargin = Math.max(0, margin)`
   - `halfCard = cardWidth / 2`, `safeHalf = viewportWidth / 2 - safeMargin`.
   - If `halfCard >= safeHalf || viewportWidth <= 0`: return `-cardWorldX` (center card).
   - If `cardWorldX - halfCard < -safeHalf`: return `(-safeHalf) - (cardWorldX - halfCard)`.
   - If `cardWorldX + halfCard > safeHalf`: return `safeHalf - (cardWorldX + halfCard)`.
   - Else return `0`.
5. `calculateEffectiveCamZ(baseCamZ: number, fovDeg: number, aspect: number, minVisibleWidth: number): number`
   - `tanHalf = Math.tan((fovDeg * Math.PI) / 360)`.
   - `requiredZ = minVisibleWidth / (2 * tanHalf * Math.max(0.1, aspect))`.
   - Return `Math.max(baseCamZ, requiredZ)`.

**TDD Steps:**
- [ ] Step 1 (RED): Add unit tests in `CarouselKinematics.test.ts` covering `wrapScroll` (even `6` & odd `5` counts, boundary `-span/2` -> `-span/2`, `+span/2` -> `-span/2`, multi-revolution negative/positive, `count=0`/`unit=0`/NaN), `wrappedIndexFromScroll` (wrap-around `5 -> 0` and `0 -> 5`), `shortestWrappedDelta` (across seam `-250` to `+250` with `span=600` -> `-100`, `+250` to `-250` -> `+100`), `computeSafeVisibilityDelta` (inside safe margin -> `0`, right clip, left clip, narrow viewport center fallback), `calculateEffectiveCamZ` (desktop `aspect=1.5` returns `8.0`, mobile `aspect=0.72` pulls back), and instance delegation parity.
- [ ] Step 2 (RED Verify): Run `npm test src/engines/carousel/__tests__/CarouselKinematics.test.ts` and confirm new tests fail.
- [ ] Step 3 (GREEN): Implement the 5 methods + instance delegates in `CarouselKinematics.ts`.
- [ ] Step 4 (GREEN Verify): Run `npm test src/engines/carousel/__tests__/CarouselKinematics.test.ts` and confirm all tests pass cleanly.
- [ ] Step 5: Commit `feat(carousel): add periodic wrap, safe-visibility delta, and responsive camera Z kinematics`.

---

## Task 2: Hover Lifecycle Callbacks & Touch Filtering (`CarouselGestureController`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGestureController.test.ts`
- Modify: `portfolio/src/engines/carousel/CarouselGestureController.ts`

**Interfaces:**
Extend `CarouselGestureControllerOptions` with optional callbacks:
- `onHoverStart?: (clientX: number, clientY: number) => void`
- `onHoverEnd?: () => void`

**Behavior:**
- Bind `pointerenter` on `this.container` (alongside existing `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerleave`, `wheel` -> total `7` container listeners, `1` window listener, all removed symmetrically in `unbindEvents()`).
- In `handlePointerEnter` and `handlePointerMove`: if `!this.isDestroyed && event.pointerType !== 'touch'`, invoke `this.options.onHoverStart?.(event.clientX, event.clientY)`.
- In `handlePointerLeave`: if `!this.isDestroyed`:
  - Existing `this.options.onHoverTilt?.(0, 0)` remains for non-touch pointers (or always on leave to ensure tilt resets).
  - If `event.pointerType !== 'touch'`, invoke `this.options.onHoverEnd?.()`.
- Note: Existing `CarouselGestureController.test.ts` parity test (`expect(containerAddCount).toBe(6)`) updates to `7` to match the added `pointerenter` listener while asserting strict `removeEventListener` parity (`toHaveBeenCalledTimes(containerAddCount)`).

**TDD Steps:**
- [ ] Step 1 (RED): Update `CarouselGestureController.test.ts` adding tests for `onHoverStart` on `pointerenter`/`pointermove`, `onHoverEnd` on `pointerleave`, ignoring `pointerType: 'touch'` for hover callbacks, post-`destroy()` non-invocation, and updating listener parity count from `6` to `7`.
- [ ] Step 2 (RED Verify): Run `npm test src/engines/carousel/__tests__/CarouselGestureController.test.ts` and confirm failures.
- [ ] Step 3 (GREEN): Update `CarouselGestureController.ts`.
- [ ] Step 4 (GREEN Verify): Run `npm test src/engines/carousel/__tests__/CarouselGestureController.test.ts` and confirm all tests pass cleanly.
- [ ] Step 5: Commit `feat(carousel): add non-touch hover enter/move/leave callbacks with listener parity`.

---

## Task 3: Auto-Scroll, Infinite 3-Replica Wrap, Hover-Stop Settle & Larger 16:9 Scaling (`CarouselGLEngine`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
- Modify: `portfolio/src/engines/carousel/index.ts`

**Interfaces & Behavior:**
1. **Constants & Options**:
   - `CAM_FOV = 50`, `CAM_Z = 8.0` (base camera Z), `TILE_HEIGHT = 4.6`, `TILE_WIDTH = CarouselGLEngine.TILE_HEIGHT * (16 / 9)`, `TILE_GAP = 0.25`, `TILE_UNIT = CarouselGLEngine.TILE_WIDTH + CarouselGLEngine.TILE_GAP`, `AUTO_SCROLL_SPEED = 0.55`.
   - `CarouselGLEngineOptions` adds optional `autoScroll?: boolean` (default `true`) and `autoScrollSpeed?: number` (default `AUTO_SCROLL_SPEED`).
   - Add `getAutoScrollActive(): boolean` / `getIsHovered(): boolean` or inspectable public getters if helpful for tests without bloated wrappers.
   - `PlaneGeometry(TILE_WIDTH, TILE_HEIGHT, 24, 16)`.
2. **Responsive Camera & Viewport Sizing**:
   - `updateViewportWidth(width, height)` computes `effectiveCamZ = CarouselKinematics.calculateEffectiveCamZ(CarouselGLEngine.CAM_Z, CarouselGLEngine.CAM_FOV, aspect, CarouselGLEngine.TILE_WIDTH * 1.08)`, updates `this.camera.position.z = effectiveCamZ` and `this.camera.updateProjectionMatrix()`, and sets `this.viewportWidth = 2 * Math.tan((CAM_FOV * Math.PI) / 360) * effectiveCamZ * aspect`.
3. **`prefers-reduced-motion` Support**:
   - On `mount()`, inspect `window.matchMedia?.('(prefers-reduced-motion: reduce)')`, store `prefersReducedMotion = Boolean(mq?.matches)`, attach `mq?.addEventListener?.('change', this.handleReducedMotionChange)`, and cleanly remove listener on `destroy()`.
4. **Infinite 3-Replica Wrap & Auto-Scroll in `renderFrame(dt)`**:
   - Helper `applyWrappedScroll(nextScrollX: number)`: wraps via `CarouselKinematics.wrapScroll(nextScrollX, count, TILE_UNIT)`, computes `shift = wrapped - nextScrollX`, sets `this.scrollX = wrapped`, shifts `this.targetScrollX += shift`, shifts `this.lastScrollX += shift`.
   - When `this.autoScrollEnabled && !this.prefersReducedMotion && !isDragging && !this.isHovered && !this.snapTween && !this.hoverTween && this.projects.length > 1`:
     - Advance `this.targetScrollX -= this.autoScrollSpeed * deltaTime`.
     - Set `this.scrollX = this.targetScrollX` and wrap cleanly via `applyWrappedScroll`.
   - When coasting (`!isDragging && !this.snapTween && !this.hoverTween` and `Math.abs(targetScrollX - scrollX) > 0`): interpolate `this.scrollX += (this.targetScrollX - this.scrollX) * 0.15` and wrap via `applyWrappedScroll`.
   - Update `selectedIndex` via `CarouselKinematics.wrappedIndexFromScroll(...)`:
     - Fire `this.options.onIndexChange?.(settledIndex)` whenever index changes.
     - Suppress `audioSynth?.triggerIndexCrossing` when passive auto-scroll is driving the change (keep audio tick for drag, `setSelectedIndex`, wheel, keyboard, Prev/Next, and click).
5. **Cross-Replica `uGray` & `getCenterTile()` & Per-Tile Hover Tilt**:
   - Remove `tile.rep === 0` restriction in `updateTileFocus()`: maintain `projectGrays: number[]` per logical project driven by minimum `|worldX| / TILE_UNIT` across its 3 replicas (or `0.0` if that project is currently hovered `this.hoveredTile?.index === tile.index`). Apply `projectGrays[tile.index]` to the nearest-to-center replica of each project and `Math.min(1.0, Math.abs(worldX) / TILE_UNIT)` to distant replicas.
   - `getCenterTile()`: returns tile matching `this.selectedIndex` with minimum `|tile.mesh.position.x + this.scrollX|`.
   - `onHoverTilt`: apply `tile.mesh.rotation.y = THREE.MathUtils.degToRad(tiltX * 0.3)` and `tile.mesh.rotation.x = THREE.MathUtils.degToRad(-tiltY * 0.3)` per tile (instead of rotating `this.track`), keeping `this.track` as a direct child of `this.scene`.
6. **Hover-Stop + Loop-Safe Horizontal Adjustment**:
   - `handleHoverStart(clientX, clientY)`:
     - Sets `this.isHovered = true`.
     - Returns early if `isDragging`, `snapTween !== null`, or `isHoverSettling === true`.
     - If `settledPointerPos` exists and `Math.hypot(clientX - settledPointerPos.x, clientY - settledPointerPos.y) < 4`, returns early.
     - Raycasts container `(clientX, clientY)` against tile meshes. Uses hit tile if hit, else nearest-to-center tile. Sets `this.hoveredTile = hitMesh ? hitTile : null`.
     - Computes `tileKey = "${targetTile.rep}:${targetTile.index}"`. If `tileKey === this.lastHoverAdjustedKey`, returns early.
     - Computes `adjustDelta = CarouselKinematics.computeSafeVisibilityDelta(targetTile.mesh.position.x + this.scrollX, TILE_WIDTH, this.viewportWidth, safeMargin)` where `safeMargin = Math.min(0.45, Math.max(0.15, this.viewportWidth * 0.025))`.
     - Sets `this.lastHoverAdjustedKey = tileKey`.
     - If `Math.abs(adjustDelta) <= 0.01`: sets `this.settledPointerPos = null`, no tween!
     - Else: sets `this.isHoverSettling = true`, `this.settledPointerPos = { x: clientX, y: clientY }`, and runs GSAP proxy tween (`duration: 0.45, ease: 'power3.out'`) updating `this.scrollX` + `this.targetScrollX` cleanly via `applyWrappedScroll` without overwriting wrapped coordinates mid-tween; clears `hoverTween` and `isHoverSettling = false` in `onComplete`.
   - `handleHoverEnd()`:
     - Clears `isHovered`, `hoveredTile`, `lastHoverAdjustedKey`, `settledPointerPos`, `isHoverSettling`, kills any `hoverTween` in place (`this.targetScrollX = this.scrollX`), so `renderFrame` resumes auto-scroll if `!isDragging && !prefersReducedMotion`.
   - `handleScrollDelta` & `setSelectedIndex`:
     - Kill any `hoverTween` (`isHoverSettling = false`) so drag/navigation responds instantly.
     - `handleScrollDelta` wraps via `applyWrappedScroll` instead of `clampScroll` and resolves `wrappedIndexFromScroll`.
     - `setSelectedIndex` computes `shortestWrappedDelta` from current `scrollX` to `scrollForIndex(clamped, ...)` and animates an unwrapped GSAP proxy `{ x: startScroll }` to `startScroll + delta`, updating `applyWrappedScroll(proxy.x)` in `onUpdate`.
   - `destroy()`:
     - Kills `snapTween` and `hoverTween`, removes `matchMedia` change listener, clears `projectGrays`, disposes all Three.js & gesture/audio/particle resources.

**TDD Steps:**
- [ ] Step 1 (RED): Update `CarouselGLEngine.test.ts` (update `track.position.x` expectation at index 2 to `0.5 * CarouselGLEngine.TILE_UNIT`, add assertions for `TILE_HEIGHT = 4.6`, 16:9 ratio, responsive narrow `effectiveCamZ`, continuous auto-scroll drift & seamless 3-replica wrap without velocity/warp spikes or `uGray` flicker, `prefers-reduced-motion` pause & live toggle cleanup, hover pause + minimal safe-margin nudge when clipped + hold-still when already inside + anti-feedback-loop guard, `pointerleave` resume when not dragging + hold pause when dragging, wheel/keyboard/drag/double-click/click compatibility, and full `destroy()` cleanup).
- [ ] Step 2 (RED Verify): Run `npm test src/engines/carousel/__tests__/CarouselGLEngine.test.ts` and confirm failures.
- [ ] Step 3 (GREEN): Implement updates in `portfolio/src/engines/carousel/index.ts`.
- [ ] Step 4 (GREEN Verify): Run `npm test src/engines/carousel/` and confirm all carousel tests pass cleanly.
- [ ] Step 5: Commit `feat(carousel): add auto-scroll, infinite 3-replica wrap, hover alignment, and larger 16:9 sizing`.

---

## Task 4: Full-Width Viewport, Aligned Padded Header & Taller Layout (`index.html` + `ProjectsSection`)

**Files:**
- Modify: `portfolio/index.html` (ONLY line 91 `#carousel-container`)
- Modify: `portfolio/src/components/home/__tests__/ProjectsSection.test.ts`
- Modify: `portfolio/src/components/home/ProjectsSection.ts`

**Layout & DOM Structure:**
1. `portfolio/index.html` line 91:
   - Replace `px-4 lg:px-6` and `min-h-[480px] h-[65vh]` on `#carousel-container` with:
     `<div id="carousel-container" class="w-full relative z-10 pointer-events-auto min-h-[620px] sm:min-h-[680px] lg:min-h-[760px] h-[80vh] flex flex-col"></div>`
2. `portfolio/src/components/home/ProjectsSection.ts`:
   - Wrap the `header` element inside `<div class="w-full px-4 lg:px-6" data-testid="projects-header-wrapper">` so the editorial section header and bottom border remain horizontally aligned with `#home-profile-section` and `#brand-bar` padding.
   - Update `.carousel-viewport` classes to `'carousel-viewport relative w-full flex-1 min-h-[480px] sm:min-h-[560px] lg:min-h-[640px] overflow-hidden mt-4'` (zero horizontal padding -> full edge-to-edge horizontal WebGL stage).
   - Keep all existing `data-testid` attributes, Prev/Next buttons, `active-project-trigger`, counter, resize forwarding, and `destroy()` cleanup intact.

**TDD Steps:**
- [ ] Step 1 (RED): Add tests in `ProjectsSection.test.ts` asserting the header wrapper carries page alignment padding (`px-4`, `lg:px-6`), `.carousel-viewport` has no horizontal padding (`px-4` / `lg:px-6` absent) and carries increased vertical min-height (`min-h-[480px]`, `lg:min-h-[640px]`), and `index.html` `#carousel-container` carries no `px-4`/`lg:px-6` and increased height classes (`min-h-[620px]`, `h-[80vh]`).
- [ ] Step 2 (RED Verify): Run `npm test src/components/home/__tests__/ProjectsSection.test.ts` and confirm new layout tests fail.
- [ ] Step 3 (GREEN): Update `portfolio/index.html` (line 91 only) and `portfolio/src/components/home/ProjectsSection.ts`.
- [ ] Step 4 (GREEN Verify): Run `npm test src/components/home/__tests__/ProjectsSection.test.ts src/__tests__/main-navigation.test.ts`, then run full `npm test` and `npm run build` in `portfolio/`.
- [ ] Step 5: Commit `feat(projects): expand carousel viewport edge-to-edge and increase vertical scale`.

---

## Atelier Mineral v2 Migration Update (2026-12-20)
- Aligned `ProjectsSection` header wrapper (`[data-testid="projects-header-wrapper"]`) to `w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8` while keeping `[data-testid="carousel-viewport"]` edge-to-edge (`100vw`).
- Migrated `ProjectsSection` badge, `CASE STUDY` chip, and Prev/Next controls to Atelier Mineral tokens (`bg-surface-1 shadow-control active:scale-[0.96]`, zero `#ff4421` / `transition-all`).


## Manual Test Polish Update (2026-12-21)
- Aligned `ProjectsSection` header wrapper width & padding (`w-full px-3 sm:px-4 lg:px-6`) with the Bento grid (`#home-profile-section`), dropping `max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8`.
