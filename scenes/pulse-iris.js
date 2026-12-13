import * as THREE from 'three';
import { EYE_LIB_GLSL } from '../port/eye-lib.glsl.js';
import { unit } from '../port/seed.js';

const FRAG = `
${EYE_LIB_GLSL}
uniform float uSec;
uniform float uOn;
uniform float uCutKind;
uniform float uLite;
varying vec2 vP;
float winG(float sec, float a, float b) { return ss(a - 0.75, a + 0.75, sec) * (1.0 - ss(b - 0.75, b + 0.75, sec)); }
vec3 A = vec3(0.1, 0.25, 1.0);
vec3 B = vec3(0.5, 0.05, 1.0);
vec3 HOT = vec3(1.0, 0.1, 0.6);
vec3 ACC = vec3(0.06, 1.0, 0.1);
vec3 WHITE = vec3(1.0, 1.0, 1.0);
vec3 BLACK = vec3(0.0, 0.0, 0.0);
float SYM = 6.0;
float bandF(float r, float lo, float hi, float aa) {
  return ss(lo - aa, lo, r) * (1.0 - ss(hi - aa, hi, r));
}
vec3 targetF(vec3 base, float an, float rc, float n, float rot, float rad, vec3 outer, vec3 inner, float r, float aa) {
  float q = fract((an + rot) * n) - 0.5;
  q *= (TAU * rc) / n;
  float d = sqrt(q * q + (r - rc) * (r - rc)) / rad;
  float e = aa / rad;
  vec3 o = mix(base, outer, 1.0 - ss(1.0 - e, 1.0, d));
  o = mix(o, BLACK, 1.0 - ss(0.68 - e, 0.68, d));
  return mix(o, inner, 1.0 - ss(0.42 - e, 0.42, d));
}
void main() {
  if (uLite > 0.5) { gl_FragColor = vec4(0.25, 0.15, 0.45, uOn); return; }
  vec2 p = vP;
  float r = length(p);
  float an = atan(p.y, p.x) / TAU;
  float aa = max(fwidth(r) * 1.3, 0.004);
  float sec = uSec;
  float beat = (sec - FIRST_BEAT) * BPM / 60.0;
  float bar = beat / 4.0;
  float phrase = beat / 32.0;
  float rot = phrase * 1.0;
  float nDot = 5.0 * SYM;
  float nDot2 = 6.0 * SYM;
  float nFib = 10.0 * SYM;
  float nTooth = 3.0 * SYM;
  float nCell = 6.0 * SYM;

  vec3 col = BLACK;
  float k = 5.0 / 3.0;
  float ph = (r - 5.3) * k + bar * 0.5;
  float f = fract(ph);
  float duty = 0.5 + sin(sec * TAU / 12.0 + floor(ph) * 3.14159) * 0.2;
  float w = aa * k;
  float ringM = ss(0.0, w, f) * (1.0 - ss(duty - w, duty, f));
  float odd = fract(floor(ph) * 0.5) * 2.0;
  col = mix(col, mix(A * 0.1, mix(A, B, odd), ringM), bandF(r, 5.3, 8.3, aa));
  col = mix(col, WHITE * 1.1, bandF(r, 4.9, 5.3, aa));

  col = targetF(col, an, 8.66, nDot, rot * 0.25, 0.3, WHITE, ACC, r, aa);
  float cell = fract((an - rot * 0.125) * nCell);
  float cellM = ss(0.03, 0.06, cell) * (1.0 - ss(0.47, 0.5, cell));
  float cellV = ss(0.53, 0.56, cell) * (1.0 - ss(0.97, 1.0, cell));
  col = mix(col, A * 0.6 * cellM + B * 0.6 * cellV, bandF(r, 9.06, 9.94, aa));
  col = mix(col, BLACK, bandF(r, 9.44, 9.56, aa));
  col = targetF(col, an, 10.4, nDot2, rot / 6.0, 0.36, HOT * 0.9 + B * 0.1, HOT, r, aa);

  float twist = (r - 10.85) * 0.014 * sin(rot * TAU / 2.0);
  float ff = fract((an + twist - rot * 0.125) * nFib);
  float fib = ss(0.44, 0.5, ff) * (1.0 - ss(0.94, 1.0, ff));
  col = mix(col, WHITE * 0.95 * fib, bandF(r, 10.9, 12.75, aa));

  float wf = abs(fract((an + rot * 0.125) * SYM * 4.0) - 0.5) * 2.0;
  float wh = (13.55 - r) / 0.65;
  float tooth = ss(0.0, 0.06, 1.0 - wf - wh);
  col = mix(col, WHITE * tooth, bandF(r, 12.9, 13.56, aa));

  col = mix(col, HOT * 0.85, bandF(r, 13.7, 13.97, aa));

  float tf = abs(fract((an - rot / 6.0) * nTooth) - 0.5) * 2.0;
  float th = (r - 14.15) / 0.85;
  float outerTooth = ss(0.0, 0.05, 1.0 - tf - th);
  col = mix(col, mix(ACC, HOT, outerTooth), bandF(r, 14.15, 15.01, aa));

  float rk = fract(beat) * 10.0 + 5.0;
  float kr = ss(rk - 1.4, rk - 0.1, r) * (1.0 - ss(rk + 0.1, rk + 0.3, r));
  float power = min(1.0, pow(liveF(sec) * exp(-5.0 * fract(beat)), 0.35));
  float heart = 1.0 - ss(8.2, 8.35, r);
  float lit = max(heart, kr * power);
  col = col * (0.25 + 0.75 * lit);

  float eyeOn = max(winG(sec, 3.35, 57.35), winG(sec, 108.35, 195.0));
  float vMath = 1.0;
  vec2 q0 = p / (vMath * 0.8 + 4.2);
  float sc = 1.0;
  for (int it = 0; it < 3; it++) {
    q0 = fract(q0 * 0.5 + 0.5) * 2.0 - 1.0;
    float kk = (vMath * 0.14 + 1.08) / max(dot(q0, q0), 0.02);
    q0 *= kk;
    sc *= kk;
  }
  float gv = min(abs(q0.y), abs(length(q0) - 1.0)) / sc;
  float mSeed = 1.0 - smoothstep(0.012, 0.022, gv);
  float sx1 = vMath * 0.8 + 1.7;
  float lam = vMath * 0.18 + 0.55;
  float wA = smoothstep(-0.12, 0.12, sin(length(p - vec2(sx1, 0.0)) * TAU / lam - bar * TAU));
  float wB = smoothstep(-0.12, 0.12, sin(length(p - vec2(-sx1, 0.0)) * TAU / lam - bar * TAU));
  float mPulse = abs(wA - wB);
  float Rinv = mix(8.5, 5.0, smoothstep(180.35, 192.0, sec));
  float ri = Rinv * Rinv / r * 1.5;
  float mRet = step(fract(ri), 0.5) * step(fract(an * (vMath * 8.0 + 16.0) + floor(ri) * 0.5), 0.5);
  float wSeed = winG(sec, 0.0, 12.35), wPulse = winG(sec, 12.35, 24.35), wRet = winG(sec, 180.35, 198.0);
  float leadW = min(wSeed + wPulse + wRet, 1.0);
  float leadM = min(mSeed * wSeed + mPulse * wPulse + mRet * wRet, 1.0);
  vec3 Ac = mix(A, B, step(0.0, abs(p.x) - r * 0.6));
  col = mix(col, mix(col, mix(A * 0.08, Ac, leadM), leadW), bandF(r, 5.3, 8.3, aa));
  float hk = floor((r - 5.4) / 0.4);
  float bf2 = floor(bar);
  float cutRing = step(mod(hk + bf2, 4.0), 0.5);
  float sect = floor((atan(p.y, abs(p.x)) / TAU + 0.25) * 16.0);
  float cutWedge = step(mod(sect + bf2, 4.0), 0.5);
  float cutCheck = step(mod(hk + sect + bf2, 2.0), 0.5) * step(mod(hk, 3.0), 0.5);
  float cutSel = uCutKind < 0.5 ? cutRing : (uCutKind < 1.5 ? cutWedge : cutCheck);
  float hole = step(5.4, r) * step(r, 9.0) * cutSel * step(12.35, sec);
  gl_FragColor = vec4(col, uOn * eyeOn * (1.0 - hole));
}
`;

const VERT = `
uniform float uSec;
varying vec2 vP;
${EYE_LIB_GLSL}
void main() {
  vP = position.xy;
  float s = breathF(uSec);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * s, 0.0, 1.0);
}
`;

export function createIris() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uOn: { value: 1 }, uCutKind: { value: Math.floor(unit(28) * 3) }, uLite: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(31, 31), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) { material.uniforms.uSec.value = sec; },
  };
}
