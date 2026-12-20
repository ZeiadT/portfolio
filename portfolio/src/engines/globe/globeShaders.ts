import * as THREE from 'three';
import type { GlobeRgb } from './types';

export const GLOBE_BACKDROP_VERT = /* glsl */ `
varying vec2 vLocalPos;

void main() {
  vLocalPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GLOBE_BACKDROP_FRAG = /* glsl */ `
precision highp float;

uniform float uRadius;
uniform vec3 uBaseColor;
uniform vec3 uGlowColor;
uniform float uOpacity;
uniform float uLightMode;

varying vec2 vLocalPos;

void main() {
  float r = length(vLocalPos) / max(uRadius, 0.001);
  if (r > 1.35) {
    discard;
  }

  float edgeMask = 1.0 - smoothstep(0.985, 1.015, r);
  float nz = sqrt(max(0.0, 1.0 - min(r * r, 1.0)));

  float lm = clamp(uLightMode, 0.0, 1.0);
  vec3 darkSphere = uBaseColor * (pow(nz, 0.4) * 0.25 + 0.08) + pow(1.0 - nz, 4.0) * uGlowColor * 1.4;
  vec3 lightSphere = mix(uGlowColor, uBaseColor, pow(nz, 0.35)) - pow(1.0 - nz, 3.0) * 0.03;
  vec3 sphereColor = mix(darkSphere, lightSphere, lm);

  float haloDist = max(0.0, r - 1.0);
  float halo = exp(-haloDist * 7.5) * 0.35 * (1.0 - smoothstep(1.0, 1.35, r));

  vec3 haloRgb = mix(uGlowColor * halo, uGlowColor, lm);
  float haloAlpha = halo * mix(1.0, 0.35, lm);
  vec3 color = mix(haloRgb, sphereColor, edgeMask);
  float alpha = max(edgeMask * 0.94, haloAlpha) * uOpacity;

  gl_FragColor = vec4(color, alpha);
}
`;

export const GLOBE_DOTS_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aAccent;

uniform float uPhi;
uniform float uTheta;
uniform float uRadius;
uniform float uDotSize;
uniform float uPixelRatio;
uniform float uMapBrightness;
uniform float uDiffuse;
uniform float uLightMode;

varying vec3 vColor;
varying float vAlpha;
varying float vShade;

void main() {
  float cosPhi = cos(uPhi);
  float sinPhi = sin(uPhi);
  float cosTheta = cos(uTheta);
  float sinTheta = sin(uTheta);

  // Rotate around Y by phi
  float x1 = position.x * cosPhi + position.z * sinPhi;
  float z1 = -position.x * sinPhi + position.z * cosPhi;
  float y1 = position.y;

  // Tilt around X by theta (positive tilts North Pole toward viewer)
  float y2 = y1 * cosTheta - z1 * sinTheta;
  float z2 = y1 * sinTheta + z1 * cosTheta;

  if (z2 < -0.05) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vColor = aColor;
    vAlpha = 0.0;
    vShade = 0.0;
    return;
  }

  float limb = clamp(z2, 0.0, 1.0);
  float brightnessFactor = pow(limb, clamp(uMapBrightness * 0.14, 0.25, 1.5));
  float darkBaseShade = mix(0.35, 0.9 + 0.2 * uDiffuse, brightnessFactor);
  float lightBaseShade = mix(0.84, 1.0, brightnessFactor);
  float baseShade = mix(darkBaseShade, lightBaseShade, clamp(uLightMode, 0.0, 1.0));
  float accentShade = mix(0.75, 1.15, brightnessFactor);

  vColor = aColor;
  vAlpha = smoothstep(-0.05, 0.22, z2);
  vShade = mix(baseShade, accentShade, aAccent);

  vec4 mvPos = modelViewMatrix * vec4(x1 * uRadius, y2 * uRadius, 0.01, 1.0);
  gl_Position = projectionMatrix * mvPos;
  gl_PointSize = uDotSize * uPixelRatio * (0.85 + 0.15 * limb);
}
`;

export const GLOBE_DOTS_FRAG = /* glsl */ `
precision highp float;

uniform float uOpacity;

varying vec3 vColor;
varying float vAlpha;
varying float vShade;

void main() {
  if (vAlpha <= 0.001) {
    discard;
  }

  float dist = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float circleMask = 1.0 - smoothstep(0.68, 1.0, dist);
  if (circleMask <= 0.001) {
    discard;
  }

  gl_FragColor = vec4(vColor * vShade, circleMask * vAlpha * uOpacity);
}
`;

export interface GlobeBackdropMaterialConfig {
  radius: number;
  baseColor: GlobeRgb;
  glowColor: GlobeRgb;
  opacity: number;
  lightMode?: number;
}

export function createGlobeBackdropMaterial(
  config: GlobeBackdropMaterialConfig
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: GLOBE_BACKDROP_VERT,
    fragmentShader: GLOBE_BACKDROP_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uRadius: { value: config.radius },
      uBaseColor: { value: new THREE.Vector3(...config.baseColor) },
      uGlowColor: { value: new THREE.Vector3(...config.glowColor) },
      uOpacity: { value: config.opacity },
      uLightMode: { value: config.lightMode ?? 1.0 },
    },
  });
}

export interface GlobeDotsMaterialConfig {
  phi: number;
  theta: number;
  radius: number;
  dotSize: number;
  pixelRatio: number;
  mapBrightness: number;
  diffuse: number;
  opacity: number;
  lightMode?: number;
}

export function createGlobeDotsMaterial(config: GlobeDotsMaterialConfig): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: GLOBE_DOTS_VERT,
    fragmentShader: GLOBE_DOTS_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uPhi: { value: config.phi },
      uTheta: { value: config.theta },
      uRadius: { value: config.radius },
      uDotSize: { value: config.dotSize },
      uPixelRatio: { value: config.pixelRatio },
      uMapBrightness: { value: config.mapBrightness },
      uDiffuse: { value: config.diffuse },
      uOpacity: { value: config.opacity },
      uLightMode: { value: config.lightMode ?? 1.0 },
    },
  });
}
