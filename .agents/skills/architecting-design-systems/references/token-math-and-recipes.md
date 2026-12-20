# Design System Token Math, Tailwind v4 & WebGL Recipes

Companion reference for `architecting-design-systems`. Every example token below is mathematically verified inside the sRGB gamut (`inGamut = true`) and passes WCAG 2.1 contrast thresholds.

---

## 1. Functional Semantic OKLCH Token Blueprint

Use a Radix-style functional scale where step names describe **UI role**, not raw pigment.

### Neutral & Brand Core (60 / 30 / 10)

| Semantic Token | Tier | Light Mode OKLCH → sRGB | Dark Mode OKLCH → sRGB | Role |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | 60% | `oklch(0.976 0.005 85)` → `#F9F7F3` | `oklch(0.155 0.010 260)` → `#0A0C11` | Global backdrop, warm paper / mineral slate |
| `--bg-surface-1` | 30% | `oklch(1.000 0.000 0)` → `#FFFFFF` | `oklch(0.198 0.012 260)` → `#12161B` | Primary cards, sheets, dialogs (Step 1) |
| `--bg-surface-2` | 30% | `oklch(0.952 0.006 85)` → `#F1EFEB` | `oklch(0.240 0.014 260)` → `#1B1F26` | Nested sub-wells, chips, code headers (Step 2) |
| `--bg-surface-3` | 30% | `oklch(0.926 0.008 85)` → `#E9E6E1` | `oklch(0.282 0.016 260)` → `#252A31` | Hover / pressed controls (Step 3) |
| `--ink-primary` | 30% | `oklch(0.185 0.014 260)` → `#0F1319` | `oklch(0.952 0.006 85)` → `#F1EFEB` | Headings, primary data (`17.4–18.6:1` L / `15.8–17.0:1` D) |
| `--ink-secondary` | 30% | `oklch(0.435 0.020 258)` → `#4A525C` | `oklch(0.760 0.015 258)` → `#ABB2BB` | Body prose (`6.9–7.9:1` L / `7.7–9.1:1` D) |
| `--ink-muted` | 30% | `oklch(0.515 0.016 258)` → `#626871` | `oklch(0.665 0.015 258)` → `#8E949D` | Kickers, metadata (`4.9–5.6:1` L / `5.4–6.4:1` D) |
| `--accent-solid` | 10% | `oklch(0.485 0.195 262)` → `#1753CB` | `oklch(0.530 0.170 260)` → `#2966CC` | Primary CTA fill (`#FFFFFF` ink: `6.70:1` L / `5.43:1` D) |
| `--accent-hover` | 10% | `oklch(0.435 0.190 262)` → `#0844B7` | `oklch(0.580 0.165 260)` → `#3B76DA` | Primary CTA hover |
| `--accent-text` | 10% | `oklch(0.455 0.190 262)` → `#104BBE` | `oklch(0.735 0.125 258)` → `#77ABF7` | Links & inline emphasis (`6.6–7.6:1` L / `7.0–8.3:1` D) |
| `--accent-subtle` | 10% | `oklch(0.948 0.024 262)` → `#E5EEFF` | `oklch(0.245 0.042 260)` → `#142034` | Active badge wash (`6.50:1` L / `6.96:1` D w/ `--accent-text`) |

### Dual-Mode Categorical & Syntax Accents (Never Single Neon Hexes)

| Category | Light Mode (`>= 5.5:1` on `#FFFFFF`) | Dark Mode (`>= 7.1:1` on `#12161B`) |
| :--- | :--- | :--- |
| **Cyan / Teal** | `oklch(0.500 0.085 205)` → `#02717A` (`5.76:1`) | `oklch(0.750 0.115 205)` → `#39C3D0` (`8.55:1`) |
| **Emerald / Live** | `oklch(0.505 0.120 155)` → `#0F7845` (`5.54:1`) | `oklch(0.735 0.140 155)` → `#53C382` (`8.21:1`) |
| **Orange / Amber** | `oklch(0.505 0.125 48)` → `#9C4A16` (`6.17:1`) | `oklch(0.745 0.135 52)` → `#EF9256` (`7.71:1`) |
| **Indigo** | `oklch(0.470 0.185 275)` → `#4247C0` (`7.26:1`) | `oklch(0.720 0.145 275)` → `#8B9BFE` (`7.11:1`) |
| **Violet** | `oklch(0.475 0.180 298)` → `#6B3AB2` (`7.31:1`) | `oklch(0.730 0.145 298)` → `#B392F6` (`7.23:1`) |

> **Why high-chroma brand reds/corals need a text & button split:** A vivid coral like `oklch(0.65 0.22 30)` often yields `< 4.0:1` with `#FFFFFF` text. Either pair the solid fill with dark ink (`#0F1319`), OR darken solid fills with white text to `L <= 0.50–0.53` and create a separate `--accent-text` token (`L ~ 0.45–0.49` Light; `L ~ 0.72–0.76` Dark).

---

## 2. OKLCH-to-sRGB Gamut & WCAG 2.1 Verifier

Run this zero-dependency script (JavaScript / Node.js) before locking any palette token. It checks **linear** sRGB bounds before clamping so out-of-gamut clipping is never hidden.

```javascript
export function oklchToSrgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const inGamut = [rLin, gLin, bLin].every((v) => v >= -0.001 && v <= 1.001);
  const encode = (c) => {
    const v = Math.max(0, Math.min(1, c));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  };
  const rgb = [rLin, gLin, bLin].map((v) => Math.round(encode(v) * 255));
  const hex = `#${rgb.map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('')}`;
  return { hex, rgb, inGamut };
}

export function wcagContrast(rgb1, rgb2) {
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [l1, l2] = [lum(rgb1), lum(rgb2)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
```

---

## 3. Canonical Tailwind CSS v4 `@theme inline` Template

Keep raw variables (`--bg-*`, `--elevation-*`) strictly distinct from mapped Tailwind utility names (`--color-*`, `--shadow-*`) to prevent cyclic invalidation, and use `@theme inline` so utilities resolve dynamically against the nearest `[data-theme]` ancestor.

```css
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@layer base {
  :root,
  [data-theme="light"] {
    color-scheme: light;
    --bg-canvas: oklch(0.976 0.005 85);
    --bg-surface-1: oklch(1 0 0);
    --bg-surface-2: oklch(0.952 0.006 85);
    --bg-surface-3: oklch(0.926 0.008 85);
    --ink-primary: oklch(0.185 0.014 260);
    --ink-secondary: oklch(0.435 0.020 258);
    --ink-muted: oklch(0.515 0.016 258);
    --border-subtle: oklch(0.185 0.014 260 / 0.08);
    --border-strong: oklch(0.185 0.014 260 / 0.16);
    --image-outline: oklch(0 0 0 / 0.10);
    --accent-solid: oklch(0.485 0.195 262);
    --accent-hover: oklch(0.435 0.190 262);
    --accent-text: oklch(0.455 0.190 262);
    --accent-subtle: oklch(0.948 0.024 262);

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
  }

  [data-theme="dark"] {
    color-scheme: dark;
    --bg-canvas: oklch(0.155 0.010 260);
    --bg-surface-1: oklch(0.198 0.012 260);
    --bg-surface-2: oklch(0.240 0.014 260);
    --bg-surface-3: oklch(0.282 0.016 260);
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

    --elevation-card:
      0px 0px 0px 1px oklch(1 0 0 / 0.08),
      inset 0px 1px 0px 0px oklch(1 0 0 / 0.04);
    --elevation-card-hover:
      0px 0px 0px 1px oklch(1 0 0 / 0.14),
      inset 0px 1px 0px 0px oklch(1 0 0 / 0.06);
    --elevation-control:
      0px 0px 0px 1px oklch(1 0 0 / 0.09);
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

  --radius-corner-xs: 6px;
  --radius-corner-sm: 8px;
  --radius-corner-md: 12px;
  --radius-corner-lg: 20px;
  --radius-corner-xl: 24px;
  --radius-corner-2xl: 28px;

  --shadow-card: var(--elevation-card);
  --shadow-card-hover: var(--elevation-card-hover);
  --shadow-control: var(--elevation-control);
}
```

### FOUC-Free `<head>` Bootstrap (Light Primary, Storage-Safe)

```html
<html lang="en" data-theme="light">
  <head>
    <script>
      try {
        if (localStorage.getItem('theme') === 'dark') {
          document.documentElement.setAttribute('data-theme', 'dark');
        }
      } catch (_) {}
    </script>
  </head>
</html>
```

---

## 4. Canvas 2D & WebGL / GLSL Dual-Theme Recipes

### A. GLSL Sphere + Rim Halo (No Light-Mode Gray Soot Ring)
Under Three.js default non-premultiplied `NormalBlending` (`transparent: true`), multiplying `uGlowColor * halo` in RGB while outputting `alpha = halo` multiplies alpha **twice** (`uGlowColor * halo^2 + dst * (1 - halo)`), painting a dirty gray ring on light backgrounds. Keep RGB un-premultiplied in Light Mode and lift limb brightness:

```glsl
// Fragment shader — sphere backdrop
float lm = clamp(uLightMode, 0.0, 1.0);
vec3 darkSphere = uBaseColor * (pow(nz, 0.4) * 0.25 + 0.08) + pow(1.0 - nz, 4.0) * uGlowColor * 1.4;
vec3 lightSphere = mix(uGlowColor, uBaseColor, pow(nz, 0.35)) - pow(1.0 - nz, 3.0) * 0.03;
vec3 sphereColor = mix(darkSphere, lightSphere, lm);

vec3 haloRgb = mix(uGlowColor * halo, uGlowColor, lm);
float haloAlpha = halo * mix(1.0, 0.35, lm);
vec3 color = mix(haloRgb, sphereColor, edgeMask);
float alpha = max(edgeMask * 0.94, haloAlpha) * uOpacity;
gl_FragColor = vec4(color, alpha);

// Vertex shader — surface dots (avoid turning horizon dots black on a bright sphere)
float darkShade = mix(0.35, 0.9 + 0.2 * uDiffuse, brightnessFactor);
float lightShade = mix(0.84, 1.0, brightnessFactor);
float baseShade = mix(darkShade, lightShade, clamp(uLightMode, 0.0, 1.0));
```

Always store **sphere surface color** and **dot/marker color** separately; never reuse one `baseColor` uniform for both.

### B. Three.js Particle Blending Switcher
`AdditiveBlending` adds RGB straight to the destination framebuffer and clips to pure white on light backgrounds. Switch blending mode on theme change:

```ts
function applyParticleTheme(material: THREE.PointsMaterial, hex: number, mode: 'light' | 'dark') {
  material.color.setHex(hex);
  material.blending = mode === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
  material.needsUpdate = true;
}
```

### C. GSAP / JS Entrance → CSS Variable Handoff
Tween concrete resolved sRGB/rgba color values (not raw `var()` / `oklch()` strings). Clear inline styles on completion **and** on interruption/kill/replay so `[data-theme]` CSS rules regain immediate control:

```ts
function releaseHeaderStyles(header: HTMLElement) {
  gsap.set(header, { clearProps: 'transform,x,y,height,scale,backgroundColor,color' });
}
```

If the user toggles theme while an entrance timeline is active, snap the timeline to completion (`.progress(1)`) or kill it and call `releaseHeaderStyles(header)` so the tween stops writing stale colors from the previous mode.

### D. Rounded Procedural 2D Canvas Texture Hot-Swap
When drawing rounded card plates onto a transparent `THREE.CanvasTexture`, clip the canvas before filling (`ctx.clip()`) so sharp corners never bleed outside a `1px` light-mode perimeter ring. On live theme swap, regenerate shared textures once per unique item, update `material.uniforms.uTexture.value` (or `material.map`), and call `oldTexture.dispose()` to prevent GPU memory leaks.
