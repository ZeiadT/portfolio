# 3D Carousel Auto-Scroll, Hover Alignment & Full-Width Layout Design Specification

- **Date**: 2026-11-20
- **Status**: Approved
- **Author**: Antigravity Swarm (`carousel-showcase`)
- **Branch**: `feat/carousel-autoscroll-layout`

---

## 1. Executive Summary

This specification upgrades the Projects 3D WebGL Carousel Showcase (`CarouselGLEngine` + `ProjectsSection` + `#carousel-container`) across three coordinated dimensions:

1. **Continuous Infinite Auto-Scroll**: Smoothly glides project cards across the existing 3-replica track (`rep ∈ {-1, 0, 1}`) with seamless periodic modular wrapping around `[-span / 2, +span / 2)`, zero velocity/warp spikes, seamless per-project color continuity across replica seams, and full compliance with `prefers-reduced-motion`.
2. **Hover-Stop & Safe Horizontal Alignment**: Immediately pauses auto-scroll on non-touch pointer hover (`pointerenter` / `pointermove`), keeps already-visible cards stationary, and smoothly nudges clipped edge cards by the minimum horizontal delta required to display the entire card inside the viewport safe margin without feedback loops. Preserves drag, wheel, keyboard arrows, Prev/Next buttons, double-click vermilion particle burst, and click-to-open-modal interactions, and resumes auto-scroll on `pointerleave` when not dragging.
3. **Full-Bleed Horizontal Width & Taller Vertical Presence**: Removes horizontal padding on `#carousel-container` / `.carousel-viewport` so the 3D WebGL stage spans edge-to-edge across the viewport while keeping the `ProjectsSection` editorial header aligned with page padding (`px-4 lg:px-6`). Increases container vertical height and scales camera/tile dimensions (`TILE_HEIGHT = 4.6`, strict 16:9 `TILE_WIDTH ≈ 8.178`) with adaptive narrow-screen camera Z and per-tile hover tilt to eliminate top/bottom clipping during cylindrical warp and tilt.

---

## 2. Requirements & Mathematical Calibration

### 2.1 Infinite 3-Replica Periodic Wrap & Auto-Scroll
- **Track Span**: For `count = projects.length` and `TILE_UNIT = TILE_WIDTH + TILE_GAP`, the periodic span is `span = count * TILE_UNIT`.
- **Canonical Domain**: `scrollX` is wrapped periodically into `[-span / 2, +span / 2)` via `CarouselKinematics.wrapScroll(scrollX, count, unit)`.
  - At `scrollX = -span / 2`, shifting by `+span` transitions `rep = 1, index = 0` to `rep = 0, index = 0` at identical world coordinates (`worldX = mesh.position.x + scrollX`).
  - Whenever `scrollX` wraps by `shift = wrapped - scrollX`, both `targetScrollX` and `lastScrollX` shift by the same `shift` so `delta = scrollX - lastScrollX` stays continuous (preventing `scrollVel` and `uWarpIntensity` spikes).
- **Auto-Scroll Motion**:
  - Constant drift speed: `AUTO_SCROLL_SPEED = 0.55` world units/sec (`scrollX -= AUTO_SCROLL_SPEED * deltaTime`), sliding cards right-to-left (`index 0 -> 1 -> ... -> n-1 -> 0`).
  - Suppressed whenever `prefersReducedMotion` is active (`window.matchMedia('(prefers-reduced-motion: reduce)')`, with live change listener cleanup on `destroy()`), `autoScrollEnabled === false`, `projects.length <= 1`, `isDragging`, `isHovered`, `snapTween !== null`, or `hoverTween !== null`.
  - Passive auto-scroll updates `selectedIndex` and `onIndexChange` for the Projects header counter/title as cards cross center, while suppressing `AudioClickSynth` ticks during passive auto-scroll (ticks remain active for user-initiated crossings: drag, wheel, keyboard, Prev/Next, and click).
- **Cross-Replica Color Continuity (`uGray`)**:
  - Remove the `tile.rep === 0` restriction in `updateTileFocus()`.
  - Track a smoothed `projectGrays[index]` per logical project driven by the minimum `|worldX| / TILE_UNIT` across its replicas (or `0.0` when that project tile is hovered). Apply `projectGrays[index]` to the nearest-to-center replica of each project and `Math.min(1.0, Math.abs(worldX) / TILE_UNIT)` to outer replicas, guaranteeing zero grayscale pop across the wrap seam.
- **Unwrapped GSAP Snap & Drag**:
  - Dragging (`handleScrollDelta`) wraps continuously across replica boundaries via `wrapScroll`.
  - `setSelectedIndex`, `next()`, `prev()`, wheel, and keyboard arrows retain clamped `[0, count - 1]` discrete index semantics and animate via an unwrapped GSAP proxy tween along `CarouselKinematics.shortestWrappedDelta(scrollX, canonicalTarget, span)` so cross-seam snaps (e.g., clicking a visible `rep = 1` card) take the shortest path without overwriting wrapped coordinates mid-tween.

### 2.2 Hover-Stop & Minimal Safe-Margin Horizontal Adjustment
- **Non-Touch Hover Detection**:
  - `CarouselGestureController` exposes optional `onHoverStart?: (clientX: number, clientY: number) => void` (on `pointerenter` and `pointermove`) and `onHoverEnd?: () => void` (on `pointerleave`), ignoring `event.pointerType === 'touch'` so mobile taps/swipes never trap hover state.
- **Minimal Horizontal Nudge (`computeSafeVisibilityDelta`)**:
  - Given `cardWorldX`, `cardWidth = TILE_WIDTH`, `viewportWidth`, and `safeMargin = Math.min(0.45, Math.max(0.15, viewportWidth * 0.025))`:
    - `safeHalf = viewportWidth / 2 - safeMargin`
    - If `cardWidth / 2 >= safeHalf`, return `-cardWorldX` (center card when viewport is tight).
    - If `cardWorldX - cardWidth / 2 < -safeHalf`, return `(-safeHalf) - (cardWorldX - cardWidth / 2)` (shift right).
    - If `cardWorldX + cardWidth / 2 > safeHalf`, return `safeHalf - (cardWorldX + cardWidth / 2)` (shift left).
    - Otherwise return `0` (already fully inside safe viewport bounds — hold stationary).
  - Target selection: raycast hovered tile under `(clientX, clientY)`; if hovering whitespace/gap between cards, evaluate the nearest-to-center visible tile.
  - Smooth horizontal settle: when `|adjustDelta| > 0.01`, animate unwrapped proxy `{ x: scrollX }` over `0.45s` with `power3.out` (`hoverTween`).
- **Feedback-Loop Prevention**:
  - Suppress hover-nudge during active drag (`isDragging`) or explicit navigation (`snapTween !== null`).
  - Lock re-targeting while `hoverTween` is running (`isHoverSettling = true`).
  - Record `lastHoverAdjustedKey = "${rep}:${index}"` and `settledPointerPos = { x: clientX, y: clientY }` when a settle tween starts; ignore subsequent `pointermove` events until pointer moves `>= 4px` from `settledPointerPos` onto a different tile after settle completes.
  - Because minimal nudge only clears the clipped edge, the hovered card stays underneath the user's cursor for accurate click-to-open-modal and double-click particle burst.
- **Resume on `pointerleave`**:
  - `handleHoverEnd()` clears hover state (`isHovered = false`, `hoveredTile = null`, lock flags), kills any active `hoverTween` in place (no snap-back jump), syncs `targetScrollX = scrollX`, and resumes auto-scroll if `!isDragging` and `!prefersReducedMotion`.
  - If `pointerleave` fired while dragging, releasing drag (`pointerup` / `pointercancel`) resumes auto-scroll once `!isDragging && !isHovered`.

### 2.3 Full-Width Stage, Taller Vertical Scale & Zero Clipping
- **DOM / Layout Changes**:
  - `portfolio/index.html` line 91 (`#carousel-container` only): remove `px-4 lg:px-6`; update height classes to `w-full relative z-10 pointer-events-auto min-h-[620px] sm:min-h-[680px] lg:min-h-[760px] h-[80vh] flex flex-col`.
  - `portfolio/src/components/home/ProjectsSection.ts`: wrap the editorial `header` inside `<div class="w-full px-4 lg:px-6">` so header badges, title, counter, Prev/Next buttons, and divider stay aligned with `#home-profile-section` and `#brand-bar` padding; keep `.carousel-viewport` full width (`w-full flex-1 min-h-[480px] sm:min-h-[560px] lg:min-h-[640px] overflow-hidden mt-4`) with zero horizontal padding.
- **3D Camera & Tile Scaling**:
  - `CAM_FOV = 50`, `CAM_Z = 8.0` (base camera Z).
  - `TILE_HEIGHT = 4.6`, `TILE_WIDTH = 4.6 * (16 / 9)` (`≈ 8.1778`), `TILE_GAP = 0.25`, `TILE_UNIT = TILE_WIDTH + TILE_GAP` (`≈ 8.4278`).
  - `PlaneGeometry(TILE_WIDTH, TILE_HEIGHT, 24, 16)` for smooth cylindrical curvature across wider tiles.
  - **Responsive Camera Z (`calculateEffectiveCamZ`)**: `Math.max(CAM_Z, (TILE_WIDTH * 1.08) / (2 * Math.tan(fovRad / 2) * Math.max(aspect, 0.1)))`. On desktop/landscape (`aspect >= ~1.2`), `effectiveCamZ === 8.0`; on narrow/portrait mobile viewports, camera pulls back smoothly so a 16:9 card never clips horizontally.
  - **Vertical Clipping Budget**: At `CAM_Z = 8.0`, `vHeight(z=0) = 7.4609` (`half = 3.7305`). At rest, card fills `4.6 / 7.4609 = 61.65%` of viewport height. At worst-case drag warp (`uWarpIntensity = 0.974`, `scaleY = 1.146`, `zRoll = 0.779`) plus max hover tilt (`±3.6°` around each tile's local center), card half-height spans `2.630` vs frustum half-height `3.290` at `z = 0.944` (`79.9%` of frustum height -> ~20% headroom, zero top/bottom clipping).
  - **Per-Tile Hover Tilt**: Apply hover tilt (`tile.mesh.rotation.y` / `tile.mesh.rotation.x`) around each tile's own center instead of rotating `this.track` around local `(0,0,0)`, eliminating asymmetric Z-throw on cards at large `scrollX` offsets while keeping `track` as a direct child of `scene`.

---

## 3. Architecture, File Ownership & Isolation

All updates preserve `Engine` (`id`, `mount`, `destroy`, `resize`) isolation and clean disposal:
- `portfolio/src/engines/carousel/CarouselKinematics.ts`: Pure static/instance math helpers (`wrapScroll`, `wrappedIndexFromScroll`, `shortestWrappedDelta`, `computeSafeVisibilityDelta`, `calculateEffectiveCamZ`) alongside existing methods.
- `portfolio/src/engines/carousel/CarouselGestureController.ts`: Adds `onHoverStart` / `onHoverEnd` for non-touch pointers with strict add/remove listener parity (`7` container listeners, `1` window listener).
- `portfolio/src/engines/carousel/index.ts`: Integrates sizing, auto-scroll, periodic wrap, `prefers-reduced-motion` listener lifecycle, loop-safe hover settle, per-tile tilt, and full GSAP/listener/Three.js cleanup in `destroy()`.
- `portfolio/src/components/home/ProjectsSection.ts`: Padded editorial header wrapper + edge-to-edge taller `.carousel-viewport`.
- `portfolio/index.html`: Updates `#carousel-container` line 91 only.

---

## 4. Test-Driven Development (TDD) Strategy

Tests are authored before implementation changes across all four suites:
1. **`CarouselKinematics.test.ts`**: `wrapScroll` periodicity and boundary continuity (even/odd/zero counts), `wrappedIndexFromScroll` wrap-around, `shortestWrappedDelta`, `computeSafeVisibilityDelta` (inside bounds -> `0`, left/right clip -> minimal delta, narrow viewport -> center), `calculateEffectiveCamZ` (desktop base Z vs portrait pullback).
2. **`CarouselGestureController.test.ts`**: `pointerenter`/`pointermove`/`pointerleave` hover callbacks, touch pointer exclusion, listener add/remove parity (`7` container, `1` window).
3. **`CarouselGLEngine.test.ts`**: Larger 16:9 dimensions (`TILE_HEIGHT = 4.6`), responsive `effectiveCamZ`, continuous auto-scroll & seamless 3-replica wrap without velocity/warp spikes or `uGray` flicker, `prefers-reduced-motion` suppression & dynamic media change cleanup, hover pause + minimal horizontal nudge + feedback-loop guard, `pointerleave` resume when not dragging, drag/wheel/keyboard/Prev/Next/double-click/click compatibility, complete `destroy()` cleanup.
4. **`ProjectsSection.test.ts` + `main-navigation.test.ts`**: Padded header wrapper alignment, full-width edge-to-edge `.carousel-viewport` with increased min-height, navigation sync, modal integration, and clean teardown.
