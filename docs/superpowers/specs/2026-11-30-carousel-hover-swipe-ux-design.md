# 3D Carousel Per-Project Hover, Swipe-vs-Click & Smooth Coasting Design Specification

- **Date**: 2026-11-30
- **Status**: Approved
- **Branch**: `feat/carousel-projects-wip-wt`
- **Prior Spec**: `docs/superpowers/specs/2026-11-20-carousel-autoscroll-hover-layout-design.md`

---

## 1. Problem Statement & Decisions

User testing on the 3D WebGL Project Carousel revealed four visual and UX issues:

1. **Container-wide hover & tilt**: Moving the mouse anywhere inside `.carousel-viewport` paused auto-scroll and tilted all 18 tiles uniformly based on screen/container position.
2. **Swipe opens project details**: Left-click dragging (swiping) over a card cleared `isDragging` on `pointerup` before the browser fired `click`, so `handleClick` immediately opened `ProjectDetailsModal`.
3. **Abrupt stop & premature pin-to-screen during swipe**: Dragging stopped immediately on release without inertial coasting, and `hoverTween` ("pin hovered project to screen") engaged immediately on `pointerup` / `pointermove`, jarring the swipe animation.
4. **Uniform all-card rotation**: Hover tilt rotated every card on the track instead of rotating only the hovered project card relative to the mouse position on that card.

### Agreed Design Decisions

1. **Per-Project Raycast Hover Detector (No Empty-Space Fallback)**:
   - Track non-touch pointer position (`lastPointerPos`) inside `.carousel-viewport`; clear on `pointerleave`.
   - Re-evaluate Three.js raycasting against `this.tiles` both on `pointermove` and on every `renderFrame()` while `lastPointerPos !== null` so cards auto-scrolling beneath a stationary pointer are detected accurately.
   - Remove the `?? this.getNearestTileToCenter()` fallback. Hovering empty space above/below cards or in gaps between cards sets `isHovered = false`, clears `hoveredTile`, allows auto-scroll to run/resume, and keeps cursor as `'grab'`.
   - Hovering an actual card mesh sets `isHovered = true`, `hoveredTile`, and cursor `'pointer'`.

2. **Swipe vs. Click & Double-Click Disambiguation (`6px` Threshold)**:
   - `CarouselGestureController` tracks displacement from `pointerdown` (`DRAG_CLICK_THRESHOLD_PX = 6`).
   - Movements `<= 6px` do not emit `onScrollDelta` (preventing click jitter from nudging the track or killing `hoverTween`), and allow `click` and double-click shockwaves normally.
   - Movements `> 6px` activate dragging, clear `lastClickTime = 0` (preventing swipe+tap accidental double-click bursts), and set `suppressNextClick = true` on `pointerup`/`pointercancel`, consumed once by `CarouselGLEngine.handleClick`.

3. **Inertial Swipe Coasting & Threshold-Gated Pin-to-Screen**:
   - `CarouselGestureController` tracks smoothed horizontal pointer velocity (EMA) and emits `onDragEnd(velocityPxPerSec)` (zeroed if pointer rested `> 80ms` before release).
   - `CarouselGLEngine` coasts after drag release (`isCoasting = true`, clamped to `±24.0` world units/sec, damped per frame with `SPRING_DAMPING = 0.92`, stopping below `SWIPE_STOP_VELOCITY = 0.04` world units/sec).
   - While dragging, coasting above `PIN_REENABLE_VELOCITY = 0.35` world units/sec, or snapping with remaining delta `> PIN_REENABLE_SNAP_DELTA = 0.25` world units, hover-stop and pin-to-screen (`hoverTween`) are disabled so the slide stays silky smooth.
   - Once coast velocity drops `<= 0.35` just before stopping, hover detection and pin-to-screen re-enable: if a card is under the cursor, residual coasting yields cleanly to `isHovered = true` + `hoverTween` safe-visibility settle; if empty space is under the cursor, coasting finishes to `0.04` and auto-scroll resumes.

4. **Per-Card Local UV Tilt**:
   - Omit container-wide `onHoverTilt` in `CarouselGLEngine`.
   - When hovering a card (`!isDragging` and hover enabled), compute local normalized coordinates from raycast hit UV:
     - `normX = (uv.x - 0.5) * 2` (`-1` left to `+1` right)
     - `normY = (uv.y - 0.5) * 2` (`-1` bottom to `+1` top)
     - `targetRotY = degToRad(normX * 7)`
     - `targetRotX = degToRad(-normY * 7)`
   - Smoothly interpolate **only** `this.hoveredTile.mesh.rotation` toward `(targetRotX, targetRotY)` (`1 - Math.exp(-12 * dt)`), while all other tiles smoothly interpolate back toward `(0, 0)`.

---

## 2. Architecture & File Scope

- `portfolio/src/engines/carousel/CarouselGestureController.ts`
- `portfolio/src/engines/carousel/__tests__/CarouselGestureController.test.ts`
- `portfolio/src/engines/carousel/index.ts`
- `portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
- `docs/plans/050-carousel-autoscroll-hover-layout.md`
- `docs/plans/051-carousel-hover-swipe-ux.md`
