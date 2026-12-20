# Atelier Mineral — Portfolio Design System & Single-Page Visual Specification

- **Version**: 2.0.0
- **Status**: Canonical Design System Specification
- **Primary Theme**: Light Mode (`data-theme="light"`, default)
- **Secondary Theme**: Dark Mode (`data-theme="dark"`, first-class peer)
- **Stack Target**: Vanilla TypeScript 5+, Tailwind CSS v4 (`@theme` + `@custom-variant`), Three.js 0.160+, GSAP 3.12+, HTML5 2D Canvas

---

## 1. Design Philosophy & Root-Cause Diagnosis

### 1.1 Why v1 Felt Over-Saturated and Fatiguing
An audit of the v1 dark-only codebase (`#09090b` obsidian + `#ff4421` electric vermilion) exposed four systemic violations of established color and spatial rules:
1. **Broken 60/30/10 Budget**: High-chroma vermilion (`#ff4421`, `oklch(0.656 0.236 33.7)`) was used simultaneously as a 100vh splash curtain, a permanently pinned full-width top bar, solid social button fills, every section icon badge, every uppercase section kicker, degree labels, copy icons, hover borders, conic avatar beams, globe glow blobs, particle bursts, and text selection. When everything shouts in high-chroma red, hierarchy collapses.
2. **Hardcoded Dark-Only Surfaces**: Over 280 hardcoded hex/rgba literals (`bg-white/[0.02]`, `border-white/10`, `#0c0d12`, `0xff4421`) bypassed `style.css` tokens across DOM templates, 2D canvas textures, and GLSL shaders.
3. **Concentric Radius Violations**: Nested containers frequently used identical or inverted radii (e.g., a `24px` `rounded-3xl` portrait nested inside a `16px` `rounded-2xl` Bento card, and `12px` inner items inside `16px` cards with `20px` padding), producing optical diagonal pinching.
4. **Heavy Shadows on Dark Backgrounds**: Cards relied on `shadow-[0_8px_32px_rgba(0,0,0,0.37)]` plus solid `border-white/10` outlines instead of separating elevation from structural borders.

### 1.2 Intellectual Foundations of v2 ("Atelier Mineral")
Atelier Mineral synthesizes proven principles from classic industrial/typographic literature and modern design engineering:
- **Dieter Rams (Braun) & Functional Minimalism**: *"As little design as possible."* Color is a functional signal, never wallpaper. Surfaces resemble warm architectural paper, anodized aluminum, and matte slate.
- **Josef Müller-Brockmann (*Grid Systems in Graphic Design*) & Robert Bringhurst (*The Elements of Typographic Style*)**: Objective 12-column modular grids, strict `4px`/`8px` spatial rhythm, `45–70ch` prose measure, negative display tracking, positive uppercase micro-tracking, and `tabular-nums` alignment for dynamic metrics.
- **Adam Wathan & Steve Schoger (*Refactoring UI*)**: Undertone-tinted neutrals instead of dead pure grays; grayscale-first hierarchy; light-from-above elevation in Light Mode vs. luminance-stepped surfaces and desaturated accents in Dark Mode.
- **Evil Martians (OKLCH) & Radix Colors Functional Stepping**: Perceptually uniform OKLCH color definitions mapped to semantic functional roles (`canvas`, `surface-1..3`, `ink-primary..muted`, `accent-solid/text/subtle`) so switching `data-theme` updates the entire UI deterministically without per-component overrides.
- **Josh W. Comeau, Rauno Freiberg & Emil Kowalski (UI Craft & Motion Restraint)**: Multi-layered transparent `oklch(0 0 0 / α)` umbra/penumbra elevation shadows in Light Mode, single hairline ring shadows in Dark Mode, concentric corner math (`R_outer = R_inner + padding`), neutral `1px` inset image outlines, interruptible property-specific transitions, and `scale(0.96)` tactile press physics.

---

## 2. The 60 / 30 / 10 Color Architecture (OKLCH + sRGB Verified)

Color allocation is enforced as a **strict hierarchical budget**, never an arbitrary decoration choice. Light Mode is the primary default experience; Dark Mode re-casts elevation via surface luminance stepping and trims accent chroma by ~15–20% to prevent dark-background halation/bloom.

### 2.1 Budget Allocation Rules

| Budget Tier | Target Share | Functional Role | Chromatic Rule |
| :--- | :--- | :--- | :--- |
| **60% — Dominant Canvas** | `~60–65%` | Page background (`--bg-canvas`), negative breathing space, fullscreen splash backdrop, translucent docked header veil | Ultra-low chroma (`C ≤ 0.010`). Warm Alabaster paper in Light Mode (`H = 85°`) so pure white cards lift naturally without harsh shadows; Deep Mineral Slate in Dark Mode (`H = 260°`, never `#000000`). |
| **30% — Secondary Structure** | `~28–33%` | Elevated Bento cards (`--bg-surface-1`), nested wells/chips (`--bg-surface-2`), hovered controls (`--bg-surface-3`), structural hairlines (`--border-subtle`), and primary/secondary/muted ink (`--ink-*`) | Low-chroma architectural slate and warm stone (`C ≤ 0.020`). Carries 100% of layout legibility in grayscale before any accent is applied. |
| **10% — Signal & Accent** | `≤ 10%` *(aim `4–8%` pixel area)* | Primary CTAs (`View Resume`, `Send an Email`), active focus rings, interactive link highlights, active architecture graph nodes, Egypt Dot Globe highlight, and subtle live telemetry indicators | High intentionality. **Signal Cobalt** (`H ≈ 260–262°`) replaces screaming red as the primary engineering brand color, paired with micro-doses (`< 1.5%`) of **Telemetry Emerald** (live status dot) and **Studio Brass** (3D collectible card foil). |

> **Hard Guardrail Against Accent Creep**: Section kickers (`EDUCATION`, `SUMMARY`, `SELECTED WORKS`, `SYSTEMS & CRAFT`), card borders, top navigation bars, and secondary buttons **MUST NOT** use solid accent fills or saturated accent text. Section kickers use `--ink-muted` monospace text paired with at most a subtle `6px` status dot or a quiet `--bg-surface-2` icon well.

---

### 2.2 Core Semantic Color Tokens (100% sRGB In-Gamut & WCAG AA/AAA Verified)

Every token below has been mathematically verified inside the sRGB gamut (`inGamut = true`) so CSS `oklch(...)`, Canvas 2D hex fills, and Three.js `THREE.Color` uniforms render identical hues with zero channel clipping.

#### Light Mode — Primary (`:root, [data-theme="light"]`)

| Semantic Token | Budget | OKLCH Value | sRGB Hex | RGB Tuple | Role & Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | 60% | `oklch(0.976 0.005 85)` | `#F9F7F3` | `249, 247, 243` | Global page background, splash canvas base |
| `--bg-nav` | 60% | `oklch(0.976 0.005 85 / 0.84)` | `rgba(249,247,243,0.84)` | — | Frosted docked top header bar (`backdrop-filter: blur(16px)`) |
| `--bg-surface-1` | 30% | `oklch(1.000 0.000 0)` | `#FFFFFF` | `255, 255, 255` | Primary Bento modules, 3D card face base, modal sheet, finale monolith |
| `--bg-surface-2` | 30% | `oklch(0.952 0.006 85)` | `#F1EFEB` | `241, 239, 235` | Nested sub-cards (Education items, Metrics, Code header), secondary keycaps, tech chips |
| `--bg-surface-3` | 30% | `oklch(0.926 0.008 85)` | `#E9E6E1` | `233, 230, 225` | Secondary button hover/active fill, pressed keycap state |
| `--bg-band-splash` | 30% | `oklch(0.185 0.014 260)` | `#0F1319` | `15, 19, 25` | Splash curtain & elastic marquee ribbon (editorial black ink ribbon on warm paper) |
| `--ink-on-band` | 30% | `oklch(0.976 0.005 85)` | `#F9F7F3` | `249, 247, 243` | Splash marquee typography & symbols inside the landing ribbon |
| `--ink-primary` | 30% | `oklch(0.185 0.014 260)` | `#0F1319` | `15, 19, 25` | Headings, quotes, project titles, docked wordmark (`17.41:1` on canvas, `18.63:1` on white) |
| `--ink-secondary` | 30% | `oklch(0.435 0.020 258)` | `#4A525C` | `74, 82, 92` | Body prose, summaries, card descriptions (`7.40:1` on canvas, `7.92:1` on white — AAA) |
| `--ink-muted` | 30% | `oklch(0.515 0.016 258)` | `#626871` | `98, 104, 113` | Uppercase kickers, timestamps, counters, metadata (`5.62:1` on white, `4.89:1` on surface-2 — AA) |
| `--border-subtle` | 30% | `oklch(0.185 0.014 260 / 0.08)` | `rgba(15,19,25,0.08)` | — | Structural dividers (`border-t`, `border-b`), table/ledger hairlines |
| `--border-strong` | 30% | `oklch(0.185 0.014 260 / 0.16)` | `rgba(15,19,25,0.16)` | — | Emphasized structural outlines, input borders, active chip borders |
| `--accent-solid` | 10% | `oklch(0.485 0.195 262)` | `#1753CB` | `23, 83, 203` | Primary CTA fill (`#FFFFFF` text contrast `6.70:1`), Egypt globe dot accent, particle burst |
| `--accent-hover` | 10% | `oklch(0.435 0.190 262)` | `#0844B7` | `8, 68, 183` | Primary CTA hover fill |
| `--accent-text` | 10% | `oklch(0.455 0.190 262)` | `#104BBE` | `16, 75, 190` | Inline interactive highlights, active icon state, focus/copy checkmarks (`7.58:1` on white — AAA) |
| `--accent-subtle` | 10% | `oklch(0.948 0.024 262)` | `#E5EEFF` | `229, 238, 255` | Subtle active pill background, selected filter wash (`6.50:1` with `--accent-text`) |
| `--focus-ring` | 10% | `oklch(0.485 0.195 262 / 0.45)` | `rgba(23,83,203,0.45)` | — | Keyboard `:focus-visible` ring (`2px` width, `2px` offset) |
| `--signal-live` | 10% | `oklch(0.505 0.120 155)` | `#0F7845` | `15, 120, 69` | Live availability pulse dot & status text (`5.54:1` on white — AA) |
| `--foil-brass` | 10% | `oklch(0.550 0.110 78)` | `#94680F` | `148, 104, 15` | 3D collectible card engraving accent & rare milestone micro-detail |
| `--scrim-modal` | — | `oklch(0.155 0.010 260 / 0.52)` | `rgba(10,12,17,0.52)` | — | Modal & 3D card summon backdrop scrim (`backdrop-filter: blur(12px)`) |

#### Dark Mode — Secondary (`[data-theme="dark"]`)

| Semantic Token | Budget | OKLCH Value | sRGB Hex | RGB Tuple | Role & Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | 60% | `oklch(0.155 0.010 260)` | `#0A0C11` | `10, 12, 17` | Global page background (cool mineral slate, avoids `#000000` halation) |
| `--bg-nav` | 60% | `oklch(0.155 0.010 260 / 0.82)` | `rgba(10,12,17,0.82)` | — | Frosted docked top header bar |
| `--bg-surface-1` | 30% | `oklch(0.198 0.012 260)` | `#12161B` | `18, 22, 27` | Step 1 luminance-elevated Bento modules, 3D card face base, modal sheet |
| `--bg-surface-2` | 30% | `oklch(0.240 0.014 260)` | `#1B1F26` | `27, 31, 38` | Step 2 nested sub-cards, secondary keycaps, code blocks, tech chips |
| `--bg-surface-3` | 30% | `oklch(0.282 0.016 260)` | `#252A31` | `37, 42, 49` | Step 3 hovered keycaps, active popovers, pressed states |
| `--bg-band-splash` | 30% | `oklch(0.952 0.006 85)` | `#F1EFEB` | `241, 239, 235` | Splash curtain & elastic marquee ribbon (warm chalk ribbon on deep mineral canvas) |
| `--ink-on-band` | 30% | `oklch(0.155 0.010 260)` | `#0A0C11` | `10, 12, 17` | Splash marquee typography & symbols inside the landing ribbon |
| `--ink-primary` | 30% | `oklch(0.952 0.006 85)` | `#F1EFEB` | `241, 239, 235` | Headings, quotes, project titles, docked wordmark (`17.03:1` on canvas, `15.81:1` on surface-1) |
| `--ink-secondary` | 30% | `oklch(0.760 0.015 258)` | `#ABB2BB` | `171, 178, 187` | Body prose, summaries, card descriptions (`8.49:1` on surface-1 — AAA) |
| `--ink-muted` | 30% | `oklch(0.665 0.015 258)` | `#8E949D` | `142, 148, 157` | Uppercase kickers, timestamps, counters (`5.94:1` on surface-1, `5.41:1` on surface-2 — AA) |
| `--border-subtle` | 30% | `oklch(1.000 0.000 0 / 0.08)` | `rgba(255,255,255,0.08)` | — | Structural dividers, table/ledger hairlines |
| `--border-strong` | 30% | `oklch(1.000 0.000 0 / 0.15)` | `rgba(255,255,255,0.15)` | — | Emphasized structural outlines, hovered ring borders |
| `--accent-solid` | 10% | `oklch(0.530 0.170 260)` | `#2966CC` | `41, 102, 204` | Desaturated Cobalt CTA fill (`#FFFFFF` text contrast `5.43:1`, zero dark-mode bloom) |
| `--accent-hover` | 10% | `oklch(0.580 0.165 260)` | `#3B76DA` | `59, 118, 218` | Primary CTA hover fill |
| `--accent-text` | 10% | `oklch(0.735 0.125 258)` | `#77ABF7` | `119, 171, 247` | Inline interactive highlights, active icons, copy checkmarks (`7.74:1` on surface-1 — AAA) |
| `--accent-subtle` | 10% | `oklch(0.245 0.042 260)` | `#142034` | `20, 32, 52` | Subtle active pill background (`6.96:1` with `--accent-text`) |
| `--focus-ring` | 10% | `oklch(0.735 0.125 258 / 0.50)` | `rgba(119,171,247,0.50)` | — | Keyboard `:focus-visible` ring |
| `--signal-live` | 10% | `oklch(0.735 0.140 155)` | `#53C382` | `83, 195, 130` | Live availability pulse dot & status text (`8.21:1` on surface-1 — AAA) |
| `--foil-brass` | 10% | `oklch(0.780 0.120 82)` | `#DEAF56` | `222, 175, 86` | 3D collectible card engraving accent |
| `--scrim-modal` | — | `oklch(0.080 0.008 260 / 0.72)` | `rgba(4,6,10,0.72)` | — | Modal & 3D card summon backdrop scrim |

### 2.3 Dual-Mode Project Case-Study Accent Palette
Single neon hexes (like v1's `#06b6d4` or `#10b981`) fail WCAG contrast (`< 2.8:1`) when placed on Light Mode `#FFFFFF` surfaces. Each flagship project carries a calibrated dual-mode accent pair (`accentLight` at `L ≈ 0.47–0.505` and `accentDark` at `L ≈ 0.72–0.75`):

| Project ID | Hue Family | Light Mode OKLCH & Hex (`≥ 5.5:1` on `#FFF`) | Dark Mode OKLCH & Hex (`≥ 7.1:1` on `#12161B`) |
| :--- | :--- | :--- | :--- |
| `dusk` | Indigo | `oklch(0.470 0.185 275)` · `#4247C0` (`7.26:1`) | `oklch(0.720 0.145 275)` · `#8B9BFE` (`7.11:1`) |
| `cargo` | Ocean | `oklch(0.500 0.105 235)` · `#046B96` (`5.92:1`) | `oklch(0.740 0.125 235)` · `#4DB7EE` (`8.06:1`) |
| `gusto` | Terracotta | `oklch(0.505 0.125 48)` · `#9C4A16` (`6.17:1`) | `oklch(0.745 0.135 52)` · `#EF9256` (`7.71:1`) |
| `sportx` | Emerald | `oklch(0.505 0.105 160)` · `#19774F` (`5.54:1`) | `oklch(0.745 0.135 160)` · `#4FC68F` (`8.48:1`) |
| `elevated` | Violet | `oklch(0.475 0.180 298)` · `#6B3AB2` (`7.31:1`) | `oklch(0.730 0.145 298)` · `#B392F6` (`7.23:1`) |
| `wireless-mouse` | Teal | `oklch(0.500 0.085 205)` · `#02717A` (`5.76:1`) | `oklch(0.750 0.115 205)` · `#39C3D0` (`8.55:1`) |

---

## 3. Surfaces, Elevation, Shadows & Structural Borders

### 3.1 Core Rule: Shadows for Elevation, Borders for Structure
- **Never use solid CSS `border` on cards or buttons merely to fake depth.** Solid borders cannot adapt cleanly across varied backdrops and feel heavy in Light Mode.
- **Light Mode Elevation**: Uses a 3-layer transparent `box-shadow` stack (`1px` perimeter ring + tight contact umbra + soft downward ambient penumbra). Because `--bg-surface-1` (`#FFFFFF`) sits on `--bg-canvas` (`#F9F7F3`), even a `0.05` alpha ring and `0.04` penumbra produce effortless architectural crispness.
- **Dark Mode Elevation**: Downward black shadows vanish against dark slate. Dark mode drops multi-layer shadows in favor of **surface luminance stepping** (`#0A0C11 → #12161B → #1B1F26 → #252A31`) paired with a crisp `1px` `oklch(1 0 0 / 0.08)` perimeter ring and a subtle `1px` top-edge specular highlight (`inset 0 1px 0 0 oklch(1 0 0 / 0.05)`) simulating overhead studio light.
- **Structural Borders (`border-t`, `border-b`, grid hairlines, focus/selected state)**: Keep true CSS `1px solid var(--border-subtle)` wherever the line divides layout regions inside the same surface (e.g., Hero card bottom contact divider, Selected Works header rule, Modal header/footer dividers, Footer colophon rule).

### 3.2 Elevation Shadow Tokens

```css
:root, [data-theme="light"] {
  /* Level 1: Bento Modules & Standard Cards */
  --elevation-card:
    0px 0px 0px 1px oklch(0 0 0 / 0.06),
    0px 1px 2px -1px oklch(0 0 0 / 0.06),
    0px 4px 12px -2px oklch(0 0 0 / 0.04);

  --elevation-card-hover:
    0px 0px 0px 1px oklch(0 0 0 / 0.09),
    0px 2px 4px -1px oklch(0 0 0 / 0.07),
    0px 10px 24px -4px oklch(0 0 0 / 0.06);

  /* Level 1B: Tactile Controls, Keycaps & Secondary Buttons */
  --elevation-control:
    0px 0px 0px 1px oklch(0 0 0 / 0.07),
    0px 1px 2px 0px oklch(0 0 0 / 0.05);

  --elevation-control-hover:
    0px 0px 0px 1px oklch(0 0 0 / 0.12),
    0px 2px 5px -1px oklch(0 0 0 / 0.08);

  /* Level 2: Sticky Docked Header (when scrolled) & Floating Pills */
  --elevation-floating:
    0px 0px 0px 1px oklch(0 0 0 / 0.07),
    0px 4px 16px -2px oklch(0 0 0 / 0.08),
    0px 12px 32px -6px oklch(0 0 0 / 0.06);

  /* Level 3: Project Details Modal & Lightbox */
  --elevation-modal:
    0px 0px 0px 1px oklch(0 0 0 / 0.08),
    0px 12px 28px -6px oklch(0 0 0 / 0.12),
    0px 32px 64px -12px oklch(0 0 0 / 0.16);
}

[data-theme="dark"] {
  --elevation-card:
    0px 0px 0px 1px oklch(1 0 0 / 0.08),
    inset 0px 1px 0px 0px oklch(1 0 0 / 0.04);

  --elevation-card-hover:
    0px 0px 0px 1px oklch(1 0 0 / 0.14),
    inset 0px 1px 0px 0px oklch(1 0 0 / 0.06);

  --elevation-control:
    0px 0px 0px 1px oklch(1 0 0 / 0.09);

  --elevation-control-hover:
    0px 0px 0px 1px oklch(1 0 0 / 0.16);

  --elevation-floating:
    0px 0px 0px 1px oklch(1 0 0 / 0.10),
    0px 12px 32px -8px oklch(0 0 0 / 0.55);

  --elevation-modal:
    0px 0px 0px 1px oklch(1 0 0 / 0.12),
    inset 0px 1px 0px 0px oklch(1 0 0 / 0.06),
    0px 28px 70px -12px oklch(0 0 0 / 0.75);
}
```

### 3.3 Image & Media Perimeter Outlines (Non-Negotiable)
Every raster image, portrait (`ProfileAvatar`), and project screenshot (`ProjectGallery`, `ProfileLightbox`) **MUST** carry a `1px` inset neutral outline so bright screenshots don't bleed into Light Mode `#FFFFFF` cards and dark screenshots don't dissolve into Dark Mode `#12161B` cards:
- **Light Mode**: `outline: 1px solid oklch(0 0 0 / 0.10); outline-offset: -1px;` (`outline-black/10`)
- **Dark Mode**: `outline: 1px solid oklch(1 0 0 / 0.10); outline-offset: -1px;` (`dark:outline-white/10`)
- **Prohibition**: Never use tinted slate/cobalt outlines on images; tinted outlines pick up surface undertones and read as muddy edge artifacts.

---

## 4. Geometric Shapes & Concentric Corner Radius System

### 4.1 The Concentric Corner Law
When a rounded child container sits near the edge of a rounded parent container (`padding ≤ 24px`), their corner arcs **must share the same geometric center**:

$$R_{\text{outer}} = R_{\text{inner}} + \text{padding} \quad \Longleftrightarrow \quad R_{\text{inner}} = \max(0\text{px},\ R_{\text{outer}} - \text{padding})$$

- **Threshold Exception (`padding > 24px`)**: When container padding exceeds `24px` (e.g., `28px` or `32px` inside large hero/finale blocks), the inner element is optically decoupled from the outer corner arc and selects its radius independently from the token scale.

### 4.2 Radius Token Scale

To avoid mutating Tailwind v4's built-in `rounded-sm..2xl` utilities on legacy elements, custom corner tokens use the `--corner-*` CSS variable prefix and explicit bracket utilities (`rounded-[8px]`, `rounded-[12px]`, `rounded-[24px]`, `rounded-[28px]`, `rounded-full`):

| Token | Value | Tailwind Utility | Canonical Usage |
| :--- | :--- | :--- | :--- |
| `--corner-none` | `0px` | `rounded-none` | Full-bleed splash band, edge-to-edge 3D carousel viewport, structural dividers |
| `--corner-xs` | `6px` (`0.375rem`) | `rounded-[6px]` | Micro toolbar buttons inside `12px`-radius code headers (`6px + 6px = 12px`), inline code spans |
| `--corner-sm` | `8px` (`0.5rem`) | `rounded-[8px]` | Inner list items inside `16px`-padded `24px` Bento cards (`8px + 16px = 24px`), `40–44px` square icon keycaps, tech chips |
| `--corner-md` | `12px` (`0.75rem`) | `rounded-[12px]` | Primary & secondary action buttons, portrait stage inside `14px`-radius `2px` conic glow ring (`12px + 2px = 14px`), inner panels inside `16px`-padded `28px` Modal (`12px + 16px = 28px`) |
| `--corner-lg` | `20px` (`1.25rem`) | `rounded-[20px]` | Medium standalone drawers, compact cards with `8px` padding around `12px` media (`12px + 8px = 20px`) |
| `--corner-xl` | `24px` (`1.5rem`) | `rounded-[24px]` | **Standard Bento Module Radius** (Hero Left/Right, Education, Dot Globe, Summary, Systems & Craft modules) |
| `--corner-2xl` | `28px` (`1.75rem`) | `rounded-[28px]` | **Monolith & Sheet Radius** (`ProjectDetailsModal`, `ProfileLightbox`, `EditorialFooterSection` finale card, 3D Card outer silhouette) |
| `--corner-pill` | `9999px` | `rounded-full` | Status kickers (`SELECTED WORKS`, `Cairo · Available`), `Enter` splash pill, circular `40×40px` / `44×44px` icon controls (Prev/Next, Theme Toggle, Modal Close) |

### 4.3 Mandatory Concentric Nesting Matrix Across Components

| Parent Surface | Outer Radius | Padding / Inset to Child | Child Surface | Inner Radius | Math Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ProfileAvatar` Conic Glow Frame (`-inset-[2px]`) | `14px` | `2px` inset ring (`1.5px` track at `13.5px`) | Portrait Stage Frame | `12px` (`--corner-md`) | `12 + 2 = 14` ✓ *(centered inside `24px` right Bento card `> 24px` from outer corners)* |
| `ProfileEducation` Bento Card | `24px` (`--corner-xl`) | `16px` (`p-4`) | `[data-education-item]` | `8px` (`--corner-sm`) | `8 + 16 = 24` ✓ *(fixes v1's `12px + 20px ≠ 16px`)* |
| `SystemsCraftSection` Module | `24px` (`--corner-xl`) | `16px` (`p-4`) | Capability Well / Proof Chip | `8px` (`--corner-sm`) | `8 + 16 = 24` ✓ |
| `ProjectDetailsModal` Sheet | `28px` (`--corner-2xl`) | `16px` (`p-4`) | `ProjectArchitecture` / `Metrics` / `CodeScratchpad` / `Gallery` | `12px` (`--corner-md`) | `12 + 16 = 28` ✓ |
| `ProjectCodeScratchpad` Header | `12px` (`--corner-md`) | `6px` right/vertical (`pl-3.5 pr-1.5 py-1.5`, `gap-4`) | Copy / Expand Toolbar Buttons | `6px` (`--corner-xs`) | `6 + 6 = 12` ✓ *(with `16px` button gap preventing `44px` hit-box overlap)* |
| `Hero Left` / `Editorial Finale` | `24px` / `28px` | `28px–48px` (`p-7` / `sm:p-10` / `lg:p-12`) | Action Buttons & Social Keycaps | `12px` / `8px` | Independent surface (`padding > 24px`) ✓ |

---

## 5. Typography, Grid & Optical Alignment

### 5.1 Typeface Stack & Root Rendering
- **Sans-Serif (`--font-sans`)**: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` (zero external blocking requirement; upgrades seamlessly if `Inter` / `Geist` is locally present or self-hosted).
- **Monospace (`--font-mono`)**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` — used strictly for numeric telemetry, project counters (`01 / 06`), section kickers, code snippets, and tech tags.
- **Root Smoothing**: Apply `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;` on `html` once globally.

### 5.2 Modular Type Scale & Micro-Typography Rules

| Role | Token | Size (`clamp` / `rem`) | Weight | Line Height | Tracking | Wrapping & Numerals |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Hero / Finale** | `--text-display` | `clamp(1.875rem, 1.4rem + 2vw, 3rem)` | `400` (`font-normal`) | `1.15` | `-0.03em` | `text-wrap: balance` |
| **Section Heading (`h2`)** | `--text-h2` | `clamp(1.375rem, 1.15rem + 0.8vw, 1.875rem)` | `500` (`font-medium`) | `1.22` | `-0.02em` | `text-wrap: balance` |
| **Module / Quote Lead** | `--text-lead` | `clamp(1.125rem, 1rem + 0.45vw, 1.45rem)` | `400` (`font-normal`) | `1.42` | `-0.015em` | `text-wrap: balance` |
| **Body Prose** | `--text-body` | `1rem` (`16px`) | `400` (`font-normal`) | `1.65` | `0em` | `text-wrap: pretty`, `max-w-[65ch]` |
| **Compact UI / Card Copy** | `--text-sm` | `0.875rem` (`14px`) | `400–500` | `1.5` | `0em` | `text-wrap: pretty` |
| **Monospace Kicker / Badge** | `--text-kicker` | `0.75rem` (`12px`) | `600` (`font-semibold`) | `1.2` | `+0.12em` (`uppercase`) | `tabular-nums` when numeric |
| **Micro Tag / Metric Label** | `--text-micro` | `0.6875rem` (`11px`) | `500` (`font-medium`) | `1.2` | `+0.06em` | `tabular-nums` |

- **Tabular Figures (`tabular-nums`)**: Mandatory on project counters (`01 / 06`), live Cairo clock (`11:51 UTC+2`), performance metric values (`< 280ms`, `94.6%`), and section indices (`01`–`04`).

### 5.3 Swiss 12-Column Grid & Baseline Rhythm
- **Container Max-Width**: `1360px` (`max-w-[85rem] mx-auto`), horizontal padding `16px` (`px-4`), `24px` (`sm:px-6`), `32px` (`lg:px-8`).
- **Exception**: The 3D WebGL Carousel viewport (`[data-testid="carousel-viewport"]`) breaks out edge-to-edge (`100vw`) while its header remains locked to the `1360px` container grid.
- **Grid Gutters**: `16px` (`gap-4`) mobile, `20px` (`sm:gap-5`) tablet, `24px` (`lg:gap-6`) desktop.
- **Section Vertical Rhythm**: `64px` (`py-16`) mobile, `88px` (`lg:py-22`) desktop between major zones so each act breathes cleanly on the Warm Alabaster canvas.

### 5.4 Optical Alignment, Icons & Hit Areas
1. **Button Icon Optical Padding**: Any button pairing text with a leading or trailing icon uses `2px`–`4px` less padding on the icon side (`pl-4 pr-3.5` for trailing arrow/copy icon; `pl-3.5 pr-4` for leading icon).
2. **Icon Stroke Weight Parity**:
   - Beside `400` regular text (`14–16px`): `stroke-width="1.5"`
   - Beside `500–600` medium/semibold text or standalone `16–20px` controls: `stroke-width="2"`
   - Single `currentColor` SVG per icon; outline variant by default, fill reserved for active/toggled state.
3. **Minimum Hit Targets**:
   - Mobile / touch controls: **`44×44px` minimum**
   - Dense desktop controls: **`40×40px` minimum** (if visible control is `28×28px` or `32×32px`, extend hit area via `relative after:absolute after:top-1/2 after:left-1/2 after:-translate-1/2 after:size-11 sm:after:size-10` without overlapping adjacent hit boxes).

---

## 6. Motion, Micro-Interactions & WebGL / Canvas Studio Synchronization

### 6.1 Tactile Interaction Physics & Restraint
- **Press Feedback**: Interactive buttons and keycaps use `active:scale-[0.96]` (never `scale-95` or smaller) via `transition-transform duration-150 ease-out`.
- **No `transition-all`**: Every CSS transition names exact properties (`transition-[background-color,color,box-shadow,transform] duration-150 ease-out`).
- **Contextual Icon Cross-Fade** (Copy → Check, Sun → Moon theme toggle): Keep both icons mounted (one `absolute inset-0`) and transition `opacity` (`0 → 1`), `scale` (`0.25 → 1`), and `filter` (`blur(4px) → blur(0px)`) over `300ms` with `cubic-bezier(0.2, 0, 0, 1)`.
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: Disables auto-scroll, continuous globe spin, particle bursts, and staggered entrance translations while preserving instant static color/shadow state cues.

### 6.2 WebGL & HTML5 Canvas Dual-Theme Studio Token Contract
To uphold Clean Architecture (`docs/rules.md` §4: *"Engines consume domain types and data, but do not depend on each other"*), `StudioThemePalette` is defined in `src/domain/types.ts` and palette records live in `src/data/studioPalettes.ts`, while `ThemeController` (`src/engines/theme/ThemeController.ts`) is orchestrated exclusively by `src/main.ts`:

| Engine / Renderer | Light Mode (Primary Studio Look) | Dark Mode (Mineral Night Look) |
| :--- | :--- | :--- |
| **`BackgroundCanvasEngine`** *(Splash Topographic ASCII)* | Base `#F9F7F3`; 5 elevation tiers (`baseOpacity: 0.28..0.82`) stepping from slate `#94A3B8` (`Abyss`) through azure `#3B82F6` to Signal Cobalt `#1753CB` & Graphite `#0F1319` (`Crest`); pointer surge `#1753CB` | Base `#0A0C11`; 5 elevation tiers (`baseOpacity: 0.18..0.74`) stepping from midnight `#13233A` through cobalt `#2563EB` to luminous ice `#BAE6FD` & chalk `#F1EFEB`; pointer surge `#77ABF7` |
| **`ElasticBandEngine` & `#brand-bar`** | Landing ribbon: `#0F1319` fill with `#F9F7F3` marquee glyphs. Ascent tweens ribbon fill to `rgba(249,247,243,0.84)` while wordmark morphs `#F9F7F3 → #0F1319`, then clears inline background so CSS `--bg-nav` governs the docked bar | Landing ribbon: `#F1EFEB` fill with `#0A0C11` marquee glyphs. Ascent tweens ribbon fill to `rgba(10,12,17,0.82)` while wordmark morphs `#0A0C11 → #F1EFEB`, then clears inline background |
| **`DotGlobeEngine`** *(Three.js Shaders)* | Decoupled `sphereBaseColor: #EEF1F6` & `dotBaseColor: #7A8394`, `uLightMode: 1.0` (un-premultiplied `#C7D8FF` rim halo avoiding gray soot rings + horizon dot `baseShade: 0.82..1.0` fading via alpha), Egypt dots `#1753CB` | Decoupled `sphereBaseColor: #141923` & `dotBaseColor: #687282`, `uLightMode: 0.0`, subtle cobalt rim `#2966CC`, Egypt dots `#77ABF7` |
| **`CarouselGLEngine` & `ProjectCardTexture`** | Rounded-rect-clipped (`ctx.clip()`) porcelain plate `#FFFFFF → #F3F4F7`, outer ring `rgba(15,19,25,0.10)`, inner highlight `rgba(255,255,255,0.9)`, title `#0F1319`, body `#4A525C`, chips `#F1EFEB`, double-click particle burst `#1753CB` using `THREE.NormalBlending` | Rounded-rect-clipped mineral plate `#141820 → #0E1117`, outer ring `rgba(255,255,255,0.10)`, inner highlight `rgba(255,255,255,0.16)`, title `#F1EFEB`, body `#ABB2BB`, chips `#1B1F26`, double-click particle burst `#77ABF7` using `THREE.AdditiveBlending` |
| **`CardSummonEngine` & `ThreeCardModel`** | Collector's physical artifact aesthetic preserved in dark obsidian & brushed warm brass (`#94680F / #DEAF56`), framed over a frosted `--scrim-modal` (`rgba(10,12,17,0.52)` + `blur(12px)`) with Signal Cobalt shockwave accents (`#1753CB`) instead of `#ff4421` | Same collector's artifact over deeper `--scrim-modal` (`rgba(4,6,10,0.72)` + `blur(16px)`) with `#77ABF7` shockwave accents |

---

## 7. Complete Single-Page Scroll Architecture & Section Blueprints

Multi-page navigation (`Home / About / Contact` tabs, `GlareNavEngine`, `#glare-overlay`, and unused `Skill*` / `Wall*` / `ContactPayload` / `ViewState` contracts) is permanently retired in favor of a **5-Zone Single-Page Editorial Scroll**:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [Docked Header: #brand-bar]  ZM Wordmark (↑ Top)     ● Cairo 11:51  [☀/☾]  │
├──────────────────────────────────────────────────────────────────────────────┤
│ ZONE 1 · HERO EDITORIAL BENTO (12-Col Swiss Grid, 1360px)                    │
│ ┌─────────────────────────────────────────┬────────────────────────────────┐ │
│ │ [GitHub] [Codewars] [LinkedIn]          │ ┌────────────────────────────┐ │ │
│ │                                         │ │   Portrait Frame (12px R)  │ │ │
│ │   “I love turning complex problems      │ │   Click → 3D Card Summon   │ │ │
│ │    into simple, reliable systems...”    │ └────────────────────────────┘ │ │
│ │ ─────────────────────────────────────── │   Mobile Developer             │ │
│ │ [Copy Phone] [Copy Email] [Resume ↗ *]  │                                │ │
│ └─────────────────────────────────────────┴────────────────────────────────┘ │
│ ┌───────────────────┬───────────────────┬──────────────────────────────────┐ │
│ │ EDUCATION (3 col) │ DOT GLOBE (3 col) │ SUMMARY & PILLARS (6 col)        │ │
│ └───────────────────┴───────────────────┴──────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────────┤
│ ZONE 2 · SELECTED WORKS (Header 1360px + Edge-to-Edge 3D WebGL Carousel)     │
│   ● SELECTED WORKS · Dusk  [Android] [Case Study ↗]         01 / 06  [←] [→] │
│ ═══════════════════════ [ 100vw Curved 3D WebGL Stage ] ════════════════════ │
├──────────────────────────────────────────────────────────────────────────────┤
│ ZONE 3 · SYSTEMS & CRAFT ARCHITECTURE MATRIX (12-Col Swiss Grid, 1360px)     │
│   01–04 Interactive Engineering Domains (Native Android, KMP & Cross-        │
│   Platform, Realtime & .NET Backends, Offline-First & Clean Architecture)    │
│   with live "Verified In: [Dusk ↗] [Cargo ↗]" case-study jump triggers       │
├──────────────────────────────────────────────────────────────────────────────┤
│ ZONE 4 · ENGINEERING STANDARDS LEDGER (4-Col Hairline Specification Row)     │
│   01 Offline-First │ 02 Layer Isolation │ 03 60fps Motion │ 04 Strict TDD    │
├──────────────────────────────────────────────────────────────────────────────┤
│ ZONE 5 · EDITORIAL FINALE & COLOPHON FOOTER (1360px Monolith, 28px R)        │
│   ● AVAILABLE FOR ROLES · CAIRO (UTC+2)                                      │
│   “Ready to build resilient mobile systems with precision?”                  │
│   [Send an Email ↗ (Primary Cobalt)]  [Copy Email]  [View Resume PDF ↗]      │
│   ─────────────────────────────────────────────────────────────────────────  │
│   ZM · © 2026 Zeiad Mohammed                 GitHub · LinkedIn · [Top ↑]     │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 7.1 Zone 3 Specification: Systems & Craft Architecture Matrix (`SystemsCraftSection`)
- **Purpose**: Gives engineering managers immediate, high-signal visibility into Zeiad's full mobile + backend depth on the main scroll without requiring 6 modal clicks, while connecting every technical claim directly to a shipped case study.
- **Layout**:
  - Section Header: Monospace kicker `ENGINEERING ARCHITECTURE` (`--ink-muted`) + `h2` `"Systems & Technical Craft"` (`--ink-primary`) + concise subtitle (`--ink-secondary`).
  - Asymmetric 12-column Bento grid (`gap-5 lg:gap-6`):
    - **Row 1**: `01 · Native Android Systems` (`lg:col-span-7`) + `02 · Cross-Platform & KMP` (`lg:col-span-5`).
    - **Row 2**: `03 · Distributed .NET & Realtime Transport` (`lg:col-span-5`) + `04 · Clean Architecture, Persistence & TDD` (`lg:col-span-7`).
  - **Module Anatomy (`--bg-surface-1`, `--corner-xl: 24px`, `p-4`, `--elevation-card`)**:
    1. Top row: Monospace index (`01`, `tabular-nums`, `--ink-muted`) + Domain Title (`--ink-primary`, `font-medium`).
    2. Architectural summary (`1–2` lines, `--ink-secondary`, `text-pretty`).
    3. Capability tags inside concentric `--corner-sm: 8px` stone chips (`--bg-surface-2`, `--ink-primary`, `text-xs font-mono`, `8 + 16 = 24px` concentric).
    4. Bottom structural rule (`border-t var(--border-subtle)`) with **`Verified in:`** interactive proof buttons (`Dusk ↗`, `Cargo ↗`, etc.) that invoke `onOpenProject(projectId)` to open the corresponding `ProjectDetailsModal` directly.

### 7.2 Zone 4 Specification: Engineering Standards Ledger
- Integrated cleanly at the base of `SystemsCraftSection` as a 4-column Swiss specification strip (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`, separated by `1px solid var(--border-subtle)` hairlines on `--bg-canvas` with zero extra card chrome — pure editorial typography):
  - `01 / OFFLINE-FIRST` — Deterministic local persistence (Room, Core Data, SQLDelight) ahead of network reconciliation.
  - `02 / CLEAN BOUNDARIES` — Pure domain contracts isolated from UI frameworks, shaders, and transport protocols.
  - `03 / KINETIC PRECISION` — GPU-composited motion budgets at 60fps with full `prefers-reduced-motion` parity.
  - `04 / VERIFIED BY TDD` — Edge-case unit suites, lifecycle disposal proofs, and cold-start benchmarks.

### 7.3 Zone 5 Specification: Closing Editorial Finale & Colophon (`EditorialFooterSection`)
- **Finale Monolith (`--bg-surface-1`, `--radius-2xl: 28px`, `p-6 sm:p-10 lg:p-12`, `--shadow-card`)**:
  - Live telemetry pill: `<span class="bg-[var(--signal-live)]">` pulsing dot + `AVAILABLE FOR ENGINEERING ROLES · CAIRO` + live `Africa/Cairo` `tabular-nums` clock (`HH:MM UTC+2`).
  - Display headline (`--text-display`, `max-w-[22ch]`, `text-balance`): *"Let’s engineer reliable mobile software that feels effortless."*
  - Action cluster:
    1. **Primary CTA (10% Accent Solid)**: `Send an Email ↗` (`href="mailto:zeiadm4business@gmail.com"`, `bg-[var(--accent-solid)] hover:bg-[var(--accent-hover)] text-white`, `--radius-md: 12px`, `min-h-[44px]`, `pl-5 pr-4`, `active:scale-[0.96]`).
    2. **Secondary Keycap**: `Copy Email` (`--bg-surface-2 hover:bg-[var(--bg-surface-3)]`, `--shadow-control`, contextual copy→check icon cross-fade).
    3. **Secondary Keycap**: `View Resume ↗` (`target="_blank" rel="noopener noreferrer"`).
  - **Bottom Colophon Row** (outside or separated by `border-t var(--border-subtle)`):
    - Left: `logo.svg` (`currentColor`, `20×20px`) + `Zeiad Mohammed · Mobile & Systems Engineer`.
    - Right: Clean text links (`GitHub`, `LinkedIn`, `Codewars`) + circular `40×40px` (`44×44px` mobile) `Back to Top ↑` control (`window.scrollTo({ top: 0, behavior: 'smooth' })`, respecting `prefers-reduced-motion`).

---

## 8. Canonical Tailwind CSS v4 Implementation Block (`style.css`)

```css
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@layer base {
  :root,
  [data-theme="light"] {
    color-scheme: light;

    /* 60% Dominant Canvas */
    --bg-canvas: oklch(0.976 0.005 85);
    --bg-nav: oklch(0.976 0.005 85 / 0.84);

    /* 30% Secondary Surfaces & Ink */
    --bg-surface-1: oklch(1 0 0);
    --bg-surface-2: oklch(0.952 0.006 85);
    --bg-surface-3: oklch(0.926 0.008 85);
    --bg-band-splash: oklch(0.185 0.014 260);
    --ink-on-band: oklch(0.976 0.005 85);

    --ink-primary: oklch(0.185 0.014 260);
    --ink-secondary: oklch(0.435 0.020 258);
    --ink-muted: oklch(0.515 0.016 258);

    --border-subtle: oklch(0.185 0.014 260 / 0.08);
    --border-strong: oklch(0.185 0.014 260 / 0.16);
    --image-outline: oklch(0 0 0 / 0.10);

    /* 10% Signal & Accent Budget */
    --accent-solid: oklch(0.485 0.195 262);
    --accent-hover: oklch(0.435 0.190 262);
    --accent-text: oklch(0.455 0.190 262);
    --accent-subtle: oklch(0.948 0.024 262);
    --focus-ring: oklch(0.485 0.195 262 / 0.45);
    --signal-live: oklch(0.505 0.120 155);
    --foil-brass: oklch(0.550 0.110 78);
    --scrim-modal: oklch(0.155 0.010 260 / 0.52);

    /* Dual-Mode Accessible Code Syntax Tokens (≥ 4.82:1 on --bg-surface-2) */
    --syntax-comment: #626871;
    --syntax-string: #0F7845;
    --syntax-annotation: #9C4A16;
    --syntax-keyword: #104BBE;
    --syntax-type: #6B3AB2;

    /* Splash Hero Editorial Oval Vignette */
    --splash-oval-gradient: radial-gradient(
      ellipse 60% 55% at 50% 50%,
      oklch(0.976 0.005 85 / 0.92) 0%,
      oklch(0.976 0.005 85 / 0.80) 30%,
      oklch(0.976 0.005 85 / 0.38) 60%,
      oklch(0.976 0.005 85 / 0) 80%
    );

    /* Layered Elevation Shadows (mapped via @theme inline without cyclic self-reference) */
    --elevation-card:
      0px 0px 0px 1px oklch(0 0 0 / 0.06),
      0px 1px 2px -1px oklch(0 0 0 / 0.06),
      0px 4px 12px -2px oklch(0 0 0 / 0.04);
    --elevation-card-hover:
      0px 0px 0px 1px oklch(0 0 0 / 0.09),
      0px 2px 4px -1px oklch(0 0 0 / 0.07),
      0px 10px 24px -4px oklch(0 0 0 / 0.06);
    --elevation-control:
      0px 0px 0px 1px oklch(0 0 0 / 0.07),
      0px 1px 2px 0px oklch(0 0 0 / 0.05);
    --elevation-control-hover:
      0px 0px 0px 1px oklch(0 0 0 / 0.12),
      0px 2px 5px -1px oklch(0 0 0 / 0.08);
    --elevation-floating:
      0px 0px 0px 1px oklch(0 0 0 / 0.07),
      0px 4px 16px -2px oklch(0 0 0 / 0.08),
      0px 12px 32px -6px oklch(0 0 0 / 0.06);
    --elevation-modal:
      0px 0px 0px 1px oklch(0 0 0 / 0.08),
      0px 12px 28px -6px oklch(0 0 0 / 0.12),
      0px 32px 64px -12px oklch(0 0 0 / 0.16);
  }

  [data-theme="dark"] {
    color-scheme: dark;

    --bg-canvas: oklch(0.155 0.010 260);
    --bg-nav: oklch(0.155 0.010 260 / 0.82);

    --bg-surface-1: oklch(0.198 0.012 260);
    --bg-surface-2: oklch(0.240 0.014 260);
    --bg-surface-3: oklch(0.282 0.016 260);
    --bg-band-splash: oklch(0.952 0.006 85);
    --ink-on-band: oklch(0.155 0.010 260);

    --ink-primary: oklch(0.952 0.006 85);
    --ink-secondary: oklch(0.760 0.015 258);
    --ink-muted: oklch(0.665 0.015 258);

    --border-subtle: oklch(1 0 0 / 0.08);
    --border-strong: oklch(1 0 0 / 0.15);
    --image-outline: oklch(1 0 0 / 0.10);

    --accent-solid: oklch(0.530 0.170 260);
    --accent-hover: oklch(0.580 0.165 260);
    --accent-text: oklch(0.735 0.125 258);
    --accent-subtle: oklch(0.245 0.042 260);
    --focus-ring: oklch(0.735 0.125 258 / 0.50);
    --signal-live: oklch(0.735 0.140 155);
    --foil-brass: oklch(0.780 0.120 82);
    --scrim-modal: oklch(0.080 0.008 260 / 0.72);

    /* Dual-Mode Accessible Code Syntax Tokens (≥ 5.41:1 on --bg-surface-2) */
    --syntax-comment: #8E949D;
    --syntax-string: #53C382;
    --syntax-annotation: #EF9256;
    --syntax-keyword: #77ABF7;
    --syntax-type: #B392F6;

    --splash-oval-gradient: radial-gradient(
      ellipse 60% 55% at 50% 50%,
      oklch(0.155 0.010 260 / 0.90) 0%,
      oklch(0.155 0.010 260 / 0.78) 30%,
      oklch(0.155 0.010 260 / 0.36) 60%,
      oklch(0.155 0.010 260 / 0) 80%
    );

    --elevation-card:
      0px 0px 0px 1px oklch(1 0 0 / 0.08),
      inset 0px 1px 0px 0px oklch(1 0 0 / 0.04);
    --elevation-card-hover:
      0px 0px 0px 1px oklch(1 0 0 / 0.14),
      inset 0px 1px 0px 0px oklch(1 0 0 / 0.06);
    --elevation-control:
      0px 0px 0px 1px oklch(1 0 0 / 0.09);
    --elevation-control-hover:
      0px 0px 0px 1px oklch(1 0 0 / 0.16);
    --elevation-floating:
      0px 0px 0px 1px oklch(1 0 0 / 0.10),
      0px 12px 32px -8px oklch(0 0 0 / 0.55);
    --elevation-modal:
      0px 0px 0px 1px oklch(1 0 0 / 0.12),
      inset 0px 1px 0px 0px oklch(1 0 0 / 0.06),
      0px 28px 70px -12px oklch(0 0 0 / 0.75);
  }

  html {
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    background-color: var(--bg-canvas);
    color: var(--ink-primary);
  }
}

@theme inline {
  --color-canvas: var(--bg-canvas);
  --color-nav: var(--bg-nav);
  --color-surface-1: var(--bg-surface-1);
  --color-surface-2: var(--bg-surface-2);
  --color-surface-3: var(--bg-surface-3);
  --color-ink-primary: var(--ink-primary);
  --color-ink-secondary: var(--ink-secondary);
  --color-ink-muted: var(--ink-muted);
  --color-border-subtle: var(--border-subtle);
  --color-border-strong: var(--border-strong);
  --color-accent-solid: var(--accent-solid);
  --color-accent-hover: var(--accent-hover);
  --color-accent-text: var(--accent-text);
  --color-accent-subtle: var(--accent-subtle);
  --color-signal-live: var(--signal-live);
  --color-foil-brass: var(--foil-brass);

  --radius-corner-xs: 6px;
  --radius-corner-sm: 8px;
  --radius-corner-md: 12px;
  --radius-corner-lg: 20px;
  --radius-corner-xl: 24px;
  --radius-corner-2xl: 28px;
  --radius-corner-pill: 9999px;

  --shadow-card: var(--elevation-card);
  --shadow-card-hover: var(--elevation-card-hover);
  --shadow-control: var(--elevation-control);
  --shadow-control-hover: var(--elevation-control-hover);
  --shadow-floating: var(--elevation-floating);
  --shadow-modal: var(--elevation-modal);
}
```

---

## 9. Authoritative References & Design Lineage

1. **Wathan, A., & Schoger, S.** — *Refactoring UI* (Neutral tinting, grayscale-first hierarchy, overhead light & dark-mode surface luminance stepping, saturation adjustment on dark surfaces).
2. **Müller-Brockmann, J.** — *Grid Systems in Graphic Design / Raster Systeme für die visuelle Gestaltung* (12-column modular Swiss grid, objective mathematical gutters, asymmetric column balance).
3. **Bringhurst, R.** — *The Elements of Typographic Style* (Optimal `45–75ch` reading measure, scale-dependent optical tracking, tabular figures for dynamic columns).
4. **Rams, D.** — *Ten Principles for Good Design* (Braun industrial restraint: low-chroma mineral housings with surgical, functional signal accents).
5. **Ottosson, B. & Evil Martians** — *Oklab / OKLCH Perceptual Color Space in CSS Color 4* (Uniform perceived lightness and gamut-verified dual-theme scales).
6. **Radix UI Colors** — *12-Step Functional Semantic Color Scale Architecture* (Background → Surface → Interactive → Border → Solid → Accessible Text).
7. **Comeau, J. W., Freiberg, R., & Kowalski, E.** — *Designing Beautiful Shadows in CSS / Devouring Details / Animations on the Web* (Multi-layered umbra/penumbra shadows, concentric border-radius geometry `R_outer = R_inner + padding`, neutral inset image outlines, property-specific interruptible transitions, and `0.96` press physics).
