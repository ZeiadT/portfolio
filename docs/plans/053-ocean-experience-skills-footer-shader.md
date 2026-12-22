# Ocean Experience, Skills Matrix & Horizon Tide Footer — Implementation Plan

- **Plan ID**: `053`
- **Status**: Draft — awaiting user approval
- **Design System**: Atelier Mineral v2 (Light-primary `#F9F7F3` / Signal Cobalt `#1753CB`, Dark `#0A0C11` / `#77ABF7`)
- **Governance**: Ponytail (`full`), Strict TDD, Clean Architecture (`docs/rules.md`), Zero Direct File Copying from legacy/demos

---

## Goal Description

Integrate the three requested sections from the legacy project—**rebuilt from scratch** for **Atelier Mineral v2** with an **ocean/water motion identity** and **no hardcoded dark-only `#09090b` / `#ff4421` styling**:

1. **Work Experience** (`#experience-section`) using **Surface Drift & Caustics** (wide open-water milestone bands, scroll-velocity-reactive wave hairlines, faint caustic light drift) ending in the **Quiet Giant Statement** (`NEXT CHAPTER · UNWRITTEN` — unboxed keynote pause whose CTA scrolls smoothly to the footer and pulses the ocean shader).
2. **Skills Matrix** (`#skills-section`) ported from the legacy dual-layout design (`matrix` flagship grid + `categories` 12-column Bento grid) with its fixed-slot ocean-surface `SkillsRevealAnimator`, CV dataset, and inline SVG icon registry, fully re-themed to Atelier Mineral v2 dual-mode tokens.
3. **Footer & Docked Horizon Tide Shader** (`#footer-section`) combining the legacy `SiteFooter` structure (wordmark, copyright, section links, social keycaps, `Back to Top ↑`) + `CairoAvailabilityBadge` live clock with a **new `HorizonTideShaderEngine`** (raw WebGL fragment shader, premultiplied alpha, CSS gradient fallback, **strictly docked flush to `bottom: 0` with zero gap underneath**).

**Canonical Screen Order**:
```
1. Bento Grid          (#home-profile-section — existing, untouched)
2. Work Experience     (#experience-section   — new)
3. Projects Carousel   (#carousel-container   — existing, untouched)
4. Skills              (#skills-section       — new)
5. Contact Section     (explicitly ignored for now)
6. Footer & Shader     (#footer-section       — new)
```

---

## User Review Required

> [!IMPORTANT]
> **Two small decisions to confirm before implementation:**
> 1. **Shader Docking Mode**: This plan defaults to **Footer Floor** (`position: absolute; bottom: 0; left: 0; right: 0` inside `#footer-section` with `pb-0` and `overflow-x: clip`), which is permanently flush to the very bottom of the page with zero gap underneath and never overlaps content above. If you prefer **Screen Floor** (`position: fixed; bottom: 0` fading in as you scroll toward the bottom), let me know and I'll switch it.
> 2. **Footer `Contact` CTA target**: Because the Contact section is explicitly ignored for now, clicking **`Start a conversation ↓`** in the Quiet Giant Statement will smooth-scroll to `#footer-section` and trigger `horizonTideEngine.triggerPulse(1.0)`. Once Contact is added later, it will retarget cleanly in one line.

> [!NOTE]
> **Ponytail Scope Cuts (explicitly excluded):**
> - No `ContactComposer`, `contactService`, Telegram handle wiring, or backend form submission (ignored per request).
> - No `Wall` link in footer navigation (`SECTION_LINKS` lists only mounted sections: `Home`, `Experience`, `Projects`, `Skills`).
> - No Three.js overhead for the footer shader — uses lightweight **raw WebGL** (matching our verified `ocean-demo.html` spike: ~10x smaller GPU setup, exact premultiplied-alpha compositing, instant CSS fallback when WebGL is unavailable).
> - No `ExperienceConduitEngine` SVG S-curve or `Tidal Rail` / `Bathymetric` variants — only the approved **Surface Drift & Caustics** design.
> - Legacy `stash@{0}` note: `profile.ts` keeps its current Codewars URL (`ZeiadT`) untouched; flag if you want it changed to `osk-ar`.

---

## Architecture Diagram

```mermaid
flowchart TD
    Main["main.ts (App shell)"] --> Theme["ThemeController (light / dark)"]
    Main --> Home["ProfileHeader (Zone 1)"]
    Main --> Exp["ExperienceSection (Zone 2: Surface Drift + Quiet Giant Statement)"]
    Main --> Proj["ProjectsSection (Zone 3: 3D Carousel)"]
    Main --> Skills["SkillsSection (Zone 4: Matrix / Categories + Ocean Reveal)"]
    Main --> Footer["SiteFooterSection (Zone 6: Cairo Badge + SiteFooter + HorizonTideShader)"]

    Exp -->|onReachOut| Footer
    Exp --> WaveDiv["WaveDividerCanvas (velocity-reactive hairline)"]
    Skills --> Reveal["SkillsRevealAnimator (GSAP ocean surface)"]
    Footer --> Badge["CairoAvailabilityBadge (Africa/Cairo tabular-nums)"]
    Footer --> Shader["HorizonTideShaderEngine (Raw WebGL, premultiplied alpha, bottom: 0)"]

    Theme -->|setTheme| Exp
    Theme -->|setTheme| Skills
    Theme -->|setTheme| Footer
    Palettes["data/studioPalettes.ts (horizonTide tokens)"] --> Shader
```

---

## Proposed Changes

### 1. Domain Contracts & Theme Palette

#### [MODIFY] [types.ts](file:///d:/Projects/Portfolio/portfolio/src/domain/types.ts)
Add minimal pure types needed by the 3 new features (no unused Wall/Contact/Router types):
- `MainSectionId = 'home' | 'experience' | 'projects' | 'skills' | 'footer'`
- `ExperienceMetric` & `ExperienceEntry`
- `SkillItem` & `SkillCategory`
- Extend `StudioThemePalette` with `horizonTide`:
  ```ts
  readonly horizonTide: {
    readonly deep: string;
    readonly mid: string;
    readonly crest: string;
    readonly alphaScale: number;
    readonly floorBaseAlpha: number;
    readonly lightModeFactor: 0 | 1;
  };
  ```

#### [MODIFY] [studioPalettes.ts](file:///d:/Projects/Portfolio/portfolio/src/data/studioPalettes.ts)
Add Atelier Mineral v2 verified `horizonTide` tokens to `LIGHT_STUDIO_PALETTE` and `DARK_STUDIO_PALETTE`:
- **Light**: `deep: '#1753CB'`, `mid: '#6B9BF1'`, `crest: '#C7D8FF'`, `alphaScale: 0.42`, `floorBaseAlpha: 0.14`, `lightModeFactor: 1`
- **Dark**: `deep: '#132C61'`, `mid: '#2966CC'`, `crest: '#77ABF7'`, `alphaScale: 0.92`, `floorBaseAlpha: 0.32`, `lightModeFactor: 0`

---

### 2. Data Layer

#### [NEW] [experience.ts](file:///d:/Projects/Portfolio/portfolio/src/data/experience.ts)
Chronological `EXPERIENCE_ENTRIES` (`Arkedia` Flutter Intern Jul–Sep 2025; `Military Service – IT Department` Sep–Dec 2026 with `80%` Startup Boost metric), typed with `ExperienceEntry[]`.

#### [NEW] [skills.ts](file:///d:/Projects/Portfolio/portfolio/src/data/skills.ts)
CV-sourced `SKILL_CATEGORIES` (all 9 categories from legacy `integration/single-page-redesign:portfolio/src/data/skills.ts`) + `getHighlightedSkills()` helper returning flagship skills in stable slot order.

#### [NEW] Tests (TDD-first):
- `portfolio/src/data/__tests__/experience.test.ts`
- `portfolio/src/data/__tests__/skills.test.ts`

---

### 3. Horizon Tide WebGL Shader Engine (Zero-Gap Bottom Dock)

#### [NEW] [HorizonTideShaderEngine.ts](file:///d:/Projects/Portfolio/portfolio/src/engines/shader/HorizonTideShaderEngine.ts)
#### [NEW] [horizonTideShaders.ts](file:///d:/Projects/Portfolio/portfolio/src/engines/shader/horizonTideShaders.ts)
#### [NEW] [index.ts](file:///d:/Projects/Portfolio/portfolio/src/engines/shader/index.ts)

Key design & bug-fix guarantees:
- **Zero black gap**: Canvas fills host (`position: absolute; inset: 0; width: 100%; height: 100%; display: block`). Host sits at `position: absolute; left: 0; right: 0; bottom: 0` inside `#footer-section` (`overflow: hidden; padding-bottom: 0`). Shader outputs **premultiplied alpha** `gl_FragColor = vec4(col * alpha, alpha)` with `premultipliedAlpha: true`, `clearColor(0,0,0,0)`, and a guaranteed floor density (`floorLock` at `vUv.y = 0`) so there is never an unlit band or gray soot fringe in Light Mode.
- **Exact DPR sync**: `ResizeObserver` + window `resize` clamp DPR to `Math.min(devicePixelRatio || 1, 2)`, resize backing buffer, and call `gl.viewport(0, 0, w, h)` in the same step.
- **Theme-reactive**: `setTheme(mode)` reads `getStudioPalette(mode).horizonTide` and updates RGB/alpha uniforms immediately (zero canvas recreation, zero flicker).
- **Interactions**: Passive `pointermove` lean, `triggerPulse(intensity = 1.0)` swell wave, `pause()` / `resume()`, `prefers-reduced-motion: reduce` freezes animation to a calm static frame.
- **Graceful fallback**: If `canvas.getContext('webgl')` fails or shader compile/link fails, mounts an accessible CSS radial-gradient fallback (`data-shader-fallback="true"`) with zero uncaught errors.
- **Complete disposal**: `destroy()` cancels `rAF`, removes listeners, disconnects `ResizeObserver`, deletes GL buffer/shaders/program, loses context cleanly, removes DOM nodes.

#### [NEW] Test (TDD-first):
- `portfolio/src/engines/shader/__tests__/HorizonTideShaderEngine.test.ts` (covers WebGL unavailable fallback, `setTheme`, `triggerPulse` clamping/decay, `pause`/`resume`, `prefers-reduced-motion`, `resize`, idempotent `mount`/`destroy` cleanup)

---

### 4. Work Experience Section (`Surface Drift & Caustics` + `Quiet Giant Statement`)

#### [NEW] [WaveDividerCanvas.ts](file:///d:/Projects/Portfolio/portfolio/src/components/experience/WaveDividerCanvas.ts)
Lightweight Canvas 2D hairline wave divider separating open-water milestone bands. Amplitude scales smoothly with smoothed scroll velocity and relaxes to gentle idle drift when stopped (or flat/static under `prefers-reduced-motion`). Clean `mount` / `resize` / `setTheme` / `destroy` lifecycle.

#### [NEW] [ExperienceSection.ts](file:///d:/Projects/Portfolio/portfolio/src/components/experience/ExperienceSection.ts)
#### [NEW] [index.ts](file:///d:/Projects/Portfolio/portfolio/src/components/experience/index.ts)

Structure & Atelier Mineral v2 styling:
- **Section header**: Monospace kicker (`EXPERIENCE · THE JOURNEY`, `--ink-muted` + `6px` Cobalt dot) + `h2` `"Chapters Shaped by Craft"` (`--ink-primary`, `text-balance`).
- **Wide open-water milestone bands** (`max-w-[920px] mx-auto`):
  - Porcelain/slate translucent card (`bg-surface-1/92`, `rounded-[24px]`, `p-4` → concentric `rounded-[8px]` period pill / metric well / tech chips, `shadow-card` → `shadow-card-hover`).
  - Subtle animated caustic highlight grazing the top edge via CSS custom property `--cx` when active (`data-active="true"`).
  - `IntersectionObserver` triggers gentle buoyancy settle (`opacity` + `translateY`, instant under `prefers-reduced-motion`).
  - Escapes all dynamic text safely (`escapeHtml`) to prevent XSS.
- **Quiet Giant Statement (no card, no box)**:
  - Generous negative space directly on `--bg-canvas` after the final wave divider:
    - Kicker: `NEXT CHAPTER · UNWRITTEN`
    - Display line (`clamp(2rem, 1.4rem + 2.8vw, 3.5rem)`, `font-normal`, `tracking-[-0.03em]`, `text-balance`):
      *"Most apps feel heavy because the thinking was. Let’s build something that feels calm."*
    - Single Cobalt CTA button (`min-h-[44px]`, `rounded-[12px]`, `bg-accent-solid hover:bg-accent-hover text-white`, `active:scale-[0.96]`): `Start a conversation ↓` — invokes `onReachOut()` (smooth-scrolls to `#footer-section` and triggers `horizonTideEngine.triggerPulse(1.0)`).

#### [NEW] Tests (TDD-first):
- `portfolio/src/components/experience/__tests__/WaveDividerCanvas.test.ts`
- `portfolio/src/components/experience/__tests__/ExperienceSection.test.ts` (renders entries + metric + escaped content, IntersectionObserver buoyancy activation, wave dividers count, Quiet Giant Statement click invokes `onReachOut`, reduced motion, `setTheme`, full `destroy()` cleanup)

---

### 5. Skills Section (Dual-Layout + Ocean-Surface Reveal)

#### [NEW] [skillIcons.ts](file:///d:/Projects/Portfolio/portfolio/src/components/skills/skillIcons.ts)
Inline `currentColor` SVG icon registry for all skill & category icon keys (stroke-width parity matching Atelier Mineral v2).

#### [NEW] [SkillsRevealAnimator.ts](file:///d:/Projects/Portfolio/portfolio/src/components/skills/SkillsRevealAnimator.ts)
Fixed-slot ocean-surface GSAP stagger animator (shuffled reveal timing while DOM order never moves). Uses `clearProps` on complete/kill and `prefers-reduced-motion` fast fade.

#### [NEW] [SkillsSection.ts](file:///d:/Projects/Portfolio/portfolio/src/components/skills/SkillsSection.ts)
#### [NEW] [index.ts](file:///d:/Projects/Portfolio/portfolio/src/components/skills/index.ts)

Re-themed to Atelier Mineral v2 (zero `#ff4421` / `#09090b` / `border-white/10`):
- Header: `--ink-muted` kicker (`SKILLS · TECHNICAL STACK`) + `h2` `"Engineering Stack & Capabilities"`.
- Segmented tablist (`Matrix` / `Categories`, keyboard ArrowLeft/ArrowRight/Home/End support, `40px` min hit target, `bg-surface-2` pill track, `bg-surface-1 shadow-control` active tab).
- **Matrix view** (default): Highlighted flagship stack cards (`rounded-[16px]`, `bg-surface-1`, `shadow-card`, hover lift).
- **Categories view**: 12-column Bento grid (`rounded-[24px]`, `p-4`, `bg-surface-1`, `shadow-card` with concentric `rounded-[8px]` skill chips on `bg-surface-2`).
- Implements `mount`, `destroy`, `setTheme` (CSS tokens handle theme swap cleanly, plus `setTheme` parity).

#### [NEW] Tests (TDD-first):
- `portfolio/src/components/skills/__tests__/skillIcons.test.ts`
- `portfolio/src/components/skills/__tests__/SkillsRevealAnimator.test.ts`
- `portfolio/src/components/skills/__tests__/SkillsSection.test.ts`

---

### 6. Footer & Cairo Availability Badge (Over Horizon Tide Shader)

#### [NEW] [CairoAvailabilityBadge.ts](file:///d:/Projects/Portfolio/portfolio/src/components/footer/CairoAvailabilityBadge.ts)
Rebuilt with Atelier Mineral v2 tokens (`bg-surface-2`, `shadow-control`, `--signal-live` dot, `tabular-nums` `Africa/Cairo` clock: `Available` `09:00–22:59`, `Recharging` `23:00–08:59`). Injectable `nowProvider` for deterministic TDD tests.

#### [NEW] [SiteFooterSection.ts](file:///d:/Projects/Portfolio/portfolio/src/components/footer/SiteFooterSection.ts)
#### [NEW] [index.ts](file:///d:/Projects/Portfolio/portfolio/src/components/footer/index.ts)

Structure preserving the legacy `SiteFooter` design, resting cleanly over the docked **Horizon Tide** shader:
- Root `<footer id="footer-section">` with `relative w-full overflow-hidden pt-20 sm:pt-28 pb-0`.
- Bottom-docked `#horizon-tide-layer` (`absolute left-0 right-0 bottom-0 h-[clamp(240px,38vh,380px)] pointer-events-none z-0`).
- Foreground container (`max-w-[85rem] mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-10 relative z-10`):
  - Subtle frosted editorial footer band (`border-t border-border-subtle pt-8`):
    - **Left**: `createWordmarkHtml(false, 'nav')` + `© <year> Zeiad Mohammed` + `CairoAvailabilityBadge`.
    - **Center**: Quick section nav buttons (`Home`, `Experience`, `Projects`, `Skills`) calling `onNavigateSection(id)`.
    - **Right**: Social icon keycaps (`40×40px`, `rounded-[8px]`, `bg-surface-2/85`, `shadow-control`, GitHub/Codewars/LinkedIn) + `Back to Top ↑` button (`min-h-[40px]`, `rounded-[8px]`).
- Exposes `setTheme(mode)`, `triggerShaderPulse(intensity)`, `resize()`, `destroy()`.

#### [NEW] Tests (TDD-first):
- `portfolio/src/components/footer/__tests__/CairoAvailabilityBadge.test.ts`
- `portfolio/src/components/footer/__tests__/SiteFooterSection.test.ts`

---

### 7. App Shell Wiring

#### [MODIFY] [index.html](file:///d:/Projects/Portfolio/portfolio/index.html)
Update `<main id="app">` to exact requested section order (Contact omitted for now):
```html
<main id="app" class="relative flex-1 flex flex-col items-center min-h-screen opacity-0 pointer-events-none pt-[56px] lg:pt-[48px] z-20 w-full overflow-x-hidden">
  <!-- 1. Bento Grid -->
  <section id="home-profile-section" class="w-full px-3 sm:px-4 lg:px-6 pt-6 pb-12 lg:pt-8 lg:pb-16 relative z-20 flex flex-col"></section>

  <!-- 2. Work Experience (Surface Drift + Quiet Giant Statement) -->
  <div id="experience-container" class="w-full relative z-10 flex flex-col"></div>

  <!-- 3. Projects Carousel -->
  <div id="carousel-container" class="w-full relative z-10 pointer-events-auto min-h-[620px] sm:min-h-[680px] lg:min-h-[760px] py-12 lg:py-16 flex flex-col"></div>

  <!-- 4. Skills Matrix -->
  <div id="skills-container" class="w-full relative z-10 flex flex-col"></div>

  <!-- 5. Contact Section (intentionally omitted for now) -->

  <!-- 6. Footer & Docked Horizon Tide Shader -->
  <div id="footer-container" class="w-full relative z-10 mt-auto flex flex-col"></div>
</main>
```

#### [MODIFY] [main.ts](file:///d:/Projects/Portfolio/portfolio/src/main.ts)
- Instantiate & mount `ExperienceSection`, `SkillsSection`, and `SiteFooterSection`.
- Wire `ExperienceSection.onReachOut` → smooth-scroll to `#footer-section` + `footerSection.triggerShaderPulse(1.0)` (respects `prefers-reduced-motion`).
- Wire `SiteFooterSection.onNavigateSection` → smooth-scroll to `#home-profile-section`, `#experience-section`, `#carousel-container`, `#skills-section`.
- Wire `SiteFooterSection.onBackToTop` → smooth-scroll to top (`0`).
- Subscribe all three to `themeController.subscribe(...)`.
- Forward `handleResize` to `experienceSection.resize()` and `footerSection.resize()`.
- Dispose all three cleanly in `App.destroy()`.

#### [MODIFY] [style.css](file:///d:/Projects/Portfolio/portfolio/src/style.css)
Add only minimal CSS rules not covered by Tailwind utilities (e.g. caustic grazing gradient via `--cx`, reduced-motion safety for experience settle, subtle wave divider styling). Keep all tokens inside existing `:root` / `[data-theme="dark"]` / `@theme inline`.

- **Manual Check / Follow-Up Fixes (2026-12-22)**:
  1. **Skills height tween**: Measure start→end height of `[data-skills-stage]` after the sink finishes and tween smoothly via GSAP `power3.out` over `0.45s` with temporary `overflow: hidden`, clearing `height,overflow` on complete/kill.
  2. **Footer button clickability**: Hide `#hero-header` (`display: none; pointer-events: none`) inside `main.ts` `onTransitionComplete` — its invisible `z-30` `pointer-events-auto` enter-pill wrapper previously intercepted clicks across the lower viewport edge.
  3. **Footer copy trim**: Remove `CairoAvailabilityBadge` and `© <year>` trademark from `SiteFooterSection`; show `ZM` wordmark + plain `Zeiad Mohammed` on the left.
  4. **Seamless bottom-to-top shader fade**: Change `#footer-section` to `overflow-x-clip overflow-y-visible`, remove `z-10` from `#footer-container` so `shaderLayer` (`z-0`) sits cleanly behind `#skills-container` (`z-10`) and footer controls (`z-10`), expand `shaderLayer` to `h-[clamp(420px,52vh,540px)]`, and feather `horizonTideShaders.ts` alpha smoothly upward (`pow(smoothstep(1.0, 0.08, uv.y), 1.35)`) to exact `0` with zero hard edge.
  5. **Footer left logo & Home top scroll**: Replace the footer left `createWordmarkHtml` block with inline `logo.svg` (`stroke="currentColor"`) + `Zeiad Mohammed` text; route `navigateToSection('home')` directly to `window.scrollTo({ top: 0 })`.

---

## Verification Plan

### Automated Tests (Strict TDD — written before implementation)
Run from `d:\Projects\Portfolio\portfolio`:
```powershell
npm test
npm run build
```
- All **51 existing test suites** must remain green.
- All **9 new test suites** (data, shader engine, wave divider, experience section, skill icons, reveal animator, skills section, Cairo badge, footer section) must pass.
- `tsc && vite build` must exit `0` with zero TypeScript errors.

### Manual / Visual Verification
1. Start `npm run dev` in `portfolio/` and verify in the browser:
   - Exact scroll order: **Bento Grid → Work Experience → Projects Carousel → Skills → Footer + Horizon Tide Shader**.
   - **Light Mode & Dark Mode toggle**: verify contrast, surface stepping, concentric radii, and smooth shader uniform swap (zero flash, zero gray fringes in Light Mode).
   - **Bottom-docking check**: scroll to absolute bottom across desktop (`1440×900`), tablet (`768×1024`), and mobile (`390×844`) — confirm **zero black or empty gap below the shader** even during resize.
   - **Interactions**: `Start a conversation ↓` scrolls to footer & triggers a visible Cobalt wave pulse; Skills `Matrix` / `Categories` tab switch runs the ocean-surface reveal without shuffling DOM order; footer nav links & `Back to Top ↑` scroll smoothly.
   - **Reduced Motion**: enable `prefers-reduced-motion: reduce` and confirm wave dividers & shader calm cleanly with zero broken states.
