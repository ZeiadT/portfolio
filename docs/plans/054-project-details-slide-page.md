# Project Details Slide-In Page — Implementation Plan

- **Plan ID**: `054`
- **Status**: Approved by direct user request ("bring back the legacy project details screen that slides from the screen side instead of a pop up")
- **Design System**: Atelier Mineral v2 (dual-mode OKLCH tokens, zero `#ff4421` / `#09090b`)
- **Governance**: Ponytail (`full`), Strict TDD, Zero Direct File Copying, Clean Architecture

---

## Goal Description

Replace the pop-up `ProjectDetailsModal` invocation in `main.ts` with a full-screen **`ProjectDetailsPage`** that slides horizontally from the right edge of the screen (`x: 100% -> 0%`) while the main portfolio stage slides left (`x: 0% -> -100%`), restoring exact `window.scrollY` on close.

Reuses all 6 existing Atelier Mineral v2 project sub-components (`ProjectHeader`, `ProjectMetrics`, `ProjectArchitecture`, `ProjectCodeScratchpad`, `ProjectGallery`, `ProjectFooter`) and restores the bottom **`← Previous Project` / `Next Project →`** switcher.

---

## Proposed Changes

### 1. New Component (`portfolio/src/components/projects/`)
- **`ProjectDetailsPage.ts`**:
  - Lifecycle: `mount(container, options?)`, `open(project)`, `close()`, `isOpen()`, `setTheme(mode)`, `destroy()`.
  - Synchronized GSAP `0.55s` `power3.inOut` horizontal slide against `mainStage` (`#app`), clearing inline `transform,x` on complete/kill, and jumping immediately under `prefers-reduced-motion: reduce`.
  - Captures `window.scrollY` and `document.body.style.overflow` on open; locks body scroll while open; restores both on close/destroy.
  - Keeps `#brand-bar` (`z-50`) accessible above the slide stage (`fixed inset-0 z-30 pt-[56px] lg:pt-[48px] bg-canvas overflow-y-auto`), allowing live theme toggles while reading any case study.
  - Re-renders in place (scrolls `stage.scrollTop = 0`) when clicking **Previous Project / Next Project**.
  - Dismisses on `Escape` unless `[data-gallery-lightbox]` is active.
  - Manages focus (`[data-project-title]` on open, restores prior focused element on close).
  - Full HTML escaping (`escapeHtml`) and `destroy()` teardown parity.
- **`__tests__/ProjectDetailsPage.test.ts`** *(TDD-first)*:
  - Covers initial hidden state, opening & slide attributes, all sub-sections + Prev/Next switcher rendering & wrapping, in-place switching, Escape key respecting active lightbox, scroll lock & restoration, live `setTheme()` preserving scrollTop, reduced-motion immediate transition, HTML escaping, and idempotent `destroy()` cleanup.

### 2. App Shell Wiring
- **`portfolio/index.html`**: Add `<div id="project-detail-stage" aria-hidden="true" class="fixed inset-0 z-30 bg-canvas overflow-y-auto overscroll-contain pt-[56px] lg:pt-[48px] hidden"></div>`.
- **`portfolio/src/main.ts`**: Swap `ProjectDetailsModal` instantiation/open/theme/destroy calls to `ProjectDetailsPage` passing `PROJECTS`, `mainStage: document.getElementById('app')`, and `initialTheme`.
- Leave `ProjectDetailsModal.ts` and its existing test suites untouched (smallest working diff, zero broken tests).

---

## Verification Plan
- Run `npm.cmd test` (verify new `ProjectDetailsPage.test.ts` + all 61 existing suites pass).
- Run `npm.cmd run build` (`tsc && vite build` exits `0`).
- Zero `#ff4421` / `#09090b` literals in `ProjectDetailsPage.ts`.
