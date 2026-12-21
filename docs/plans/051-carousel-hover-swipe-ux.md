# 3D Carousel Per-Project Hover, Swipe-vs-Click & Coasting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix per-project raycast hover detection, swipe-vs-click disambiguation (`6px`), inertial swipe coasting with threshold-gated pin-to-screen re-enable, and local UV 3D card tilt in `CarouselGestureController` and `CarouselGLEngine`.

**Architecture:** `CarouselGestureController` owns DOM gesture tracking, the `6px` drag-click threshold, click suppression, and smoothed horizontal pointer release velocity (`onDragStart` / `onDragEnd`). `CarouselGLEngine` owns Three.js per-card raycast hover (re-evaluated on `pointermove` and each frame), `0.92`-damped inertial coasting, threshold-gated `hoverTween` pin-to-screen, contextual cursors, and smooth local UV tilt (`±7°`) applied solely to the hovered tile mesh.

**Tech Stack:** TypeScript 5+, Three.js 0.160+, GSAP 3.12+, Vitest + happy-dom.

## Global Constraints
- **Worktree & Branch**: `D:\tmp\Personal\Portfolio\.worktrees\feat-carousel-projects-wip` on branch `feat/carousel-projects-wip-wt`.
- **Owned Files Only**:
  - `portfolio/src/engines/carousel/CarouselGestureController.ts`
  - `portfolio/src/engines/carousel/__tests__/CarouselGestureController.test.ts`
  - `portfolio/src/engines/carousel/index.ts`
  - `portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
- **Strict TDD (`AGENTS.md`)**: Write failing tests first (verify RED), then minimal implementation (verify GREEN), preserving 100% listener parity and zero memory leaks.
- **Exact Calibrated Constants**:
  - `DRAG_CLICK_THRESHOLD_PX = 6`
  - `VELOCITY_STALE_MS = 80`
  - `SPRING_DAMPING = 0.92`
  - `MAX_CARD_TILT_DEG = 7`
  - `TILT_LERP_SPEED = 12`
  - `PIN_REENABLE_VELOCITY = 0.35` (world units/sec)
  - `SWIPE_STOP_VELOCITY = 0.04` (world units/sec)
  - `PIN_REENABLE_SNAP_DELTA = 0.25` (world units)
  - `MAX_INERTIA_SPEED = 24.0` (world units/sec)

---

### Task 1: Gesture Threshold, Click Suppression & Release Velocity (`CarouselGestureController`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGestureController.test.ts`
- Modify: `portfolio/src/engines/carousel/CarouselGestureController.ts`

**Interfaces:**
- Consumes: `CarouselGestureControllerOptions` (optional `onDragStart?: () => void`, `onDragEnd?: (velocityPxPerSec: number) => void` added alongside existing callbacks).
- Produces:
  - `CarouselGestureController.DRAG_CLICK_THRESHOLD_PX = 6`
  - `CarouselGestureController.VELOCITY_STALE_MS = 80`
  - `public consumeClickSuppression(): boolean`
  - Behavior: displacements `<= 6px` do not emit `onScrollDelta` and leave `consumeClickSuppression()` as `false`; displacements `> 6px` emit `onScrollDelta`, clear `lastClickTime = 0` (preventing double-click), set `suppressNextClick = true` on `pointerup`/`pointercancel`, and deliver smoothed horizontal release velocity (or `0` if pointer rested `> 80ms` before release) via `onDragEnd`.

- [ ] **Step 1: Write failing tests in `CarouselGestureController.test.ts`**
Add tests verifying:
1. `DRAG_CLICK_THRESHOLD_PX` is `6`.
2. Micro-movement `<= 6px` between `pointerdown` and `pointerup` does NOT call `onScrollDelta`, sets `consumeClickSuppression()` to `false`, calls `onDragEnd(0)`, and allows double-click detection when taps are within `300ms`.
3. Movement `> 6px` calls `onScrollDelta` with full displacement from `pointerdown`, sets `consumeClickSuppression()` to `true` (and resets it to `false` after one read or on next `pointerdown`), resets double-click tracking so swipe + quick tap does NOT fire `onCardDoubleClick`, and calls `onDragStart` on `pointerdown`.
4. `onDragEnd(velocityPxPerSec)` receives non-zero signed velocity after rapid drag release (`<= 80ms` since last move) and receives `0` when pointer rested `> 80ms` before `pointerup` or on non-drag clicks.
5. `pointercancel` after `> 6px` drag also sets `suppressNextClick = true` and invokes `onDragEnd`.

- [ ] **Step 2: Run test to verify RED**
Run: `npm test -- src/engines/carousel/__tests__/CarouselGestureController.test.ts`
Expected: FAIL (new constant / `consumeClickSuppression` / `onDragEnd` assertions fail).

- [ ] **Step 3: Implement updates in `CarouselGestureController.ts`**
- Add `DRAG_CLICK_THRESHOLD_PX = 6` and `VELOCITY_STALE_MS = 80`.
- Extend `CarouselGestureControllerOptions` with `onDragStart?: () => void` and `onDragEnd?: (velocityPxPerSec: number) => void`.
- Track `pointerDownPos`, `hasDraggedBeyondThreshold`, `suppressNextClick`, `lastMoveTime`, and `velocityPxPerSec` (EMA `velocityPxPerSec * 0.6 + instantVel * 0.4` using clamped `dtSec = Math.max(0.001, (now - lastMoveTime) / 1000)`).
- Reset `suppressNextClick = false` on `pointerdown`, fire `onDragStart?.()`, gate `onScrollDelta` and `lastClickTime = 0` on `dist > DRAG_CLICK_THRESHOLD_PX`, handle `pointerup`/`pointercancel` uniformly via a shared `finishDrag(event)` helper, and expose `consumeClickSuppression(): boolean`.

- [ ] **Step 4: Run test to verify GREEN**
Run: `npm test -- src/engines/carousel/__tests__/CarouselGestureController.test.ts`
Expected: PASS (all tests passing, zero warnings).

- [ ] **Step 5: Commit**
`git add portfolio/src/engines/carousel/CarouselGestureController.ts portfolio/src/engines/carousel/__tests__/CarouselGestureController.test.ts`
`git commit -m "feat(carousel): add drag click-suppression threshold and release velocity"`

---

### Task 2: Per-Project Hover, Swipe Coasting, Pin Threshold & Local UV Tilt (`CarouselGLEngine`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
- Modify: `portfolio/src/engines/carousel/index.ts`

**Interfaces:**
- Consumes from `CarouselGestureController`: `consumeClickSuppression()`, `onDragStart`, `onDragEnd(velocityPxPerSec)`, `onHoverStart(clientX, clientY)`, `onHoverEnd()`. Does NOT pass `onHoverTilt`.
- Produces on `CarouselGLEngine`:
  - Constants: `MAX_CARD_TILT_DEG = 7`, `TILT_LERP_SPEED = 12`, `PIN_REENABLE_VELOCITY = 0.35`, `SWIPE_STOP_VELOCITY = 0.04`, `PIN_REENABLE_SNAP_DELTA = 0.25`, `MAX_INERTIA_SPEED = 24.0`.
  - Getters: `getIsCoasting(): boolean`, `getHoveredTile(): CarouselTile | null`.
  - Behavior:
    1. Per-project raycast hover (`raycastTileHit`) re-evaluated on `pointermove` and in `renderFrame(dt)` when `lastPointerPos !== null`; empty space never sets `isHovered`, never triggers `hoverTween`, never tilts cards, and leaves cursor `'grab'`.
    2. Hovered card sets cursor `'pointer'`, pauses auto-scroll, pins via `hoverTween` if clipped, and smoothly lerps **only** `hoveredTile.mesh.rotation` toward `±7°` computed from hit UV `(uv.x - 0.5) * 2` and `(uv.y - 0.5) * 2` while all other tiles lerp to `(0, 0)`.
    3. `handleClick` ignores clicks when `isDragging` or `consumeClickSuppression()` returns `true` or `button !== 0`.
    4. Swipe release starts `0.92`-damped inertial coasting (`isCoasting = true`), disabling hover-stop and pin-to-screen until `|inertiaVelocity| <= 0.35` (or `snapRemainingDelta <= 0.25` for `snapTween`), then re-enabling smoothly before coming to a stop.

- [ ] **Step 1: Write failing tests in `CarouselGLEngine.test.ts`**
Update/add tests in Section 10 (and Section 4) covering:
1. Hovering empty viewport space (e.g., `(1200, 0)` corner or gap between cards) keeps `getIsHovered() === false`, `getAutoScrollActive() === true`, `container.style.cursor === 'grab'`, and all 18 tile rotations at `(0, 0)`.
2. Hovering an actual card mesh sets `getIsHovered() === true`, `getHoveredTile()` to the hit tile, `container.style.cursor === 'pointer'`, pauses auto-scroll, and tilts **only** that hovered tile based on local UV offset across `renderFrame` steps while all 17 other tiles remain at `(0, 0)` (and smoothly return to `(0, 0)` when moving back to empty space).
3. Stationary cursor parked inside empty viewport space detects hover automatically when auto-scroll moves a card underneath that screen position across frames.
4. Left-click swipe (`> 6px` drag + `pointerup` + `click`) suppresses `onProjectSelect` (and double-click shockwave), while a stationary click (`<= 6px`) still invokes `onProjectSelect`.
5. Fast swipe release enters inertial coasting (`getIsCoasting() === true`, `getAutoScrollActive() === false`), keeps hover-pin (`hoverTween`) and `isHovered` disabled while `|inertiaVelocity| > 0.35`, and re-enables hover-pin smoothly once coast velocity drops `<= 0.35` just before stopping (and updates `snapRemainingDelta` guard for `snapTween`).
6. `destroy()` clears `lastPointerPos`, `hoveredUv`, `inertiaVelocity`, `isCoasting`, `snapRemainingDelta`, and resets cursor.

- [ ] **Step 2: Run test to verify RED**
Run: `npm test -- src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
Expected: FAIL (new per-project hover, swipe click suppression, coasting, and local UV tilt assertions fail).

- [ ] **Step 3: Implement updates in `portfolio/src/engines/carousel/index.ts`**
- Add calibrated constants and state fields (`lastPointerPos`, `hoveredUv`, `inertiaVelocity`, `isCoasting`, `snapRemainingDelta`) plus `getIsCoasting()` and `getHoveredTile()`.
- Replace `raycastTile` with `raycastTileHit` returning `{ tile, uv }` (checking `hits[0].uv ?? null`).
- Implement `isPinToScreenDisabled()`, `evaluateHoverAtPointer(clientX, clientY)`, `clearHoverState(syncTargetOnTweenKill)`, `updateTileTilt(dt)`, `updateCursor()`, `handleDragStart`, `handleDragEnd(velocityPxPerSec)`.
- Update `handleClick` to check `consumeClickSuppression()` and primary button.
- Update `renderFrame(dt)` to drive damped coasting, re-evaluate hover when `lastPointerPos !== null`, update tile tilt smoothly, and include `!this.isCoasting` in `getAutoScrollActive()`.
- Track `snapRemainingDelta` in `setSelectedIndex(index, false)` and reset on completion/kill/destroy.

- [ ] **Step 4: Run test to verify GREEN**
Run: `npm test -- src/engines/carousel/`
Expected: PASS across all carousel tests with zero warnings.

- [ ] **Step 5: Commit**
`git add portfolio/src/engines/carousel/index.ts portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
`git commit -m "feat(carousel): add per-project hover raycast, swipe coasting, pin threshold, and local card tilt"`

---

### Task 3: Post-Hover Auto-Scroll Ease-In Speed Ramp (`CarouselGLEngine`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
- Modify: `portfolio/src/engines/carousel/index.ts`

**Interfaces & Constants:**
- `CarouselGLEngine.AUTO_SCROLL_EASE_IN_DURATION = 0.6` (seconds)
- `public getCurrentAutoScrollSpeed(): number`
- Behavior: Initial `mount()` cruises at full `autoScrollSpeed` (`autoScrollRampProgress = 1` unless `prefersReducedMotion` is active). Pausing auto-scroll (hovering a card, dragging, snapping, coasting, reduced motion) resets `autoScrollRampProgress = 0`. When auto-scroll resumes after hover end, `autoScrollRampProgress` advances `+= deltaTime / 0.6` (clamped to `1`) and scales speed by `progress * progress` (quadratic ease-in) from `0` to `autoScrollSpeed`.

---

### Task 4: Horizontal-Only Wheel Navigation (`CarouselGestureController`)

**Files:**
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGestureController.test.ts`
- Modify: `portfolio/src/engines/carousel/CarouselGestureController.ts`

**Behavior:**
- In `handleWheel(event)`:
  - If `Math.abs(event.deltaX) <= Math.abs(event.deltaY)` (vertical wheel / two-finger vertical touchpad scroll, or zero delta), return immediately **without** calling `event.preventDefault()` and **without** changing carousel index, allowing the page to scroll naturally.
  - Only when `Math.abs(event.deltaX) > Math.abs(event.deltaY)` (horizontal wheel / two-finger horizontal touchpad scroll), call `event.preventDefault()`, enforce `< 5` micro-delta threshold and `wheelThrottleMs`, and navigate `next`/`prev` with bounds clamping.

---

## Atelier Mineral v2 Migration Update (2026-12-20)
- Preserved hover raycast, swipe coasting, vertical wheel passthrough, and local card tilt unchanged while adding live `setTheme(mode)` hot-swapping across all 18 tiles without resetting `scrollX` or `hoveredTile`.
