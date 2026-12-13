import * as THREE from 'three';
import { beatOf, barOf, liveJS, ss } from '../port/pulse-clock.js';
import { pick } from '../port/seed.js';
import { inLayer, growEdgeJS, resetEdgeJS } from '../port/layers.js';

const RADIUS = 90;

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
uniform float uSeedDeal;
varying vec2 vP;
const float BW = 3.2142857;
const float TAU_ = 6.28318530718;
const float PC = 1.25;
const float GA = 0.38196601125;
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
vec3 shadeF(vec3 col, float L) {
  float lum = min(col.x * 0.3 + col.y * 0.6 + col.z * 0.1, 1.0);
  return mix(vec3(0.75, 0.82, 1.0) * (lum * 0.06 + 0.004), col, L);
}
float FIBV(int q) {
  if (q == 0) return 3.0;
  if (q == 1) return 5.0;
  if (q == 2) return 8.0;
  if (q == 3) return 13.0;
  if (q == 4) return 21.0;
  if (q == 5) return 34.0;
  if (q == 6) return 55.0;
  if (q == 7) return 89.0;
  if (q == 8) return 144.0;
  return 233.0;
}
float eOf(float F) { float x = F * GA; return x - floor(x + 0.5); }
float turnOf(float n) { return fract(n * GA); }
void tryPair(float P, float Q, float r, float a, float s, inout float bestD, inout float bestN) {
  float eP = eOf(P), eQ = eOf(Q), det = P * eQ - Q * eP;
  float ca = floor((s * eQ - a * Q) / det), cb = floor((a * P - s * eP) / det);
  for (int ii = 0; ii < 2; ii++) {
    for (int jj = 0; jj < 2; jj++) {
      float n = max(1.0, floor((ca + float(ii)) * P + (cb + float(jj)) * Q + 0.5));
      float dr = r - sqrt(n) * PC;
      float dt = (fract(a - turnOf(n) + 0.5) - 0.5) * r * TAU_;
      float dd = dr * dr + dt * dt;
      if (dd < bestD) { bestD = dd; bestN = n; }
    }
  }
}
vec2 fold7(vec2 z) {
  float rr = length(z);
  float PI7 = 0.44879895;
  float af = abs(mod(atan(z.y, z.x) + PI7 + TAU_, TAU_ / 7.0) - PI7);
  return rr * vec2(cos(af), sin(af));
}
vec3 hypF(vec2 p, vec3 A, vec3 B, vec3 H, float sec, float bar, float aa, out float genO) {
  float PI7 = 0.44879895;
  float HQ = sqrt(0.25 - pow(sin(PI7), 2.0));
  float HD = 0.5 / HQ, HR = sin(PI7) / HQ;
  vec2 z = vec2(p.y, p.x) / 90.0;
  float r02 = dot(z, z);
  float tM = sin(sec * TAU_ / 24.0) * 0.3;
  float nX = z.x + tM, dX = tM * z.x + 1.0, dY = tM * z.y;
  float dn = dX * dX + dY * dY;
  z = vec2((nX * dX + z.y * dY) / dn, (z.y * dX - nX * dY) / dn);
  float gen = 0.0;
  for (int it = 0; it < 7; it++) {
    z = fold7(z);
    float dx = z.x - HD;
    float dd = max(dx * dx + z.y * z.y, 1e-5);
    float ins = step(dd, HR * HR);
    float kk = HR * HR / dd;
    z = mix(z, vec2(dx * kk + HD, z.y * kk), ins);
    gen += ins;
  }
  z = fold7(z);
  float hs = max(1.0 - r02, 0.0) / max(1.0 - dot(z, z), 0.05) * 90.0;
  float dEdge = (length(z - vec2(HD, 0.0)) - HR) * hs;
  float dSpoke = min(z.y, abs(z.x * sin(PI7) - z.y * cos(PI7))) * hs;
  float dHub = length(z) * hs;
  float rimFade = smoothstep(0.02, 0.14, 1.0 - r02);
  float genOn = 1.0 - step((sec - 96.35) / 0.75, gen);
  float genLit = mod(gen - floor(bar), 4.0) < 0.5 ? 1.25 : 0.3;
  vec3 drift = mix(A, B, sin((z.y * 9.0 + gen * 0.37 + sec / 24.0) * TAU_) * 0.5 + 0.5);
  float wgt = (sin(z.y * 37.0 + gen * 1.7) * 0.5 + 0.5) * 0.09 + 0.04;
  float dEdgeW = dEdge + sin(z.y * 23.0 + z.x * 17.0 + sec * 0.4) * 0.06;
  vec3 hyp = drift * lineF(dEdgeW, wgt, aa) * genLit
    + B * lineF(dSpoke, 0.03, aa) * 0.22
    + targetF(dHub, 0.9, H, A, aa) * genLit;
  genO = gen;
  return hyp * rimFade * genOn;
}
float armLit(float bestN, float F, float k) {
  float x = mod(bestN + F * 400.0 - k, F);
  return step(mod(2.0 * x, F), 0.5);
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
  vec3 col = BLACK;
  if (k < 0.5) {
    float j = floor(f * 3.0);
    float fy = (fract(f * 3.0) - 0.5) * BW / 3.0;
    float n = max(3.0, floor(r * TAU_ / (BW / 3.0)));
    float tc = fract(u * n + j * 0.5) - 0.5;
    float l = length(vec2(tc * r * TAU_ / n, fy));
    float dIns = (abs(f - 0.5) - 0.47) * BW;
    col = mix(A * fillF(dIns, aa) * (1.0 - fillF(l - 0.58, aa)), targetF(l, 0.44, H, H2, aa), fillF(l - 0.44, aa));
  } else if (k < 1.5) {
    float tc = fract(u * NS) - 0.5;
    float cw = r * TAU_ / NS;
    float d1 = max(abs(tc) - 0.25, -1.0) * cw;
    float dIns = (abs(f - 0.5) - 0.44) * BW;
    float x = tc * cw;
    float l1 = length(vec2(x, (fract(f * 4.0) - 0.5) * BW / 4.0));
    col = mix(WHITE * fillF(max(d1, dIns), aa), A, fillF(l1 - 0.17, aa) * fillF(max(d1, dIns), aa));
  } else if (k < 2.5) {
    float n = max(3.0, floor(r * TAU_ / 2.3));
    float tc = fract(u * n) - 0.5;
    float x = tc * r * TAU_ / n;
    float l2 = length(vec2(x, y - 0.2));
    float d2 = max(l2 - r * TAU_ / n * 0.47, 0.2 - y);
    float con = step(0.5, fract(l2 * 1.7 - uBar * 0.25));
    col = mix(A, B, con) * fillF(d2, aa) * (1.0 - lineF(d2 + 0.14, 0.07, aa));
    col = mix(col, targetF(l2, 0.55, H, H2, aa), fillF(l2 - 0.62, aa));
  } else if (k < 3.5) {
    float tri = abs(fract(u * NS) - 0.5) * 2.0;
    float d3 = max((f - (0.92 - tri * 0.84)) * BW * 0.55, (0.08 - f) * BW);
    float n = max(3.0, floor(r * TAU_ / 1.6));
    float tcx = fract(u * n) - 0.5;
    float l3 = length(vec2(tcx * r * TAU_ / n, y - BW * 0.33));
    col = mix(WHITE * fillF(d3, aa), B, fillF(l3 - 0.2, aa));
  } else if (k < 4.5) {
    float dL = min(abs(f - 0.1), abs(f - 0.9)) * BW - 0.08;
    float g4 = (f - 0.18) / 0.64;
    float inBand = step(0.0, g4) * step(g4, 1.0);
    float n = max(3.0, floor(r * TAU_ / 0.95));
    float tc = fract(u * n) - 0.5;
    float l4 = length(vec2(tc * r * TAU_ / n, (fract(g4 * 2.0) - 0.5) * BW * 0.32));
    col = H * 1.15 * fillF(dL, aa) + targetF(l4, 0.36, H2, A, aa) * inBand;
  } else {
    float dI = (abs(f - 0.5) - 0.43) * BW;
    float n = max(3.0, floor(r * TAU_ / 3.3));
    float tc = fract(u * n) - 0.5;
    float l5 = length(vec2(tc * r * TAU_ / n, (f - 0.5) * BW));
    float solid = fillF(dI, aa) * (1.0 - fillF(l5 - 1.22, aa));
    float stripe = step(0.5, fract(f * 6.0));
    col = mix(A, B, stripe) * solid + targetF(l5, 0.98, H, H2, aa);
  }

  float jb = floor(f * 2.0);
  float fyb = (fract(f * 2.0) - 0.5) * BW / 2.0;
  float ri = i * 2.0 + jb;
  float shp = mod(ri, 4.0);
  float nb = max(3.0, floor(r * TAU_ / 1.55));
  float xb = (fract(u * nb + jb * 0.5) - 0.5) * r * TAU_ / nb;
  float tB = fyb + 0.12;
  float ttB = tB > 0.0 ? tB * 0.6 : tB;
  float sdB = shp < 0.5 ? length(vec2(xb, fyb)) - 0.5
    : (shp < 1.5 ? max(abs(xb), abs(fyb)) - 0.42
    : (shp < 2.5 ? max(abs(fyb + abs(xb) * 0.8) - 0.2 - 0.16, abs(xb) - 0.5)
    : length(vec2(xb * (max(tB, 0.0) * 3.0 + 1.0), ttB)) - 0.38));
  vec3 rowC = shp < 0.5 ? A : (shp < 1.5 ? H : (shp < 2.5 ? B : H2));
  float capB = fillF(length(vec2(xb + 0.13, fyb - 0.13)) - 0.11, aa) * fillF(sdB + 0.1, aa);
  vec3 colBd = mix(mix(rowC * fillF(sdB, aa), BLACK, lineF(sdB + 0.13, 0.035, aa)), WHITE, capB);

  float bump = cos(a * TAU_ * NS) * sin(r * 0.21 - uSec * TAU_ / 48.0 * dir);
  float phO = r * 0.45 + bump * 1.1;
  float fO = fract(phO);
  float s1 = fillF((abs(fO - 0.5) - 0.25) * 2.2, aa);
  float s2 = step(fract(a * NS * 4.0 + bump * 0.35), 0.5);
  float opM = bump > 0.3 ? abs(s1 - s2) : s1;
  vec3 colOp = mix(WHITE * opM, A * opM, fillF((abs(fO - 0.5) - 0.045) * 2.2, aa));

  float eM = sin(uSec * TAU_ / 48.0) * 2.5 + 4.0;
  float m1 = fillF(-(abs(fract(length(vec2(p.x, p.y - eM)) / 0.9) - 0.5) - 0.3) * 0.9, aa);
  float m2 = fillF(-(abs(fract(length(vec2(p.x, p.y + eM)) / 0.9) - 0.5) - 0.3) * 0.9, aa);
  vec3 colMo = A * m1 + B * m2 + H * m1 * m2 * 0.7;

  float SA = BW / 2.0;
  float nA = max(3.0, floor(r * TAU_ / SA));
  float gx = (fract(u * nA + jb * 0.5) - 0.5) * r * TAU_ / nA / SA;
  float gy = fyb / SA;
  float ax = abs(gx), ay = abs(gy);
  float crossA = min(max(ax - 0.11, ay - 0.4), min(max(ax - 0.25, ay - 0.25), max(ax - 0.4, ay - 0.11)));
  float pyrA = min(max(ax - 0.42, abs(gy + 0.32) - 0.09), min(max(ax - 0.31, abs(gy + 0.14) - 0.09), min(max(ax - 0.2, abs(gy - 0.04) - 0.09), max(ax - 0.09, abs(gy - 0.23) - 0.1))));
  float azK = mod(ri, 2.0);
  float sdA = (azK < 0.5 ? crossA : pyrA) * SA;
  vec3 TEAL = vec3(0.0, 0.85, 0.62), BLU = vec3(0.02, 0.12, 1.0);
  vec3 colAz = mix(BLU * fillF(sdA, aa) * 0.55, TEAL, lineF(sdA, 0.07, aa)) + TEAL * lineF(sdA + 0.17, 0.03, aa) * 0.7;

  float zone = min(2.0, floor(r / 30.0));
  float phI = max(0.0, floor((uSec - 0.35) / 12.0));
  float vi = mod(phI + zone + uSeedDeal, 5.0);
  vec3 deckCol = vi < 0.5 ? col : (vi < 1.5 ? colBd : (vi < 2.5 ? colOp : (vi < 3.5 ? colMo : colAz)));

  float kick = exp(-5.0 * fract(uBeat - r / 90.0)) * uLive;
  float L = 0.55 + 0.45 * min(1.0, kick + step(0.5, fract(uBar * 0.5)) * 0.3);
  vec3 bandShaded = shadeF(deckCol, L);

  float inBloom = step(24.35, uSec) * (1.0 - step(48.35, uSec));
  float s = r * r / (PC * PC);
  float keyF = r * 2.37 / PC;
  float Fa = 3.0, Fb = 5.0, Fc = 8.0;
  for (int qq = 2; qq < 9; qq++) {
    float on = step(FIBV(qq), keyF);
    Fa = mix(Fa, FIBV(qq - 1), on);
    Fb = mix(Fb, FIBV(qq), on);
    Fc = mix(Fc, FIBV(qq + 1), on);
  }
  float bestD = 1e6, bestN = 1.0;
  tryPair(Fa, Fb, r, a, s, bestD, bestN);
  tryPair(Fb, Fc, r, a, s, bestD, bestN);
  float lp = sqrt(bestD);
  float stepI = floor(uBar) + 4000.0;
  float a13 = armLit(bestN, 13.0, stepI);
  float a21 = armLit(bestN, 21.0, -stepI + 8000.0);
  float a34 = armLit(bestN, 34.0, stepI * 2.0);
  vec3 beadC = a13 > 0.5 ? targetF(lp, 0.62, H, H2, aa) : (a21 > 0.5 ? targetF(lp, 0.62, A, H, aa) : targetF(lp, 0.62, B, A, aa));
  float b0 = 24.35;
  float on21 = smoothstep(b0 + 6.0, b0 + 7.5, uSec);
  float on34 = smoothstep(b0 + 12.0, b0 + 13.5, uSec);
  float kl = exp(-5.0 * fract(uBeat - r / 90.0)) * uLive;
  float pL = max(a13, max(a21 * on21, a34 * on34));
  pL = max(pL, pow(kl, 8.0) * 0.7);
  vec3 phyBody = shadeF(beadC, pL) * (kl * 0.25 + 1.0);

  vec3 body = mix(bandShaded, phyBody, inBloom);

  float grown = fillF(r - uR, aa);
  float rim = lineF(r - uR, 0.14, aa) * 1.6;
  body = body * grown + WHITE * rim;
  float inReset = step(96.35, uSec) * (1.0 - step(108.35, uSec));
  float outsideReset = step(uRf, r);
  float genB = 0.0;
  vec3 tiling = hypF(p, A, B, H, uSec, uBar, aa, genB);
  float rsB = uSec - 96.35;
  float beadKeep = (1.0 - smoothstep(genB * 0.75 + 0.75, genB * 0.75 + 3.5, rsB)) * smoothstep(-1.0, 0.0, rsB);
  tiling += phyBody * beadKeep * 0.85;
  body = mix(body, tiling, outsideReset * inReset);
  float inward = fract(r / 90.0 + uBar / 3.0);
  float bands = smoothstep(0.0, 0.04, inward) * smoothstep(0.14, 0.05, inward);
  body *= mix(1.0, bands * 0.85 + 0.12, uUnder);
  float ov = mod(max(0.0, floor((uSec - 0.35) / 12.0)), 3.0);
  float gg = step(ov, 0.5) * (1.0 - inBloom);
  float lumG = min(body.x * 0.3 + body.y * 0.6 + body.z * 0.1, 1.0);
  vec3 graphite = vec3(0.75, 0.82, 1.0) * (lumG * 0.1) + 0.004;
  float teethG = fillF(max((f - (0.92 - abs(fract(u * NS) - 0.5) * 2.0 * 0.84)) * BW * 0.55, (0.08 - f) * BW), aa);
  vec3 goldC = vec3(1.0, 0.62, 0.05) * teethG * (0.1 + 0.9 * L);
  body = mix(body, graphite + goldC, gg);
  float Rm = fract(uSec / 24.0) * 70.0 + 12.0 + cos(a * TAU_ * NS) * 5.0;
  float dith = fract(sin(dot(p, vec2(91.7, 57.3))) * 43758.5);
  float soft = step(dith * 0.9 + 0.05, 1.0 - smoothstep(2.0, 6.0, abs(r - Rm)));
  float maskOn = step(1.5, ov) * (1.0 - step(2.5, ov)) * (1.0 - inBloom);
  if (maskOn * soft > 0.5) discard;
  gl_FragColor = vec4(body * uEnd, 1.0);
}
`;

export function createField() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSec: { value: 0 }, uBar: { value: 0 }, uBeat: { value: 0 }, uLive: { value: 0 }, uR: { value: 0 }, uRf: { value: 999 },
      uEnd: { value: 1 }, uUnder: { value: 0 }, uFam: { value: 0 }, uSeedDeal: { value: pick(18, 5) },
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
