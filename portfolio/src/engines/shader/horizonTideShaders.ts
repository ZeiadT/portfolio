export const HORIZON_TIDE_VERT = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;

void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const HORIZON_TIDE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform float uPointerX;
uniform float uPulse;
uniform float uLightMode;
uniform float uAlphaScale;
uniform float uFloorBaseAlpha;
uniform vec3 uColorDeep;
uniform vec3 uColorMid;
uniform vec3 uColorCrest;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
  float aspect = max(uResolution.x / max(uResolution.y, 1.0), 0.6);
  vec2 uv = vUv; // y = 0 at exact bottom edge, y = 1 at top edge
  float pLean = (uPointerX - 0.5) * 0.18;
  float px = (uv.x - 0.5) * aspect;
  float pulseWave = uPulse * exp(-pow((uv.x - uPointerX) * 2.2, 2.0)) * 0.45;

  // Three layered ocean horizon swells rising gently from uv.y = 0
  float h1 = 0.24 + 0.045 * sin(px * 1.4 + uTime * 0.45 + pLean * 3.0)
           + 0.025 * snoise(vec2(px * 1.1, uTime * 0.16)) + uPulse * 0.06;
  float h2 = 0.42 + 0.06 * sin(px * 1.05 - uTime * 0.34 - pLean * 2.0 + 1.8)
           + 0.03 * snoise(vec2(px * 0.9 + 2.0, uTime * 0.12)) + uPulse * 0.04;
  float h3 = 0.62 + 0.07 * sin(px * 0.8 + uTime * 0.24 + 4.1)
           + 0.035 * snoise(vec2(px * 0.7 - 1.5, uTime * 0.1));

  float w1 = smoothstep(h1 + 0.16, h1 - 0.10, uv.y);
  float w2 = smoothstep(h2 + 0.22, h2 - 0.12, uv.y);
  float w3 = smoothstep(h3 + 0.26, h3 - 0.10, uv.y);

  // Delicate crest sheen hairlines
  float c1 = exp(-pow((uv.y - h1) * 42.0, 2.0));
  float c2 = exp(-pow((uv.y - h2) * 34.0, 2.0));

  float floorLock = smoothstep(0.95, 0.0, uv.y);
  float density = w3 * 0.14 + w2 * 0.22 + w1 * 0.36;
  float crestGlow = c1 * (0.28 + uPulse * 0.35) + c2 * 0.16;

  vec3 bodyCol = mix(uColorMid, uColorDeep, smoothstep(0.55, 0.0, uv.y));
  vec3 crestCol = mix(uColorCrest, vec3(1.0), mix(0.28, 0.55, uLightMode));
  vec3 col = mix(bodyCol, crestCol, clamp(crestGlow * 1.2 + pulseWave * 0.5, 0.0, 1.0));

  float alpha = clamp((density + crestGlow * 0.45 + pulseWave * 0.28) * uAlphaScale, 0.0, 0.88);
  // Guarantee grounded ocean wash right at the bottom edge (uv.y = 0 -> zero gap)
  alpha = max(alpha, floorLock * uFloorBaseAlpha * smoothstep(0.32, 0.0, uv.y));
  // Seamless bottom-to-top fade reaching exact 0 well before the top edge
  alpha *= pow(smoothstep(1.0, 0.06, uv.y), 1.35);

  // Premultiplied alpha output avoids gray soot fringes on Light Warm Alabaster
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

export function hexToRgbNormalized(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) {
    return [0.09, 0.325, 0.796];
  }
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}
