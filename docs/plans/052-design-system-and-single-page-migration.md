# Atelier Mineral Design System & Single-Page Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

- **Status**: Proposed
- **Created**: 2026-12-20
- **Last Updated**: 2026-12-20

**Goal:** Migrate the entire portfolio from the dark-only oversaturated vermilion (`#ff4421`) prototype and unfinished multi-page shell into a Light-Mode-Primary + Dark-Mode single-page scrolling portfolio governed by the **Atelier Mineral Design System** (`docs/design-system.md`).

**Architecture:** Retires legacy multi-page contracts (`Skill*`, `Wall*`, `ContactPayload`, `ViewState`), `GlareNavEngine`, and the top nav tabs (`Home / About / Contact`). Introduces pure `StudioThemePalette` contracts in `src/domain/types.ts`, palette records in `src/data/studioPalettes.ts` (zero cross-engine coupling), and an isolated `ThemeController` (`src/engines/theme/`) orchestrated solely by `src/main.ts` alongside Tailwind CSS v4 `@theme inline` OKLCH tokens, then migrates every existing engine/component and mounts two new single-page completion sections (`SystemsCraftSection` and `EditorialFooterSection`) below the 3D carousel.

**Tech Stack:** Vanilla TypeScript 5.7+, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), Three.js 0.160+, GSAP 3.12+, Vitest 5 + happy-dom.

**Spec:** `docs/design-system.md`

## Global Constraints

- **Mandatory Pre-Execution Plan Updates (`AGENTS.md` Rule 1)**: Before editing any existing feature's source files in Tasks 1–9, the implementer MUST read that feature's original plan in `docs/plans/` (`001`, `007`, `009`, `011`, `013`, `014`, `017`, `028`, `042`, `044`, `047`, `048`, `049`, `050`, `051`) and append a concise `## Atelier Mineral v2 Migration Update` note documenting the token/radius/theme changes before writing code.
- **Strict TDD (`AGENTS.md` Rule 1)**: Every task MUST write failing tests first (verify RED), implement the minimal code to pass (verify GREEN), and verify clean teardown (`destroy()` leaves zero leaked listeners, intervals, timeouts, observers, or WebGL textures).
- **Component Isolation & Layer Boundaries (`AGENTS.md` Rule 3 & `docs/rules.md` §4)**: Engines consume `src/domain/` and `src/data/` only and NEVER import from sibling `src/engines/*` directories. Every engine and UI section MUST remain 100% self-contained (`mount(container: HTMLElement)`, `destroy()`, `resize?()`).
- **Zero Direct File Copying (`AGENTS.md` Rule 4)**: All TypeScript, CSS, and GLSL updates are authored from scratch.
- **Light Mode Primary**: Default `ThemeMode` is `'light'` (`<html lang="en" data-theme="light" class="antialiased">`). Dark Mode (`data-theme="dark"`) activates only when explicitly chosen and persisted (`zm-theme = 'dark'`).
- **60/30/10 & Polish Rules (`docs/design-system.md`)**:
  - Zero `#ff4421`, `0xff4421`, `#09090b`, `rgba(9, 9, 11`, `transition-all`, or `active:scale-95` anywhere in `portfolio/src/` or `portfolio/index.html`.
  - Press states use `active:scale-[0.96]` with explicit `transition-transform` or property-named `transition-[...]`.
  - Nested rounded surfaces (`padding ≤ 24px`) obey `R_outer = R_inner + padding` (`28px` modal → `16px` pad → `12px` panel → `6px` pad → `6px` control; `14px` avatar glow ring → `2px` inset → `12px` portrait; `24px` bento → `16px` pad → `8px` sub-card).
  - Raster images carry neutral `1px` inset outlines (`outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10`).
  - Interactive hit targets meet `44×44px` on mobile/touch and `≥ 40×40px` on desktop with non-overlapping hit boxes.

## Review Focus

1. **Storage-Restricted Environments (`localStorage` throws `SecurityError`)**: Visiting the site in private/sandboxed browsing where `localStorage.getItem` / `setItem` throws must never crash `ThemeController` or inline `<head>` bootstrap; it must fall back cleanly to in-memory `'light'` mode (tested in **Task 2**).
2. **Mid-Ascent Contrast & Inline GSAP Style Residue on `#brand-bar`**: Because landing `#brand-bar` (`#0F1319` Light / `#F1EFEB` Dark) and docked `--bg-nav` have opposite luminance, `buildBandToNavTimeline` MUST tween `brandBar` `backgroundColor` to `navBg` during `'ascent'` in lockstep with `flyingClone` color morph, and on `onComplete` MUST `clearProps: '...,backgroundColor'` so subsequent Light ↔ Dark toggles re-theme the docked header via CSS variables (tested in **Task 3**).
3. **Live Theme Switch Mid-Scroll on `CarouselGLEngine`**: Calling `carouselEngine.setTheme('dark' | 'light')` while scrolled or hovered must update `tile.material.uniforms.uTexture.value` across all 18 tiles from 6 shared per-project `CanvasTexture`s, dispose the 6 superseded textures, switch particle blending (`NormalBlending` light / `AdditiveBlending` dark), and preserve `scrollX` and `currentIndex` (tested in **Task 6**).
4. **Dangling / Unknown `projectId` in `SystemsCraftSection` Proof Chips**: Rendering a craft domain referencing a non-existent project ID must filter/ignore invalid IDs safely rather than invoking `onSelectProject` with `undefined` (tested in **Task 8**).
5. **Clipboard Rejection & Timer Disposal in Copy Controls**: `navigator.clipboard.writeText` rejecting or being `undefined` in `ProfileContact` and `EditorialFooterSection` must never emit unhandled promise rejections, and `destroy()` mid-animation must clear pending icon-reset `setTimeout` handles and live-clock `setInterval` handles (tested in **Task 4** & **Task 9**).

---

## File Structure & Decomposition Map

| Action | File Path | Single Responsibility |
| :--- | :--- | :--- |
| **Modify** | `portfolio/src/domain/types.ts` | Remove `Skill*`, `Wall*`, `ContactPayload`, `ViewState`; add `ThemeMode`, `DualThemeAccent`, `StudioThemePalette`, `CraftDomain`, `EngineeringPrinciple` |
| **Delete** | `portfolio/src/engines/glare/index.ts` | Remove obsolete multi-page glare wipe engine |
| **Modify** | `portfolio/src/data/projects.ts` | Add dual-mode sRGB-verified `accent: { light, dark }` per project (`docs/design-system.md` §2.3) |
| **Create** | `portfolio/src/data/studioPalettes.ts` | Data-layer `LIGHT_STUDIO_PALETTE`, `DARK_STUDIO_PALETTE`, and `resolveProjectAccent(project, mode)` (consumable by all engines without cross-engine coupling) |
| **Create** | `portfolio/src/data/craft.ts` & `__tests__/craft.test.ts` | Typed `CRAFT_DOMAINS` (4 disciplines with `verifiedProjectIds`) & `ENGINEERING_PRINCIPLES` (4 ledger items) + integrity tests |
| **Create** | `portfolio/src/engines/theme/ThemeController.ts`, `index.ts`, `__tests__/ThemeController.test.ts` | Isolated Light-primary theme engine (`data-theme` sync, safe storage, `subscribe`, `destroy`) orchestrated solely by `main.ts` |
| **Modify** | `portfolio/src/style.css` | Canonical Tailwind v4 `@custom-variant dark`, OKLCH `:root` / `[data-theme="dark"]` `--elevation-*` & `--syntax-*` tokens, `@theme inline` mappings, and frosted `#brand-bar` rules |
| **Modify** | `portfolio/src/engines/background/types.ts`, `asciiGrid.ts`, `index.ts` & `__tests__/asciiGrid.test.ts` | Dual-mode topographic elevation palettes (`LIGHT_TOPOGRAPHIC_TIERS`, `DARK_TOPOGRAPHIC_TIERS`), Signal Cobalt pointer surge, and `setTheme(mode)` |
| **Modify** | `portfolio/src/engines/band/navBar.ts`, `bandPhysics.ts`, `marqueeTrack.ts`, `wordmark.ts`, `transitionTimeline.ts`, `constants.ts`, `index.ts` & `__tests__/*.test.ts` | Remove `Home/About/Contact` tabs; add docked Cairo live indicator + Theme Toggle button; tween `brandBar` background during ascent and clear inline color props on dock |
| **Modify** | `portfolio/src/components/home/ProfileHeader.ts`, `ProfileLinks.ts`, `ProfileQuote.ts`, `ProfileContact.ts`, `ProfileAvatar.ts`, `ProfileEducation.ts`, `ProfileBio.ts`, `ProfileLightbox.ts` & `__tests__/*.test.ts` | Atelier Mineral tokens, concentric radii (`14px → 12px` avatar ring, `24px → 8px` education), layered `--shadow-card`, `outline-black/10 dark:outline-white/10`, primary Cobalt Resume CTA, `active:scale-[0.96]` |
| **Modify** | `portfolio/src/engines/globe/globeShaders.ts`, `geoMath.ts`, `types.ts`, `DotGlobeEngine.ts`, `__tests__/*.test.ts` & `ProfileGlobe.ts` | Decouple `sphereBaseColor` vs `dotBaseColor`, add `uLightMode` to backdrop & dot shaders (un-premultiplied Light halo + limb luminance), reduced-motion spin guard, and Signal Cobalt Egypt highlight |
| **Modify** | `portfolio/src/engines/card/CardSummonEngine.ts`, `EditorialCardFaceRenderer.ts`, `MythicCardFaceRenderer.ts`, `CardTextureGenerator.ts` & `__tests__/*.test.ts` | Replace `#ff4421` defaults with Signal Cobalt & Studio Brass tokens, remove `transition-all`, and apply dual-mode `--scrim-modal` backdrop |
| **Modify** | `portfolio/src/engines/carousel/ProjectCardTexture.ts`, `VermilionParticleBurst.ts`, `index.ts`, `ProjectsSection.ts` & `__tests__/*.test.ts` | Rounded-clipped dual-mode 2D card textures (6 shared across 18 tiles), `setTheme(mode)` `uTexture` hot-swap + disposal, `NormalBlending` Light particle burst + reduced-motion guard, `max-w-[85rem]` header |
| **Modify** | `portfolio/src/utils/codeTokenizer.ts` & `portfolio/src/components/projects/*.ts` & `__tests__/*.test.ts` | Dual-mode `--syntax-*` classes, `28px → 12px → 6px` concentric modal hierarchy, `bg-surface-2` code drawer, Signal Cobalt footer CTA, dual-mode SVG architecture nodes, and non-overlapping `44px` hit areas |
| **Create** | `portfolio/src/components/home/SystemsCraftSection.ts` & `__tests__/SystemsCraftSection.test.ts` | Zone 3 & 4: Asymmetric 12-col Systems & Craft Matrix (`p-4` / `8px` concentric) with live project proof triggers + 4-col Engineering Standards Ledger |
| **Create** | `portfolio/src/components/home/EditorialFooterSection.ts` & `__tests__/EditorialFooterSection.test.ts` | Zone 5: Closing Finale Monolith (`28px` radius, Cairo live clock, primary Cobalt email CTA, copy-email morph, resume, social colophon, back-to-top) |
| **Modify** | `portfolio/index.html`, `portfolio/src/main.ts`, `portfolio/src/__tests__/main-navigation.test.ts` | Light-default `<head>` bootstrap, `#hero-header` & `#enter-pill` Light-mode migration, `1360px` (`max-w-[85rem]`) 5-zone single-page mounts, and `ThemeController` orchestration |

---

### Task 1: Domain Contract Cleanup, Studio Palette Contracts, Dual-Mode Project Accents & Craft Data Layer

**Files:**
- Modify: `docs/plans/001-base-architecture.md`
- Modify: `portfolio/src/domain/types.ts`
- Delete: `portfolio/src/engines/glare/index.ts`
- Modify: `portfolio/src/data/projects.ts`
- Modify: `portfolio/src/data/__tests__/projects.test.ts`
- Create: `portfolio/src/data/studioPalettes.ts`
- Create: `portfolio/src/data/craft.ts`
- Create: `portfolio/src/data/__tests__/craft.test.ts`

**Interfaces:**
- Produces in `portfolio/src/domain/types.ts`:
  - `export type ThemeMode = 'light' | 'dark';`
  - `export interface DualThemeAccent { readonly light: string; readonly dark: string; }`
  - `export interface StudioThemePalette` (pure domain contract for Canvas/WebGL studio colors: `mode`, `canvasBg`, `navBg`, `surface1`, `surface2`, `inkPrimary`, `inkSecondary`, `inkMuted`, `bandSplashBg`, `bandSplashInk`, `accentSolid`, `accentText`, `particleHex`, `foilBrass`, `globe: { sphereBase: string; rimGlow: string; landDot: string; egyptDot: string; lightModeFactor: 0 | 1 }`, `cardPlate: { gradStart: string; gradEnd: string; outerBorder: string; innerHighlight: string; chipFill: string; chipBorder: string }`).
  - Extends `Project` with `accent?: DualThemeAccent;` (retaining `accentColor?: string` set to the Light Mode hex for fallback safety).
  - `export interface CraftDomain { readonly id: string; readonly index: string; readonly title: string; readonly thesis: string; readonly capabilities: ReadonlyArray<string>; readonly verifiedProjectIds: ReadonlyArray<string>; readonly colSpanDesktop: 5 | 7; }`
  - `export interface EngineeringPrinciple { readonly index: string; readonly title: string; readonly description: string; }`
  - Removes `ViewState`, `SkillItem`, `SkillCategory`, `WallItemType`, `WallItem`, and `ContactPayload`.
- Produces in `portfolio/src/data/studioPalettes.ts` (Data Layer — ensuring sibling engines under `src/engines/*` never import from each other per `docs/rules.md` §4):
  - `export const LIGHT_STUDIO_PALETTE: StudioThemePalette` (`docs/design-system.md` §2.2 & §6.2)
  - `export const DARK_STUDIO_PALETTE: StudioThemePalette`
  - `export function getStudioPalette(mode: ThemeMode): StudioThemePalette`
  - `export function resolveProjectAccent(project: Pick<Project, 'accent' | 'accentColor'>, mode: ThemeMode): string`
- Produces in `portfolio/src/data/craft.ts`:
  - `export const CRAFT_DOMAINS: ReadonlyArray<CraftDomain>` (4 items matching `docs/design-system.md` §7.1)
  - `export const ENGINEERING_PRINCIPLES: ReadonlyArray<EngineeringPrinciple>` (4 items matching `docs/design-system.md` §7.2)

- [ ] **Step 1: Append v2 migration note to `docs/plans/001-base-architecture.md`**
Document removal of `GlareNavEngine` and legacy multi-page contracts (`ViewState`, `Skill*`, `Wall*`, `ContactPayload`) in favor of single-page scrolling and `ThemeMode`.

- [ ] **Step 2: Write failing tests in `projects.test.ts` and `craft.test.ts`**
```typescript
// In portfolio/src/data/__tests__/projects.test.ts:
it('provides WCAG-calibrated dual-theme light and dark hex accents for every project', () => {
  const expected: Record<string, { light: string; dark: string }> = {
    dusk: { light: '#4247C0', dark: '#8B9BFE' },
    cargo: { light: '#046B96', dark: '#4DB7EE' },
    gusto: { light: '#9C4A16', dark: '#EF9256' },
    sportx: { light: '#19774F', dark: '#4FC68F' },
    elevated: { light: '#6B3AB2', dark: '#B392F6' },
    'wireless-mouse': { light: '#02717A', dark: '#39C3D0' },
  };
  for (const project of PROJECTS) {
    expect(project.accent).toEqual(expected[project.id]);
    expect(project.accentColor).toBe(expected[project.id].light);
  }
});

// In portfolio/src/data/__tests__/craft.test.ts:
it('defines 4 craft domains (7/5 + 5/7 grid) whose verifiedProjectIds all exist in PROJECTS', () => {
  expect(CRAFT_DOMAINS).toHaveLength(4);
  expect(CRAFT_DOMAINS.map((d) => d.colSpanDesktop)).toEqual([7, 5, 5, 7]);
  const validIds = new Set(PROJECTS.map((p) => p.id));
  for (const domain of CRAFT_DOMAINS) {
    expect(domain.capabilities.length).toBeGreaterThanOrEqual(4);
    for (const pid of domain.verifiedProjectIds) {
      expect(validIds.has(pid)).toBe(true);
    }
  }
  expect(ENGINEERING_PRINCIPLES).toHaveLength(4);
});
```

- [ ] **Step 3: Run data tests to verify RED**
Run: `npm --prefix portfolio test -- src/data/__tests__/`
Expected: FAIL (`project.accent` undefined and `@/data/craft` module missing).

- [ ] **Step 4: Update `types.ts`, `projects.ts`, create `craft.ts`, and delete `src/engines/glare/index.ts`**
Remove `GlareNavEngine` import/field temporarily or keep `main.ts` compiling cleanly if `main.ts` imported `@/engines/glare` (remove the dead `glareEngine` field/calls in `portfolio/src/main.ts` and `#glare-overlay` in `portfolio/index.html` in this same atomic step so `tsc` stays green after deleting `src/engines/glare/index.ts`).

- [ ] **Step 5: Run tests & typecheck to verify GREEN**
Run: `npm --prefix portfolio test -- src/data/__tests__/ ; npx --prefix portfolio tsc --noEmit`
Expected: PASS with 0 TypeScript errors.

- [ ] **Step 6: Commit**
```bash
git add docs/plans/001-base-architecture.md portfolio/index.html portfolio/src/main.ts portfolio/src/domain/types.ts portfolio/src/data/ portfolio/src/engines/glare/
git commit -m "refactor(domain): remove unused multi-page contracts and glare engine, add dual-theme accents and craft data"
```

---

### Task 2: `ThemeController` Engine & Tailwind v4 Atelier Mineral CSS Sheet

**Files:**
- Create: `portfolio/src/engines/theme/ThemeController.ts`
- Create: `portfolio/src/engines/theme/index.ts`
- Create: `portfolio/src/engines/theme/__tests__/ThemeController.test.ts`
- Modify: `portfolio/src/style.css`

**Interfaces:**
- Consumes: `ThemeMode`, `StudioThemePalette` from `@/domain/types`; `getStudioPalette` from `@/data/studioPalettes`.
- Produces in `portfolio/src/engines/theme/ThemeController.ts` (orchestrated exclusively by `src/main.ts`, never imported by sibling engines):
  - `export const THEME_STORAGE_KEY = 'zm-theme';`
  - `export class ThemeController`:
    - `constructor(options?: { root?: HTMLElement; storageKey?: string; defaultMode?: ThemeMode })`
    - `public init(): ThemeMode` (reads storage inside `try/catch`, defaults strictly to `'light'` when unset/invalid/throwing, sets `data-theme` attribute on `root` defaulting to `document.documentElement`)
    - `public getMode(): ThemeMode`
    - `public getPalette(): StudioThemePalette`
    - `public setMode(mode: ThemeMode): void` (no-op if unchanged; updates `data-theme`, writes storage inside `try/catch`, notifies subscribers)
    - `public toggle(): ThemeMode`
    - `public subscribe(listener: (mode: ThemeMode, palette: StudioThemePalette) => void): () => void`
    - `public destroy(): void` (clears subscriber set)

- [ ] **Step 1: Write failing tests in `ThemeController.test.ts`**
Cover:
1. `init()` defaults to `'light'` and sets `document.documentElement.getAttribute('data-theme') === 'light'` even when storage is empty or holds garbage (`'neon'`).
2. `init()` restores `'dark'` when `localStorage.getItem('zm-theme') === 'dark'`.
3. `toggle()` transitions `'light' → 'dark' → 'light'`, persists to `localStorage`, updates `getPalette()`, and invokes subscribers with `(mode, palette)`; calling `setMode` with current mode does not fire redundant notifications.
4. **Review Focus #1**: When `localStorage.getItem` and `setItem` throw `DOMException('SecurityError')`, `init()`, `setMode('dark')`, and `toggle()` succeed in memory without throwing.
5. Unsubscribe callback and `destroy()` remove listeners cleanly; `resolveProjectAccent` (from `@/data/studioPalettes`) picks `accent.light` / `accent.dark` with fallback to `accentColor` or `palette.accentSolid`.

- [ ] **Step 2: Run test to verify RED**
Run: `npm --prefix portfolio test -- src/engines/theme/__tests__/ThemeController.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `ThemeController.ts`, `index.ts`, and update `portfolio/src/style.css`**
Implement `ThemeController`. Replace `portfolio/src/style.css` with the canonical Tailwind v4 `@custom-variant dark`, `:root, [data-theme="light"]` and `[data-theme="dark"]` OKLCH variables (`--elevation-*`, `--syntax-*`, `--splash-oval-gradient`), and `@theme inline` block from `docs/design-system.md` §8 (mapping `--shadow-card: var(--elevation-card)`, etc. with zero cyclic self-references and `--radius-corner-*` so built-in Tailwind `rounded-*` utilities are never mutated). Update `#brand-bar[data-bar-mode="nav"]` in `style.css` to use `background-color: var(--bg-nav); box-shadow: var(--elevation-floating); border-bottom: 1px solid var(--border-subtle);` (`48px` desktop height, `56px` mobile height) and `::selection` to `background-color: var(--accent-subtle); color: var(--accent-text);`.

- [ ] **Step 4: Run test & build check to verify GREEN**
Run: `npm --prefix portfolio test -- src/engines/theme/__tests__/ThemeController.test.ts ; npm --prefix portfolio run build`
Expected: PASS and clean Tailwind v4 CSS compilation.

- [ ] **Step 5: Commit**
```bash
git add portfolio/src/engines/theme/ portfolio/src/style.css
git commit -m "feat(theme): add Light-primary ThemeController, studio palettes, and Tailwind v4 OKLCH token sheet"
```

---

### Task 3: Splash Curtain, Topographic ASCII Canvas, Elastic Band & Tab-Free Docked Header

**Files:**
- Modify: `docs/plans/007-topographic-contour-ascii-background.md`
- Modify: `docs/plans/011-band-to-nav-transition.md`
- Modify: `docs/plans/048-band-svg-drawables.md`
- Modify: `portfolio/src/engines/background/types.ts`
- Modify: `portfolio/src/engines/background/asciiGrid.ts`
- Modify: `portfolio/src/engines/background/index.ts`
- Modify: `portfolio/src/engines/background/__tests__/asciiGrid.test.ts`
- Modify: `portfolio/src/engines/band/constants.ts`
- Modify: `portfolio/src/engines/band/bandPhysics.ts`
- Modify: `portfolio/src/engines/band/marqueeTrack.ts`
- Modify: `portfolio/src/engines/band/wordmark.ts`
- Modify: `portfolio/src/engines/band/navBar.ts`
- Modify: `portfolio/src/engines/band/transitionTimeline.ts`
- Modify: `portfolio/src/engines/band/index.ts`
- Modify: `portfolio/src/engines/band/__tests__/bandPhysics.test.ts`
- Modify: `portfolio/src/engines/band/__tests__/wordmark.test.ts`
- Modify: `portfolio/src/engines/band/__tests__/navBar.test.ts`
- Modify: `portfolio/src/engines/band/__tests__/transitionTimeline.test.ts`
- Modify: `portfolio/src/engines/band/__tests__/engine.test.ts`

**Interfaces:**
- Consumes: `ThemeMode` from `@/domain/types`; `getStudioPalette` from `@/data/studioPalettes`.
- Produces:
  - `AsciiGrid.setTiers(tiers: ReadonlyArray<TopographicTier>): void` in `asciiGrid.ts` & `BackgroundCanvasEngine.setTheme(mode: ThemeMode): void` in `background/index.ts`:
    - `LIGHT_TOPOGRAPHIC_TIERS` (`baseOpacity: 0.28..0.82`, colors `[148,163,184] → [23,83,203] → [15,19,25]`) with Light pointer-surge RGB `[23, 83, 203]` on `#F9F7F3`.
    - `DARK_TOPOGRAPHIC_TIERS` (`baseOpacity: 0.18..0.74`, colors `[19,35,58] → [37,99,235] → [241,239,235]`) with Dark pointer-surge RGB `[119, 171, 247]` on `#0A0C11`.
  - `NAV_DIMENSIONS = { desktopHeight: 48, mobileHeight: 56, breakpointDesktop: 1024 } as const`.
  - `NavBarOptions`: `{ container: HTMLElement; initialTheme?: ThemeMode; onHomeClick?: () => void; onThemeToggle?: () => void }` (**removes** `initialTab`, `onNavClick`, `getSelectedTab`, `setSelectedTab`, and all `Home / About / Contact` `[data-nav-link]` anchors).
  - `NavBarController`:
    - Renders `[data-nav-anchor]` on the left (`text-ink-primary`, smooth-scrolls to top on default click when `onHomeClick` not overridden).
    - Renders `[data-nav-cluster]` on the right containing:
      1. Live Cairo availability chip (`[data-nav-status]`: pulsing `bg-signal-live` dot + `Cairo` + `tabular-nums` `Africa/Cairo` `HH:MM` clock updated once per `30s` and cleared in `destroy()`).
      2. Theme toggle button (`button[data-theme-toggle]`, `aria-label="Switch to dark mode"` / `"Switch to light mode"`, `w-11 h-11 lg:w-10 lg:h-10 rounded-full`, contextual Sun/Moon SVG cross-fade using `scale-[0.25] opacity-0 blur-[4px]` ↔ `scale-100 opacity-100 blur-0`, `active:scale-[0.96]`).
    - `public setTheme(mode: ThemeMode): void`
  - `ElasticBandEngine`: accepts `initialTheme?: ThemeMode` and `onThemeToggle?: () => void`, exposes `public setTheme(mode: ThemeMode): void` (updates `BandPhysicsEngine` ribbon & glyph colors + `NavBarController.setTheme`). `wordmark.ts` & `marqueeTrack.ts` replace hardcoded `text-[#0d0d0d]` with `text-[var(--ink-on-band)]` for splash items.
  - `BandToNavOptions` adds `{ bandSplashInk?: string; inkPrimary?: string; navBg?: string }`; `buildBandToNavTimeline` initializes `flyingClone` at `bandSplashInk`, morphs `flyingClone` to `inkPrimary` at `'fade'`, tweens `brandBar` `{ y: 0, height: v, backgroundColor: navBg }` during `'ascent'` so the wordmark never disappears against an un-transitioned ribbon, and calls `gsap.set(brandBar, { clearProps: 'transform,x,y,height,scale,backgroundColor' })` in `onComplete` (**Review Focus #2**).

- [ ] **Step 1: Append v2 migration notes to `docs/plans/007-*.md`, `011-*.md`, and `048-*.md`**

- [ ] **Step 2: Write failing tests in `bandPhysics.test.ts`, `wordmark.test.ts`, `navBar.test.ts`, `transitionTimeline.test.ts`, `engine.test.ts`, and `asciiGrid.test.ts`**
Assert:
1. `NavBarController` renders **zero** `[data-nav-link]` (`Home`, `About`, `Contact`) tabs.
2. `NavBarController` renders `[data-nav-status]` with `tabular-nums` Cairo time and `button[data-theme-toggle]` (`aria-label="Switch to dark mode"` in `'light'` mode, updating to `"Switch to light mode"` on `setTheme('dark')`), invokes `onThemeToggle` on click, and clears its clock interval on `destroy()`.
3. **Review Focus #2**: `buildBandToNavTimeline` tweens `brandBar` `backgroundColor` toward `navBg` mid-ascent and clears `brandBar.style.backgroundColor` to `''` on `onComplete` so CSS `[data-theme]` `--bg-nav` governs the docked bar.
4. `BandPhysicsEngine` uses `#0F1319` ribbon / `#F9F7F3` text in `'light'` mode and `#F1EFEB` ribbon / `#0A0C11` text in `'dark'` mode (never `#ff4421` or `#0d0d0d`), and `createWordmarkHtml(true)` uses `text-[var(--ink-on-band)]`.
5. `BackgroundCanvasEngine.setTheme('light' | 'dark')` updates `AsciiGrid` tier opacities/colors and pointer-surge RGB cleanly.

- [ ] **Step 3: Run band & background tests to verify RED**
Run: `npm --prefix portfolio test -- src/engines/band/ src/engines/background/`
Expected: FAIL.

- [ ] **Step 4: Implement updates across `src/engines/background/` and `src/engines/band/`**

- [ ] **Step 5: Run band & background tests to verify GREEN**
Run: `npm --prefix portfolio test -- src/engines/band/ src/engines/background/`
Expected: PASS across all suites.

- [ ] **Step 6: Commit**
```bash
git add docs/plans/007-topographic-contour-ascii-background.md docs/plans/011-band-to-nav-transition.md docs/plans/048-band-svg-drawables.md portfolio/src/engines/background/ portfolio/src/engines/band/
git commit -m "feat(band): remove top nav tabs, add docked theme toggle and light/dark ink-ribbon splash"
```

---

### Task 4: Home Editorial Bento Grid — Atelier Mineral Tokens, Concentric Radii & Layered Shadows

**Files:**
- Modify: `docs/plans/013-home-header-profile-section.md`
- Modify: `docs/plans/014-contact-copy-icon-morph.md`
- Modify: `docs/plans/017-card-animated-border.md`
- Modify: `docs/plans/042-bento-education-globe-resume.md`
- Modify: `portfolio/src/components/home/ProfileHeader.ts`
- Modify: `portfolio/src/components/home/ProfileLinks.ts`
- Modify: `portfolio/src/components/home/ProfileQuote.ts`
- Modify: `portfolio/src/components/home/ProfileContact.ts`
- Modify: `portfolio/src/components/home/ProfileAvatar.ts`
- Modify: `portfolio/src/components/home/ProfileEducation.ts`
- Modify: `portfolio/src/components/home/ProfileBio.ts`
- Modify: `portfolio/src/components/home/ProfileLightbox.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileHeader.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileLinks.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileQuote.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileContact.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileAvatar.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileEducation.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileBio.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileLightbox.test.ts`

**Interfaces:**
- Preserves existing constructor and `mount(container)` / `destroy()` signatures of all 8 Home Bento components while upgrading DOM tokens and geometry to `docs/design-system.md` §3–§5 & §7:
  - All outer Bento cards (`[data-bento-hero-left]`, `[data-bento-hero-right]`, `[data-bento-education]`, `[data-bento-summary]`): `rounded-[24px] bg-surface-1 shadow-card` (no `border-white/10`, no `#ff4421`).
  - Concentric nesting (`docs/design-system.md` §4.3):
    - `ProfileAvatar` (centered inside `[data-bento-hero-right]` `> 24px` from outer card corners): outer `[data-avatar-border-glow]` (`-inset-[2px]`) uses `rounded-[14px]`, `[data-avatar-border-track]` (`-inset-[1.5px]`) uses `rounded-[13.5px]`, and inner portrait stage uses `rounded-[12px]` (`12 + 2 = 14px` exact concentricity!), with `outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10` on the `<img>` and a subtle Cobalt-to-Brass (`#1753CB` → `#DEAF56`) conic border sweep.
    - `[data-bento-education]` uses `p-4` (`16px`) around `[data-education-item]` (`rounded-[8px] bg-surface-2`, `8 + 16 = 24px` concentric!).
  - `ProfileLinks`: `w-11 h-11 sm:w-10 sm:h-10 rounded-[8px] bg-surface-2 text-ink-secondary hover:bg-surface-3 hover:text-accent-text shadow-control active:scale-[0.96] transition-[background-color,color,box-shadow,transform] duration-150 ease-out` (replaces solid red `bg-[#ff4421]` boxes).
  - `ProfileContact`: Phone & Email copy keycaps use `min-h-[44px] sm:min-h-[40px] rounded-[12px] bg-surface-2 hover:bg-surface-3 text-ink-primary shadow-control active:scale-[0.96]`; copy→check morph uses exact contextual values (`scale-[0.25] opacity-0 blur-[4px]` ↔ `scale-100 opacity-100 blur-0`, `text-accent-text`); `View Resume` (`[data-contact-resume]`) becomes the Hero's sole 10%-budget primary CTA (`bg-accent-solid hover:bg-accent-hover text-white rounded-[12px] pl-4 pr-3.5 min-h-[44px] sm:min-h-[40px] active:scale-[0.96]`).
  - `ProfileBio` (`[data-bento-summary]`): renders `max-w-[65ch] text-pretty text-ink-secondary`, quiet `text-ink-muted` `SUMMARY` kicker (no red heading), and renders `data.pillars` at the bottom divider if present.
  - `ProfileLightbox`: `rounded-[28px] bg-surface-1 shadow-modal` over `bg-[var(--scrim-modal)]`, `44×44px` close button, neutral `1px` inset image outline.

- [ ] **Step 1: Append v2 migration notes to `docs/plans/013-*.md`, `014-*.md`, `017-*.md`, and `042-*.md`**

- [ ] **Step 2: Update & add failing assertions in `src/components/home/__tests__/Profile*.test.ts`**
Assert:
1. Zero `#ff4421`, `transition-all`, or `active:scale-95` classes anywhere in mounted HTML across all 8 components.
2. Concentric radii: outer Bento cards carry `rounded-[24px]`, avatar glow/track/stage carry `rounded-[14px]` / `rounded-[13.5px]` / `rounded-[12px]`, `[data-education-item]` carries `rounded-[8px]` inside `p-4`, `ProfileLinks` buttons carry `rounded-[8px]` with `w-11 h-11 sm:w-10 sm:h-10` hit targets, and `<img>` tags carry `outline-black/10` and `dark:outline-white/10`.
3. `[data-contact-resume]` carries primary CTA `bg-accent-solid` while phone/email keycaps carry `bg-surface-2`.
4. **Review Focus #5**: Clicking phone/email copy when `navigator.clipboard` is undefined or rejects does not throw, and calling `destroy()` immediately after click clears pending `1500ms` reset timers cleanly.

- [ ] **Step 3: Run Home Profile tests to verify RED**
Run: `npm --prefix portfolio test -- src/components/home/__tests__/Profile`
Expected: FAIL.

- [ ] **Step 4: Implement Atelier Mineral updates across the 8 `Profile*.ts` components**

- [ ] **Step 5: Run Home Profile tests to verify GREEN**
Run: `npm --prefix portfolio test -- src/components/home/__tests__/Profile`
Expected: PASS across all 8 component test suites.

- [ ] **Step 6: Commit**
```bash
git add docs/plans/013-home-header-profile-section.md docs/plans/014-contact-copy-icon-morph.md docs/plans/017-card-animated-border.md docs/plans/042-bento-education-globe-resume.md portfolio/src/components/home/
git commit -m "feat(home): migrate Bento profile components to Atelier Mineral tokens and concentric radii"
```

---

### Task 5: Three.js Studio Dot Globe & 3D Collectible Card Dual-Theme Migration

**Files:**
- Modify: `docs/plans/028-card-luxury-engraving-redesign.md`
- Modify: `docs/plans/049-dot-globe-egypt-coloring.md`
- Modify: `portfolio/src/engines/globe/types.ts`
- Modify: `portfolio/src/engines/globe/geoMath.ts`
- Modify: `portfolio/src/engines/globe/globeShaders.ts`
- Modify: `portfolio/src/engines/globe/DotGlobeEngine.ts`
- Modify: `portfolio/src/engines/globe/__tests__/DotGlobeEngine.test.ts`
- Modify: `portfolio/src/engines/globe/__tests__/geoMath.test.ts`
- Modify: `portfolio/src/engines/globe/__tests__/worldLandData.test.ts`
- Modify: `portfolio/src/components/home/ProfileGlobe.ts`
- Modify: `portfolio/src/components/home/ProfileBio.ts`
- Modify: `portfolio/src/components/home/ProfileHeader.ts`
- Modify: `portfolio/src/components/home/__tests__/ProfileGlobe.test.ts`
- Modify: `portfolio/src/engines/card/CardSummonEngine.ts`
- Modify: `portfolio/src/engines/card/renderers/EditorialCardFaceRenderer.ts`
- Modify: `portfolio/src/engines/card/renderers/MythicCardFaceRenderer.ts`
- Modify: `portfolio/src/engines/card/three/CardTextureGenerator.ts`
- Modify: `portfolio/src/engines/card/__tests__/CardSummonEngine.test.ts`
- Modify: `portfolio/src/engines/card/renderers/__tests__/EditorialCardFaceRenderer.test.ts`
- Modify: `portfolio/src/engines/card/renderers/__tests__/MythicCardFaceRenderer.test.ts`
- Modify: `portfolio/src/engines/card/three/__tests__/CardTextureGenerator.test.ts`

**Interfaces:**
- Consumes: `ThemeMode` from `@/domain/types`; `getStudioPalette` from `@/data/studioPalettes`.
- Produces on `DotGlobeEngine` & `globeShaders.ts`:
  - `DEFAULT_ACCENT_HEX = '#1753CB'` in `geoMath.ts` (replaces `'#ff4421'`; updates `worldLandData.test.ts`).
  - Decouples `sphereBaseColor?: string | GlobeRgb` (`#EEF1F6` light / `#141923` dark) from `baseColor` (land dot base `#7A8394` light / `#687282` dark) in `DotGlobeEngineOptions` and `DotGlobeEngine`.
  - Adds `uniform float uLightMode;` to **both** `GLOBE_BACKDROP_FRAG` and `GLOBE_DOTS_VERT`:
    ```glsl
    // In GLOBE_BACKDROP_FRAG (prevents non-premultiplied alpha gray soot halo in Light Mode):
    float lm = clamp(uLightMode, 0.0, 1.0);
    vec3 darkSphere = uBaseColor * (pow(nz, 0.4) * 0.25 + 0.08) + pow(1.0 - nz, 4.0) * uGlowColor * 1.4;
    vec3 lightSphere = mix(uGlowColor, uBaseColor, pow(nz, 0.35)) - pow(1.0 - nz, 3.0) * 0.03;
    vec3 sphereColor = mix(darkSphere, lightSphere, lm);
    vec3 haloRgb = mix(uGlowColor * halo, uGlowColor, lm);
    float haloAlpha = halo * mix(1.0, 0.35, lm);
    vec3 color = mix(haloRgb, sphereColor, edgeMask);
    float alpha = max(edgeMask * 0.94, haloAlpha) * uOpacity;

    // In GLOBE_DOTS_VERT (prevents horizon limb dots turning near-black on porcelain sphere):
    float darkBaseShade = mix(0.35, 0.9 + 0.2 * uDiffuse, brightnessFactor);
    float lightBaseShade = mix(0.84, 1.0, brightnessFactor);
    float baseShade = mix(darkBaseShade, lightBaseShade, clamp(uLightMode, 0.0, 1.0));
    ```
  - `DotGlobeEngine` checks `window.matchMedia?.('(prefers-reduced-motion: reduce)').matches` to pause automatic `phi` rotation while preserving static render and drag (`docs/design-system.md` §6.1).
  - `DotGlobeEngine.setStudioTheme(mode: ThemeMode): void` updates `uBaseColor` (`sphereBase`), `uGlowColor` (`rimGlow`), `uLightMode` (`lightModeFactor`), `dotBaseColor` (`landDot`), and Egypt region rule (`egyptDot`: `#1753CB` light / `#77ABF7` dark) in-place without recreating WebGL context.
  - Complete theme propagation chain: `ProfileHeader.setTheme(mode)` → `ProfileBio.setTheme(mode)` → `ProfileGlobeComponent.setTheme(mode)` → `DotGlobeEngine.setStudioTheme(mode)`. `ProfileGlobeComponent` uses `rounded-[24px] bg-surface-1 shadow-card`, removes the `#ff4421/15` blur blob, and styles Egypt text highlight in `text-accent-text`.
- Produces on `CardSummonEngine` & renderers:
  - Replaces default `primaryColor` `'#ff4421'` with `'#1753CB'` (Signal Cobalt) and `accentColor` with `'#DEAF56'` (Studio Brass) over `var(--scrim-modal)`.
  - Replaces `transition-all` in `EditorialCardFaceRenderer.ts:98` (`transition-[width] duration-700`) and `MythicCardFaceRenderer.ts:162,175,188` (`transition-[box-shadow,border-color] duration-300`).

- [ ] **Step 1: Append v2 migration notes to `docs/plans/028-*.md` and `049-*.md`**

- [ ] **Step 2: Write failing tests in `geoMath.test.ts`, `worldLandData.test.ts`, `DotGlobeEngine.test.ts`, `ProfileGlobe.test.ts`, `CardSummonEngine.test.ts`, `CardTextureGenerator.test.ts`, and face renderer tests**
Assert:
1. `DEFAULT_ACCENT_HEX` and `createEgyptColorRule().color` equal `'#1753CB'`.
2. `DotGlobeEngine` decouples `sphereBaseColor` (`#EEF1F6`) from `dotBaseColor` (`#7A8394`), updates `uLightMode` (`1` light / `0` dark) on both materials via `setStudioTheme`, and skips auto-rotation increments when `prefers-reduced-motion: reduce` matches.
3. `ProfileHeader.setTheme('dark')` forwards through `ProfileBio.setTheme('dark')` to `ProfileGlobeComponent` / `DotGlobeEngine`, and `ProfileGlobeComponent` contains zero `#ff4421`.
4. `CardSummonEngine`, `CardTextureGenerator`, `EditorialCardFaceRenderer`, and `MythicCardFaceRenderer` default to `#1753CB` and contain zero `#ff4421` or `transition-all`.

- [ ] **Step 3: Run globe & card tests to verify RED**
Run: `npm --prefix portfolio test -- src/engines/globe/ src/components/home/__tests__/ProfileGlobe.test.ts src/engines/card/`
Expected: FAIL.

- [ ] **Step 4: Implement shader, `DotGlobeEngine`, `ProfileHeader`/`ProfileBio`/`ProfileGlobe`, and `CardSummonEngine`/renderer updates**

- [ ] **Step 5: Run globe & card tests to verify GREEN**
Run: `npm --prefix portfolio test -- src/engines/globe/ src/components/home/__tests__/ProfileGlobe.test.ts src/engines/card/`
Expected: PASS.

- [ ] **Step 6: Commit**
```bash
git add docs/plans/028-card-luxury-engraving-redesign.md docs/plans/049-dot-globe-egypt-coloring.md portfolio/src/engines/globe/ portfolio/src/components/home/ProfileGlobe.ts portfolio/src/components/home/ProfileBio.ts portfolio/src/components/home/ProfileHeader.ts portfolio/src/components/home/__tests__/ProfileGlobe.test.ts portfolio/src/engines/card/
git commit -m "feat(webgl): add Light-mode porcelain studio globe shader and Cobalt/Brass card summon tokens"
```

---

### Task 6: Selected Works 3D WebGL Carousel & `ProjectCardTexture` Dual-Theme Migration

**Files:**
- Modify: `docs/plans/044-projects-3d-carousel-engine.md`
- Modify: `docs/plans/050-carousel-autoscroll-hover-layout.md`
- Modify: `docs/plans/051-carousel-hover-swipe-ux.md`
- Modify: `portfolio/src/engines/carousel/ProjectCardTexture.ts`
- Modify: `portfolio/src/engines/carousel/VermilionParticleBurst.ts`
- Modify: `portfolio/src/engines/carousel/index.ts`
- Modify: `portfolio/src/components/home/ProjectsSection.ts`
- Modify: `portfolio/src/engines/carousel/__tests__/ProjectCardTexture.test.ts`
- Modify: `portfolio/src/engines/carousel/__tests__/VermilionParticleBurst.test.ts`
- Modify: `portfolio/src/engines/carousel/__tests__/CarouselGLEngine.test.ts`
- Modify: `portfolio/src/components/home/__tests__/ProjectsSection.test.ts`

**Interfaces:**
- Consumes: `ThemeMode` from `@/domain/types`; `getStudioPalette`, `resolveProjectAccent` from `@/data/studioPalettes`.
- Produces:
  - `ProjectCardTexture`: backwards-compatible constructor `constructor(project: Project, widthOrOptions: number | { width?: number; height?: number; theme?: ThemeMode } = 1280, height?: number)` (defaults to `theme: 'light'`, preserving existing positional `(project, 1280, 720)` calls). Clips the canvas plate to `drawRoundedRect(ctx, 0, 0, w, h, cardRadius)` via `ctx.clip()` so zero sharp corners bleed outside the `1px` perimeter in Light Mode; draws porcelain card plate (`#FFFFFF → #F3F4F7`, `#0F1319` title, `#4A525C` description, `#F1EFEB` tag pills, `resolveProjectAccent(project, 'light')` wash) in `'light'` mode, and mineral slate plate (`#141820 → #0E1117`, `#F1EFEB` title, `#ABB2BB` description, `#1B1F26` tag pills, `resolveProjectAccent(project, 'dark')` wash) in `'dark'` mode.
  - `VermilionParticleBurst` (exported alongside alias `AccentParticleBurst`, `DEFAULT_PARTICLE_HEX = 0x1753cb`): adds `public setThemeStyle(hex: number, mode: ThemeMode): void` updating `material.color` AND switching `material.blending = mode === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending` (`material.needsUpdate = true`) so Signal Cobalt particles stay crisp against Light Mode `#F9F7F3` / `#FFFFFF`.
  - `CarouselGLEngine`:
    - `CarouselGLEngineOptions` adds `theme?: ThemeMode` (default `'light'`).
    - Adds `public getScrollX(): number`, `public getTheme(): ThemeMode`, and `public setTheme(mode: ThemeMode): void`.
    - `initTrack()` allocates **6 shared `ProjectCardTexture`s** (one per project, referenced across its 3 replica tiles). `setTheme(mode)` generates 6 new `ProjectCardTexture`s, assigns `tile.material.uniforms.uTexture.value = newTex`, `tile.texture = newTex`, and `tile.cardTexture = newCardTex` across all 18 tiles, calls `oldCardTex.dispose()` on the 6 superseded textures (**Review Focus #3**), updates particle burst via `setThemeStyle(palette.particleHex, mode)`, and preserves `scrollX`, `targetScrollX`, `currentIndex`, and `hoveredTile`.
    - `triggerShockwave` early-returns without spawning particles when `this.prefersReducedMotion === true` (`docs/design-system.md` §6.1).
  - `ProjectsSection`:
    - Aligns `[data-testid="projects-header-wrapper"]` to the Swiss 12-column container (`w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8`) while `[data-testid="carousel-viewport"]` remains `100vw` edge-to-edge.
    - Exposes `public setTheme(mode: ThemeMode): void` forwarding to `carouselEngine?.setTheme(mode)`.
    - Replaces `#ff4421` badge/chips/buttons with Atelier Mineral tokens (`text-ink-muted` `SELECTED WORKS` kicker with `bg-accent-solid` `6px` dot, `bg-accent-subtle text-accent-text` `CASE STUDY ↗` chip, `w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-surface-1 shadow-control hover:shadow-control-hover text-ink-primary active:scale-[0.96]` Prev/Next buttons, `tabular-nums` counter, zero `transition-all`).

- [ ] **Step 1: Append v2 migration notes to `docs/plans/044-*.md`, `050-*.md`, and `051-*.md`**

- [ ] **Step 2: Write failing tests in `ProjectCardTexture.test.ts`, `VermilionParticleBurst.test.ts`, `CarouselGLEngine.test.ts`, and `ProjectsSection.test.ts`**
Assert:
1. `ProjectCardTexture` supports both `(project, 1280, 720)` and `(project, { theme: 'dark' })`, clips to a rounded rect, defaults to `'light'` porcelain palette (`#FFFFFF` / `#0F1319`), and renders `'dark'` mineral palette (`#141820` / `#F1EFEB`) when `theme: 'dark'`.
2. `DEFAULT_PARTICLE_HEX` is `0x1753cb`, and `setThemeStyle(0x1753cb, 'light')` sets `THREE.NormalBlending` while `setThemeStyle(0x77abf7, 'dark')` sets `THREE.AdditiveBlending`.
3. **Review Focus #3**: `carouselEngine.setTheme('dark')` after scrolling to index `2` keeps `getSelectedIndex() === 2` and `getScrollX()` unchanged, updates `tile.material.uniforms.uTexture.value` across all 18 tiles, disposes the 6 superseded shared `ProjectCardTexture` instances, and skips particle shockwaves when `prefers-reduced-motion: reduce` is active.
4. `ProjectsSection` header wrapper carries `max-w-[85rem]`, contains zero `#ff4421`, `transition-all`, or `active:scale-95`, and forwards `setTheme('dark')` to its engine.

- [ ] **Step 3: Run carousel & projects section tests to verify RED**
Run: `npm --prefix portfolio test -- src/engines/carousel/ src/components/home/__tests__/ProjectsSection.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement dual-theme updates in `ProjectCardTexture.ts`, `VermilionParticleBurst.ts`, `carousel/index.ts`, and `ProjectsSection.ts`**

- [ ] **Step 5: Run carousel & projects section tests to verify GREEN**
Run: `npm --prefix portfolio test -- src/engines/carousel/ src/components/home/__tests__/ProjectsSection.test.ts`
Expected: PASS across all carousel unit tests.

- [ ] **Step 6: Commit**
```bash
git add docs/plans/044-projects-3d-carousel-engine.md docs/plans/050-carousel-autoscroll-hover-layout.md docs/plans/051-carousel-hover-swipe-ux.md portfolio/src/engines/carousel/ portfolio/src/components/home/ProjectsSection.ts portfolio/src/components/home/__tests__/ProjectsSection.test.ts
git commit -m "feat(carousel): add Light-primary porcelain 3D card textures and live theme hot-swapping"
```

---

### Task 7: `ProjectDetailsModal` Case-Study Sheet & Syntax Tokenizer Light/Dark Migration

**Files:**
- Modify: `docs/plans/047-project-details-deep-dive.md`
- Modify: `portfolio/src/utils/codeTokenizer.ts`
- Modify: `portfolio/src/utils/__tests__/codeTokenizer.test.ts`
- Modify: `portfolio/src/components/projects/ProjectDetailsModal.ts`
- Modify: `portfolio/src/components/projects/ProjectHeader.ts`
- Modify: `portfolio/src/components/projects/ProjectArchitecture.ts`
- Modify: `portfolio/src/components/projects/ProjectMetrics.ts`
- Modify: `portfolio/src/components/projects/ProjectCodeScratchpad.ts`
- Modify: `portfolio/src/components/projects/ProjectGallery.ts`
- Modify: `portfolio/src/components/projects/ProjectFooter.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectDetailsModal.test.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectHeader.test.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectArchitecture.test.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectMetrics.test.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectCodeScratchpad.test.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectGallery.test.ts`
- Modify: `portfolio/src/components/projects/__tests__/ProjectFooter.test.ts`

**Interfaces:**
- Consumes: `ThemeMode` from `@/domain/types`; `resolveProjectAccent` from `@/data/studioPalettes`; `--syntax-*` CSS variables from `style.css`.
- Produces:
  - `tokenizeCode(code, language)` emits `text-[var(--syntax-comment)]`, `text-[var(--syntax-string)]`, `text-[var(--syntax-annotation)]`, `text-[var(--syntax-keyword)]`, `text-[var(--syntax-type)]` instead of dark-only `text-amber-400` / `text-emerald-400` / `text-sky-400`.
  - `ProjectDetailsModal`:
    - Constructor `constructor(options?: { initialTheme?: ThemeMode })` (default `'light'`, zero implicit `document.documentElement` reads) + `public setTheme(mode: ThemeMode): void` (re-renders active project accent & SVG architecture graph if currently open).
    - Sheet container: `rounded-t-[28px] sm:rounded-[28px] bg-surface-1 shadow-modal` over `bg-[var(--scrim-modal)]`; content body uses `p-4` (`16px`) around flush inner sections (`12px + 16px = 28px` concentric across breakpoints).
  - Concentric & WCAG-compliant child surfaces (`docs/design-system.md` §4.3):
    - `ProjectArchitecture.render(graph?: ArchitectureGraph | null, highlights?: string[], accentColor: string = '#1753CB'): HTMLElement`: uses `rounded-[12px] bg-surface-2`, SVG nodes with `fill="var(--bg-surface-1)" stroke="var(--border-strong)"`, label `fill="var(--ink-primary)"`, and active node highlight `accentColor` (`resolveProjectAccent(project, this.themeMode)` passed from `ProjectDetailsModal`).
    - `ProjectMetrics` cards: `rounded-[12px] bg-surface-2`, `tabular-nums` values, zero `transition-all`.
    - `ProjectCodeScratchpad`: `rounded-[12px] bg-surface-2` (replaces hardcoded `bg-black/40` on code drawer body so Light Mode `--syntax-*` tokens retain `≥ 4.82:1` contrast; replaces `text-*-400` language badges and `text-emerald-400` copied text with `bg-surface-1 text-ink-secondary shadow-control` and `text-signal-live`). Header toolbar uses `pl-3.5 pr-1.5 py-1.5` (`6px` right/vertical inset around `rounded-[6px]` action buttons = `6 + 6 = 12px` concentric) and `gap-4` (`16px`) between `Copy` and `Toggle` controls so their `44×44px` (`after:size-11 sm:after:size-10`) touch areas never collide.
    - `ProjectGallery`: removes extra outer `p-6 sm:p-8` double-indentation so gallery thumbnails (`rounded-[12px] bg-surface-2`) align flush inside the modal's `p-4` grid; thumbnails & lightbox image carry `outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10`; Prev/Next/Close buttons use `w-11 h-11 sm:w-10 sm:h-10 rounded-full active:scale-[0.96]`.
    - `ProjectHeader` & `ProjectFooter`: replace `text-emerald-400` / `bg-emerald-400` / `text-amber-400` status pills with `text-signal-live` / `bg-signal-live` and `text-foil-brass`; `ProjectFooter` primary CTA button uses `bg-accent-solid hover:bg-accent-hover text-white rounded-[12px] min-h-[44px] active:scale-[0.96]` (guaranteeing `6.70:1` Light and `5.43:1` Dark contrast instead of placing white text over high-lightness `accent.dark`).

- [ ] **Step 1: Append v2 migration note to `docs/plans/047-project-details-deep-dive.md`**

- [ ] **Step 2: Write failing tests in `codeTokenizer.test.ts` and `src/components/projects/__tests__/*.test.ts`**
Assert:
1. `tokenizeCode` outputs `var(--syntax-keyword)` / `var(--syntax-string)` / `var(--syntax-type)` / `var(--syntax-annotation)` / `var(--syntax-comment)` spans.
2. Zero `#ff4421`, `bg-black/40`, `text-emerald-400`, `text-amber-400`, `transition-all`, or `active:scale-95` across all `Project*.ts` components.
3. Concentric radii & hit boxes: modal sheet has `sm:rounded-[28px]` with `p-4` body, inner panels (`ProjectArchitecture`, `ProjectMetrics`, `ProjectCodeScratchpad`, `ProjectGallery` items) have `rounded-[12px]`, scratchpad toolbar buttons have `rounded-[6px]` separated by `gap-4`, and gallery images carry `outline-black/10` + `dark:outline-white/10`.
4. `ProjectDetailsModal` passes `project.accent.light` (`#4247C0` for Dusk) in `'light'` mode and updates to `project.accent.dark` (`#8B9BFE`) when `modal.setTheme('dark')` is called while open; `ProjectFooter` primary CTA uses `bg-accent-solid text-white`.

- [ ] **Step 3: Run tokenizer & project modal tests to verify RED**
Run: `npm --prefix portfolio test -- src/utils/__tests__/codeTokenizer.test.ts src/components/projects/`
Expected: FAIL.

- [ ] **Step 4: Implement updates in `codeTokenizer.ts` and `src/components/projects/*.ts`**

- [ ] **Step 5: Run tokenizer & project modal tests to verify GREEN**
Run: `npm --prefix portfolio test -- src/utils/__tests__/codeTokenizer.test.ts src/components/projects/`
Expected: PASS (including `ProjectDetailsModal.stress.test.ts`).

- [ ] **Step 6: Commit**
```bash
git add docs/plans/047-project-details-deep-dive.md portfolio/src/utils/ portfolio/src/components/projects/
git commit -m "feat(projects): migrate case-study modal and syntax tokenizer to dual-mode Atelier Mineral tokens"
```

---

### Task 8: Zone 3 & 4 — `SystemsCraftSection` & Engineering Standards Ledger

**Files:**
- Create: `portfolio/src/components/home/SystemsCraftSection.ts`
- Create: `portfolio/src/components/home/__tests__/SystemsCraftSection.test.ts`

**Interfaces:**
- Consumes: `Engine`, `CraftDomain`, `EngineeringPrinciple`, `ProjectDetails` from `@/domain/types`.
- Produces in `portfolio/src/components/home/SystemsCraftSection.ts`:
  ```typescript
  export interface SystemsCraftSectionOptions {
    domains?: ReadonlyArray<CraftDomain>;
    principles?: ReadonlyArray<EngineeringPrinciple>;
    projects?: ReadonlyArray<ProjectDetails>;
    onSelectProject?: (project: ProjectDetails) => void;
  }

  export class SystemsCraftSection implements Engine {
    public readonly id = 'systems-craft';
    constructor(options?: SystemsCraftSectionOptions);
    public mount(container: HTMLElement): void;
    public destroy(): void;
  }
  ```
- Visual & Behavioral Spec (`docs/design-system.md` §7.1–§7.2):
  - Max-width `1360px` (`w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-22`).
  - Section Header: `ENGINEERING ARCHITECTURE` monospace kicker (`text-ink-muted`) + `h2` `"Systems & Technical Craft"` (`text-ink-primary text-balance`).
  - 12-column grid (`grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6`): renders each `CraftDomain` in a `rounded-[24px] bg-surface-1 p-4 shadow-card` module (`lg:col-span-7` or `lg:col-span-5`) with:
    - Monospace `tabular-nums` index (`01`–`04`) + domain title + architectural thesis (`text-pretty text-ink-secondary`).
    - Capability chips inside concentric `rounded-[8px] bg-surface-2 px-2.5 py-1 text-xs font-mono text-ink-primary` wells (`8 + 16 = 24px` concentric across all breakpoints).
    - Bottom divider (`border-t border-border-subtle pt-3`) with `Verified in:` proof buttons (`button[data-proof-project="<id>"]`, `min-h-[44px] sm:min-h-[40px] rounded-[8px] bg-accent-subtle text-accent-text pl-3 pr-2.5 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ease-out`) for every `verifiedProjectIds` entry that matches an existing record in `projects` (**Review Focus #4**: unknown IDs are omitted cleanly).
  - Below the 4 modules: renders the 4-column **Engineering Standards Ledger** (`[data-standards-ledger]`, `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-border-subtle pt-8 gap-6`) with `tabular-nums` indices (`01`–`04`), uppercase monospace titles, and concise descriptions.

- [ ] **Step 1: Write failing tests in `SystemsCraftSection.test.ts`**
Cover:
1. Mounts 4 craft domain modules (`[data-craft-domain]`) with `rounded-[24px]` + `p-4` outer cards and `rounded-[8px]` concentric capability chips, plus the 4-item `[data-standards-ledger]`.
2. Clicking `[data-proof-project="cargo"]` invokes `onSelectProject` with the exact `Cargo` `ProjectDetails` object; keyboard `Enter`/`Space` works natively via `<button type="button">`.
3. **Review Focus #4**: Passing a domain with `verifiedProjectIds: ['non-existent-id', 'dusk']` renders only the `'dusk'` proof button and never invokes `onSelectProject` with `undefined`; empty `domains: []` and `principles: []` mount gracefully without throwing.
4. `destroy()` removes all click listeners, detaches the section root from `container`, and makes double-`destroy()` a safe no-op.

- [ ] **Step 2: Run test to verify RED**
Run: `npm --prefix portfolio test -- src/components/home/__tests__/SystemsCraftSection.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `SystemsCraftSection.ts`**

- [ ] **Step 4: Run test to verify GREEN**
Run: `npm --prefix portfolio test -- src/components/home/__tests__/SystemsCraftSection.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add portfolio/src/components/home/SystemsCraftSection.ts portfolio/src/components/home/__tests__/SystemsCraftSection.test.ts
git commit -m "feat(home): add SystemsCraftSection architecture matrix and standards ledger"
```

---

### Task 9: Zone 5 — `EditorialFooterSection` & Full 5-Zone Single-Page Shell Wiring

**Files:**
- Modify: `docs/plans/009-dimmed-oval-and-enter-pill.md`
- Create: `portfolio/src/components/home/EditorialFooterSection.ts`
- Create: `portfolio/src/components/home/__tests__/EditorialFooterSection.test.ts`
- Modify: `portfolio/index.html`
- Modify: `portfolio/src/main.ts`
- Modify: `portfolio/src/__tests__/main-navigation.test.ts`

**Interfaces:**
- Consumes: `Engine`, `ProfileData` from `@/domain/types`, `ThemeController` from `@/engines/theme`, `CRAFT_DOMAINS`, `ENGINEERING_PRINCIPLES` from `@/data/craft`, `SystemsCraftSection`, `EditorialFooterSection`.
- Produces in `portfolio/src/components/home/EditorialFooterSection.ts`:
  ```typescript
  export interface EditorialFooterSectionOptions {
    profile: ProfileData;
    onScrollTop?: () => void;
  }

  export class EditorialFooterSection implements Engine {
    public readonly id = 'editorial-footer';
    constructor(options: EditorialFooterSectionOptions);
    public mount(container: HTMLElement): void;
    public destroy(): void;
  }
  ```
- Visual & Behavioral Spec (`docs/design-system.md` §7.3):
  - Outer wrapper: `w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16`.
  - Finale Monolith (`rounded-[28px] bg-surface-1 p-7 sm:p-10 lg:p-12 shadow-card`, `padding > 24px` independent surface threshold):
    - Telemetry badge: pulsing `bg-signal-live` dot + `AVAILABLE FOR ENGINEERING ROLES · CAIRO` + live `Africa/Cairo` clock (`[data-footer-clock]`, `tabular-nums`, `30s` interval cleared in `destroy()`).
    - Display headline (`h2`, `text-balance`, `max-w-[22ch]`): *"Let’s engineer reliable mobile software that feels effortless."*
    - Action cluster:
      1. Primary CTA (`a[data-footer-mailto]`, `href="mailto:${profile.contact.email}"`): `bg-accent-solid hover:bg-accent-hover text-white rounded-[12px] min-h-[44px] pl-5 pr-4 active:scale-[0.96] transition-[background-color,transform] duration-150 ease-out`.
      2. Secondary Keycap (`button[data-footer-copy-email]`): `bg-surface-2 hover:bg-surface-3 text-ink-primary rounded-[12px] min-h-[44px] pl-4 pr-3.5 shadow-control active:scale-[0.96]` with contextual copy→check cross-fade (`scale-[0.25] opacity-0 blur-[4px]` ↔ `scale-100 opacity-100 blur-0`, **Review Focus #5** safe clipboard catch + timeout cleanup).
      3. Secondary Keycap (`a[data-footer-resume]`): `View Resume ↗` opening `profile.resumeUrl`.
    - Colophon divider (`border-t border-border-subtle mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4`):
      - Left: inline `currentColor` brand mark + `© 2026 Zeiad Mohammed · Mobile & Systems Engineer`.
      - Right: `profile.links` anchors (`GitHub`, `LinkedIn`, `Codewars`) + circular `button[data-footer-back-to-top]` (`w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-surface-2 hover:bg-surface-3 shadow-control active:scale-[0.96]`, calling `window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })`).
- Shell Wiring (`portfolio/index.html` & `portfolio/src/main.ts`):
  - `index.html`:
    - `<html lang="en" data-theme="light" class="antialiased">` with inline `<head>` script reading `localStorage.getItem('zm-theme') === 'dark'` inside `try/catch` to set `data-theme="dark"` before first paint when persisted.
    - `<body>`, `#shader-background`: `bg-canvas text-ink-primary` (replacing `bg-[#09090b] text-neutral-100` and `selection:bg-[#ff4421]/30`).
    - `#brand-bar` & `#intro-curtain`: replace `rgba(255, 68, 33, 0.98)` / `bg-[#ff4421]` with `bg-[var(--bg-band-splash)]`.
    - `#hero-header`: replace `rgba(9, 9, 11, ...)` inline oval backdrop with `style="background: var(--splash-oval-gradient);"`, update `<h1>` from `text-neutral-100` to `text-ink-primary` (with `"kinetic"` in `text-accent-text`), and update `#enter-pill` / `#enter-pill-text` to `bg-surface-1/85 hover:bg-surface-1 text-ink-primary shadow-floating backdrop-blur-md transition-[background-color,box-shadow,transform] duration-200 ease-out active:scale-[0.96]` (replacing `border-white/15`, `text-neutral-200`, and `active:scale-95`).
    - `<main id="app">`: `relative flex-1 flex flex-col items-center min-h-screen opacity-0 pointer-events-none pt-[56px] lg:pt-[48px] z-20 w-full overflow-x-hidden` (removing `justify-between`); `#home-profile-section` uses `w-full max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 lg:pt-8 lg:pb-16 relative z-20 flex flex-col`; `#carousel-container` uses `w-full relative z-10 pointer-events-auto min-h-[620px] sm:min-h-[680px] lg:min-h-[760px] py-12 lg:py-16 flex flex-col`; followed by `<section id="systems-craft-container" class="w-full"></section>` and `<footer id="editorial-footer-container" class="w-full"></footer>`.
  - `main.ts`: Instantiates `ThemeController`, calls `const initialMode = this.themeController.init()`, passes `initialTheme: initialMode` to `ElasticBandEngine` (`onThemeToggle: () => this.themeController.toggle()`), `ProjectsSection`, and `ProjectDetailsModal`, syncs `BackgroundCanvasEngine.setTheme(initialMode)` and `ProfileHeader.setTheme(initialMode)`, mounts `SystemsCraftSection` (`onSelectProject: (p) => this.projectDetailsModal.open(p)`) and `EditorialFooterSection`, and subscribes all engines/sections to `this.themeController.subscribe((mode) => { ... })`, unsubscribing and destroying all sections cleanly in `App.destroy()`.

- [ ] **Step 1: Append v2 migration note to `docs/plans/009-dimmed-oval-and-enter-pill.md`**

- [ ] **Step 2: Write failing tests in `EditorialFooterSection.test.ts` and extend `main-navigation.test.ts`**
Cover:
1. `EditorialFooterSection` renders `rounded-[28px]` monolith, `mailto:` primary CTA (`bg-accent-solid`), `Copy Email` keycap (`bg-surface-2`), `View Resume` link, `tabular-nums` Cairo clock, social links, and `Back to Top` button respecting `prefers-reduced-motion`.
2. **Review Focus #5**: `Copy Email` handles rejected/missing `navigator.clipboard` cleanly and `destroy()` clears both the `1500ms` copy-reset timeout and `30s` clock interval (verified via `vi.useFakeTimers()`).
3. `main-navigation.test.ts` verifies full single-page integration: `SystemsCraftSection` proof click opens `ProjectDetailsModal`, `ThemeController.toggle()` updates `data-theme="dark"` and propagates to `ProjectsSection` / `ProjectDetailsModal`, and `EditorialFooterSection` mounts cleanly below the carousel.

- [ ] **Step 3: Run footer & integration tests to verify RED**
Run: `npm --prefix portfolio test -- src/components/home/__tests__/EditorialFooterSection.test.ts src/__tests__/main-navigation.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement `EditorialFooterSection.ts` and update `portfolio/index.html` & `portfolio/src/main.ts`**

- [ ] **Step 5: Run full test suite, TypeScript check, production build, and zero-regression token audit**
Run:
```powershell
npm --prefix portfolio test
npm --prefix portfolio run build
Select-String -Path (Get-ChildItem -Recurse portfolio/src,portfolio/index.html -Include *.ts,*.css,*.html -Exclude *.test.ts) -Pattern '#ff4421|0xff4421|#09090b|rgba\(9,\s*9,\s*11|GlareNavEngine|glare-overlay|transition-all|active:scale-95'
```
Expected:
- `npm --prefix portfolio test`: 100% test suites PASS, 0 failures.
- `npm --prefix portfolio run build`: Exit code `0` (`tsc && vite build` clean).
- `Select-String` regression scan: Empty output (`0` remaining legacy vermilion, dark-only `#09090b` / `rgba(9, 9, 11, ...)` canvas, glare engine, `transition-all`, or `active:scale-95` violations).

- [ ] **Step 6: Commit**
```bash
git add docs/plans/009-dimmed-oval-and-enter-pill.md portfolio/index.html portfolio/src/main.ts portfolio/src/components/home/EditorialFooterSection.ts portfolio/src/components/home/__tests__/EditorialFooterSection.test.ts portfolio/src/__tests__/main-navigation.test.ts
git commit -m "feat(app): add EditorialFooterSection and complete Light-primary single-page Atelier Mineral migration"
```


## Post-Manual-Test Simplification Update (2026-12-21)
- Removed sections below the projects carousel (`SystemsCraftSection`, `EditorialFooterSection`, and `portfolio/src/data/craft.ts`) along with their mount containers in `portfolio/index.html` and orchestration in `portfolio/src/main.ts`.
- Replaced `portfolio/public/logo.svg` with the standalone Z-in-a-box SVG brand mark (with `prefers-color-scheme: dark` stroke support).

## Device-Default Theme Update (2026-12-21)
- Changed `ThemeController` default resolution (when `options.defaultMode` is omitted and `localStorage` holds no valid `'light' | 'dark'` entry) to inspect `window.matchMedia('(prefers-color-scheme: dark)').matches`, falling back safely to `'light'` if unavailable or throwing.
- Removed the hardcoded `{ defaultMode: 'light' }` override from `portfolio/src/main.ts` so the app boots with the user's device preference while keeping the docked theme toggle button fully active (persisting manual overrides in `localStorage`).
- Updated the inline FOUC-prevention script in `portfolio/index.html` to apply `data-theme="dark"` when stored theme is `'dark'`, or when no valid theme is stored and `prefers-color-scheme: dark` matches.
- **Test Plan**: Cover in `ThemeController.test.ts`: (1) dark device preference with empty/invalid storage selects `'dark'`, (2) stored `'light'` overrides dark device preference and vice versa, (3) explicit `defaultMode` overrides device preference, and (4) throwing `matchMedia` falls back cleanly to `'light'`.
