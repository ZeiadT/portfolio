---
name: architecting-design-systems
description: Use when creating, overhauling, or auditing a UI design system, color palette, light and dark mode theme, surface elevation scale, corner radius hierarchy, or typographic grid — especially when an interface feels oversaturated, lacks hierarchy, fails contrast in one theme, or syncs CSS tokens with Canvas or WebGL surfaces.
---

# Architecting Design Systems

## Overview
Great design systems rely on **luminance hierarchy, chromatic restraint, and geometric consistency** — never naive hex inversion. Establish structure in grayscale first, budget color by role, and adapt elevation and blending physics per theme.

## Quick Reference

| Domain | Rule | Reference |
| :--- | :--- | :--- |
| **60/30/10 Budget** | Tinted canvas (60%), structure (30%), signal (`<=10%`) | [Token Blueprint](references/token-math-and-recipes.md#1-functional-semantic-oklch-token-blueprint) |
| **OKLCH Scaling** | Role tokens, Dark chroma trim, gamut/WCAG gate | [Gamut Verifier](references/token-math-and-recipes.md#2-oklch-to-srgb-gamut--wcag-21-verifier) |
| **Elevation** | Light shadows; Dark luminance steps + 1px ring | [Tailwind v4 CSS](references/token-math-and-recipes.md#3-canonical-tailwind-css-v4-theme-inline-template) |
| **Corners & Hits** | `R_outer = R_inner + pad` (`<=24px`); `40–44px` hits | Law 4 |
| **Grid & Type** | 12-col grid, `45–75ch`, optical tracking, `tabular-nums` | Law 5 |
| **WebGL / GSAP** | `@theme inline`, `clearProps`, Light shader blending | [WebGL Recipes](references/token-math-and-recipes.md#4-canvas-2d--webgl--glsl-dual-theme-recipes) |

---

## Core Laws

### 1. 60/30/10 Chromatic Budget
- **60% Canvas (`C<=0.010`)**: Tinted neutrals only. Light: warm paper (`L~0.97–0.98, H~80–90`) or cool mineral (`H~240–260`) — never `#FFFFFF` behind `#FFFFFF` cards. Dark: deep slate (`L~0.14–0.16`) — never `#000000`.
- **30% Structure (`C<=0.020`)**: Stepped surfaces (`surface-1..3`), dividers, and ink (`primary>=14:1`, `secondary>=7:1`, `muted>=4.5:1`) hold full hierarchy in grayscale.
- **10% Signal (`4–8%` target)**: Primary CTAs, focus/active states, and key highlights only — never navbars, kickers, default card borders, secondary buttons, or ambient blobs.

### 2. OKLCH Dual-Mode Scaling
- Name tokens by **UI role** (`canvas`, `surface-1..3`, `ink-*`, `border-*`, `accent-solid/hover/text/subtle`) so theme switches need zero per-component `dark:*` overrides.
- **Dark Chroma Trim**: Reduce accent chroma **15–25%** in Dark Mode. Keep `#FFFFFF`-labeled fills at `L~0.52–0.56` (`>=4.5:1`), inline text/badges at `L~0.72–0.76`.
- **Paired Category Accents**: Define Light (`L~0.46–0.51`) and Dark (`L~0.72–0.76`) pairs; never reuse one neon hex.
- **Math Gate**: Verify linear sRGB `inGamut` and WCAG 2.1 contrast mathematically before shipping.

### 3. Dual-Physics Elevation & Borders
- **Shadows elevate; borders structure**: Reserve `1px solid` borders for dividers, table hairlines, inputs, and focus/active states.
- **Light**: 3-layer `oklch(0 0 0 / alpha)` shadow (`1px` ring + contact umbra + penumbra).
- **Dark**: Monotonic steps (`L~0.155→0.198→0.240→0.282`), `1px` `oklch(1 0 0 / 0.08)` ring, and `inset 0 1px 0 0 oklch(1 0 0 / 0.04)` top edge.
- **Media Outlines**: `outline: 1px solid oklch(0 0 0 / 0.10)` (Light) or `oklch(1 0 0 / 0.10)` (Dark), `outline-offset: -1px`.

### 4. Concentric Corners & Hit Areas
- **`padding <= 24px`**: `R_outer = R_inner + padding` (`max(0px, calc(var(--r-outer) - var(--pad)))`). Never nest `R_inner >= R_outer`.
- **`padding > 24px`**: Decouple inner radii optically from the scale.
- **Hit Targets**: `>=44×44px` touch / `>=40×40px` desktop. Space compact (`24–28px`) buttons expanding via `::after` by `gap >= 12px` (`16px` for `44px`) so boxes never overlap.

### 5. Swiss Grid & Micro-Typography
- 12-column grid, `4px`/`8px` steps, `45–75ch` (`max-w-[65ch]`) measure.
- Tracking: display `-0.02em` to `-0.04em`, body `0`, uppercase labels `+0.06em` to `+0.12em`.
- Use `text-wrap: balance` (headings), `pretty` (prose), `tabular-nums` (metrics/clocks), root `antialiased`, explicit `transition-property`, and `scale(0.96)` press feedback.

### 6. Tailwind v4 & Canvas/WebGL Sync
- **Non-Cyclic `@theme inline`**: Define `--bg-*` and `--elevation-*` on `:root, [data-theme="light"]` and `[data-theme="dark"]`; map `--color-*` and `--shadow-*` in `@theme inline`. Never self-reference (`--shadow-x: var(--shadow-x)` is CSS `guaranteed-invalid`). Prefix custom corners (`--radius-corner-*`) to preserve built-in `rounded-*` utilities.
- **Animation Handoff**: Tween resolved sRGB/rgba (not raw `var()`/`oklch()`) and `clearProps: 'backgroundColor,color'` on complete *and* kill/interrupt.
- **Light WebGL**: Split sphere vs. dot color uniforms; lift limb brightness; keep `glowColor` un-premultiplied in `NormalBlending`; switch particles from `AdditiveBlending` (Dark) to `NormalBlending` (Light); `ctx.clip()` rounded canvas plates.

---

## Red Flags

| Excuse | Reality |
| :--- | :--- |
| "Invert lightness for Dark" | Kills stepping and blooms accents; step L, trim C 15–25%. |
| "Brand color on chrome/borders" | Breaks 10% budget and flattens CTA hierarchy. |
| "Eyeball OKLCH values" | Gamut clipping mismatches CSS/WebGL; run the verifier. |
| "Equal nested border-radius" | Pinches diagonals; use `R_outer = R_inner + padding`. |
| "`--shadow-card: var(--shadow-card)`" | Cyclic `guaranteed-invalid`; map `--elevation-*` in `@theme inline`. |
| "Keep inline GSAP colors" | Overrides `[data-theme]` toggles until cleared. |
