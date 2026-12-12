import * as THREE from 'three';
import { beatOf, barOf, breathJS, ss, liveJS, TAU, rippleJS } from '../port/pulse-clock.js';
import { inLayer, growEdgeJS, resetEdgeJS } from '../port/layers.js';

const RADIUS = 90, BANDS = 28, BW = RADIUS / BANDS;

const VERT = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = `
uniform float uSec;
uniform float uBar;
uniform float uBeat;
uniform float uLive;
uniform float uR;
uniform float uRf;
uniform float uEnd;
uniform float uUnder;
uniform float uFam;
varying vec2 vP;
const float BW = 3.2142857;
const float TAU_ = 6.28318530718;
vec3 BLUE = vec3(0.1, 0.25, 1.0);
vec3 VIOLET = vec3(0.5, 0.05, 1.0);
vec3 GREEN = vec3(0.03, 0.95, 0.06);
vec3 CYAN = vec3(0.0, 0.8, 0.9);
vec3 WHITE = vec3(0.95, 0.95, 0.95);
vec3 BLACK = vec3(0.0, 0.0, 0.0);
float fillF(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
float lineF(float d, float w, float aa) { return 1.0 - smoothstep(w * 0.5, w * 0.5 + aa, abs(d)); }
vec3 hotOf(float i) {
  float k = mod(i, 5.0);
  if (k < 0.5) return vec3(1.0, 0.72, 0.0);
  if (k < 1.5) return vec3(1.0, 0.0, 0.5);
  if (k < 2.5) return vec3(0.03, 0.95, 0.06);
  if (k < 3.5) return vec3(1.0, 0.3, 0.0);
  return vec3(1.0, 0.02, 0.03);
}
vec3 targetF(float len, float R, vec3 cA, vec3 cB, float aa) {
  return mix(mix(cA * fillF(len - R, aa), BLACK, fillF(len - R * 0.68, aa)), cB, fillF(len - R * 0.42, aa));
}
void main() {
  vec2 p = vP;
  float r = length(p);
  float a = atan(p.y, abs(p.x)) / TAU_;
  float aa = clamp(fwidth(r) * 0.9, 0.004, 0.6);
  float q = r / BW;
  float i = floor(q);
  float dir = mod(i, 2.0) * 2.0 - 1.0;
  float k = mod(i, 6.0);
  float breath = 1.0 + dir * sin(uSec * TAU_ / 12.0) * 0.06;
  float f = clamp((fract(q) - 0.5) * breath + 0.5, 0.0, 1.0);
  float y = f * BW;
  float NS = 8.0;
  float u = a + dir * uSec * 0.01;
  float fam = mod(uFam, 3.0);
  vec3 A = fam < 0.5 ? BLUE : (fam < 1.5 ? GREEN : BLUE);
  vec3 B = fam < 0.5 ? VIOLET : (fam < 1.5 ? CYAN : VIOLET);
  vec3 H = hotOf(uFam + floor(uSec / 12.0));
  vec3 H2 = hotOf(uFam + floor(uSec / 12.0) + 2.0);
  float aaW = aa;
  vec3 col = BLACK;
  if (k < 0.5) {
    float j = floor(f * 3.0);
    float fy = (fract(f * 3.0) - 0.5) * BW / 3.0;
    float n = max(3.0, floor(r * TAU_ / (BW / 3.0)));
    float tc = fract(u * n + j * 0.5) - 0.5;
    float l = length(vec2(tc * r * TAU_ / n, fy));
    float dIns = (abs(f - 0.5) - 0.47) * BW;
    col = mix(A * fillF(dIns, aaW) * (1.0 - fillF(l - 0.58, aaW)), targetF(l, 0.44, H, H2, aaW), fillF(l - 0.44, aaW));
  } else if (k < 1.5) {
    float tc = fract(u * NS) - 0.5;
    float cw = r * TAU_ / NS;
    float d1 = max(abs(tc) - 0.25, -1.0) * cw;
    float dIns = (abs(f - 0.5) - 0.44) * BW;
    float x = tc * cw;
    float l1 = length(vec2(x, (fract(f * 4.0) - 0.5) * BW / 4.0));
    col = mix(WHITE * fillF(max(d1, dIns), aaW), A, fillF(l1 - 0.17, aaW) * fillF(max(d1, dIns), aaW));
  } else if (k < 2.5) {
    float n = max(3.0, floor(r * TAU_ / 2.3));
    float tc = fract(u * n) - 0.5;
    float x = tc * r * TAU_ / n;
    float l2 = length(vec2(x, y - 0.2));
    float d2 = max(l2 - r * TAU_ / n * 0.47, 0.2 - y);
    float con = step(0.5, fract(l2 * 1.7 - uBar * 0.25));
    col = mix(A, B, con) * fillF(d2, aaW) * (1.0 - lineF(d2 + 0.14, 0.07, aaW));
    col = mix(col, targetF(l2, 0.55, H, H2, aaW), fillF(l2 - 0.62, aaW));
  } else if (k < 3.5) {
    float tri = abs(fract(u * NS) - 0.5) * 2.0;
    float d3 = max((f - (0.92 - tri * 0.84)) * BW * 0.55, (0.08 - f) * BW);
    float n = max(3.0, floor(r * TAU_ / 1.6));
    float tcx = fract(u * n) - 0.5;
    float l3 = length(vec2(tcx * r * TAU_ / n, y - BW * 0.33));
    col = mix(WHITE * fillF(d3, aaW), B, fillF(l3 - 0.2, aaW));
  } else if (k < 4.5) {
    float dL = min(abs(f - 0.1), abs(f - 0.9)) * BW - 0.08;
    float g4 = (f - 0.18) / 0.64;
    float inBand = step(0.0, g4) * step(g4, 1.0);
    float n = max(3.0, floor(r * TAU_ / 0.95));
    float tc = fract(u * n) - 0.5;
    float l4 = length(vec2(tc * r * TAU_ / n, (fract(g4 * 2.0) - 0.5) * BW * 0.32));
    col = H * 1.15 * fillF(dL, aaW) + targetF(l4, 0.36, H2, A, aaW) * inBand;
  } else {
    float dI = (abs(f - 0.5) - 0.43) * BW;
    float n = max(3.0, floor(r * TAU_ / 3.3));
    float tc = fract(u * n) - 0.5;
    float l5 = length(vec2(tc * r * TAU_ / n, (f - 0.5) * BW));
    float solid = fillF(dI, aaW) * (1.0 - fillF(l5 - 1.22, aaW));
    float stripe = step(0.5, fract(f * 6.0));
    col = mix(A, B, stripe) * solid + targetF(l5, 0.98, H, H2, aaW);
  }
  float beat = uBeat - r / 90.0;
  float kick = exp(-5.0 * fract(beat)) * uLive;
  float L = 0.55 + 0.45 * min(1.0, kick + step(0.5, fract(uBar * 0.5)) * 0.3);
  vec3 lum = vec3(0.75, 0.82, 1.0) * (col.x * 0.3 + col.y * 0.6 + col.z * 0.1);
  col = mix(lum * 0.06 + 0.004, col, L);
  float grown = fillF(r - uR, aaW);
  float rim = lineF(r - uR, 0.14, aaW) * 1.6;
  vec3 body = col * grown + WHITE * rim;
  float inBloom = step(24.35, uSec) * (1.0 - step(51.35, uSec));
  float inReset = step(96.35, uSec) * (1.0 - step(108.35, uSec));
  float outsideReset = step(uRf, r);
  vec3 lineArt = H * lineF(r - uRf, 0.12, aaW) * 1.4;
  body = mix(body, lineArt, inReset * outsideReset);
  float inward = fract(r / 90.0 + uBar / 3.0);
  float bands = smoothstep(0.0, 0.04, inward) * smoothstep(0.14, 0.05, inward);
  body *= mix(1.0, bands * 0.85 + 0.12, uUnder);
  gl_FragColor = vec4(body * uEnd, 1.0);
}
`;

export function createField() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSec: { value: 0 }, uBar: { value: 0 }, uBeat: { value: 0 }, uLive: { value: 0 }, uR: { value: 0 }, uRf: { value: 999 },
      uEnd: { value: 1 }, uUnder: { value: 0 }, uFam: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 96), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      const u = material.uniforms;
      u.uSec.value = sec;
      u.uBar.value = barOf(sec);
      u.uBeat.value = beatOf(sec);
      u.uLive.value = liveJS(sec);
      u.uR.value = growEdgeJS(sec);
      u.uRf.value = resetEdgeJS(sec);
      u.uEnd.value = 1 - ss(188.5, 192, sec);
      u.uUnder.value = sec >= 108.35 && sec < 180.35 ? 1 : 0;
      u.uFam.value = Math.floor(sec / 12);
      mesh.visible = inLayer('field', sec);
    },
  };
}
