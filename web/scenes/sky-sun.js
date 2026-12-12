import * as THREE from 'three';
import { breathJS, beatOf, barOf, liveJS, ss, rippleJS, TAU } from '../port/pulse-clock.js';
import { pick } from '../port/seed.js';
import { inLayer, fadeIn } from '../port/layers.js';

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
uniform float uU;
uniform float uShrink;
uniform float uAsc;
uniform float uPeak;
uniform float uBreath;
uniform float uSunCut;
uniform float uSigN;
uniform float uSigM;
varying vec2 vP;
const float PI_ = 3.14159265359;
const float TAU_ = 6.28318530718;
vec3 pal(float t) { return 0.5 + 0.5 * cos(TAU_ * (t + vec3(0.0, 0.33, 0.67))); }
vec3 fire(float t) { return mix(vec3(1.0, 0.8, 0.1), vec3(1.0, 0.25, 0.02), clamp(t, 0.0, 1.0)); }
float fillF(float d, float aa) { return 1.0 - smoothstep(-aa, aa, d); }
float lineF(float d, float w, float aa) { return 1.0 - smoothstep(w * 0.5, w * 0.5 + aa, abs(d)); }
void main() {
  float sec = uSec;
  float rRaw = max(length(vP), 0.001);
  float rInv = pow(31.2, uU) * pow(rRaw, 1.0 - 2.0 * uU) / uShrink;
  float r = rInv / (1.0 + uBreath * 0.03);
  float tm = atan(vP.y, abs(vP.x));
  float aa = clamp(fwidth(rRaw) * 0.9, 0.004, 0.6);
  vec3 col = vec3(0.0);

  float rim = step(2.4, r) * step(r, 2.68);
  float rimDots = lineF(fract(tm / PI_ * 16.0) - 0.5, 0.2, aa) * step(2.4, r) * step(r, 2.68);
  col += fire(0.2) * rim * (0.7 + 0.3 * rimDots);

  float inIris = step(2.7, r) * step(r, 9.0);
  float bx = (r - 2.7) / 0.9;
  float bi = clamp(floor(bx), 0.0, 6.0);
  float bf = fract(bx);
  float sgn = 1.0 - mod(bi, 2.0) * 2.0;
  float fillB = smoothstep(0.08, 0.14, bf) * smoothstep(0.92, 0.86, bf);
  float cellsB = floor(8.0 * (bi + 2.0) * 0.5);
  float rotB = sgn * uSec * TAU_ / (bi * 8.0 + 64.0);
  float fB = fract((tm + rotB) / PI_ * cellsB);
  float dB = length(vec2((fB - 0.5) * r * PI_ / cellsB, (bf - 0.5) * 0.9));
  float radB = 0.24;
  float dotB = step(dB, radB);
  float coreB = step(dB, radB * 0.45);
  vec3 bandCol = mix(fire(bi / 6.0), pal(bi / 6.0), uPeak);
  col += inIris * fillB * bandCol * 0.8;
  col += inIris * (dotB * fire(0.4) + coreB * fire(0.0));

  float roseK = 5.0 / 2.0;
  float dR = 9.0;
  for (int j = 0; j < 4; j++) dR = min(dR, abs(r - (abs(cos(roseK * (tm + TAU_ * float(j)))) * 6.1 + 2.8)));
  float reveal = step(tm / PI_, fract(uBar));
  float rose = lineF(dR, 0.14, aa) * reveal * uAsc * inIris;
  col += rose * pal(tm / PI_ + uSec / 24.0);

  float inRow = step(9.1, r) * step(r, 10.1);
  float cellsR = 16.0;
  float fR = fract((tm - uSec * TAU_ / 80.0) / PI_ * cellsR);
  float dRw = length(vec2((fR - 0.5) * r * PI_ / cellsR, r - 9.6));
  float tOut = step(dRw, 0.44);
  float tCore = step(dRw, 0.2);
  col += inRow * (tOut * fire(0.5) * (1.0 - tCore) + tCore * fire(0.1));

  float tf = (tm + uSec * TAU_ / 96.0) / PI_ * 12.0 + (r - 10.3) * 0.05;
  float tlen = mix(2.7, 1.6, mod(floor(tf), 2.0));
  float tw = abs(fract(tf) - 0.5) * 2.0;
  float tooth = step(10.1, r) * step(tw, max(1.0 - (r - 10.1) / tlen, 0.0));
  col += tooth * mix(fire(0.1), fire(0.9), (r - 10.1) / 2.7);

  float w6 = PI_ / 3.0;
  float a6 = abs(fract(tm / w6) - 0.5) * w6;
  vec2 q = vec2(r * cos(a6), r * sin(a6)) / 0.9;
  vec2 cell = floor(q), fq = fract(q);
  float flip = step(0.5, fract(sin(dot(cell, vec2(7.13, 13.7))) * 43758.5));
  float fx = mix(fq.x, 1.0 - fq.x, flip);
  float dT = min(abs(length(vec2(fx, fq.y)) - 0.5), abs(length(vec2(fx - 1.0, fq.y - 1.0)) - 0.5));
  float truchet = (1.0 - smoothstep(0.05, 0.11, dT)) * uPeak;
  col += truchet * inIris * pal(0.5 + tm / PI_);

  float sn = uSigN, sm = uSigM;
  float wdg = TAU_ / sn;
  float thS = atan(vP.x, vP.y);
  float hS = 1.85 * cos(sm * PI_ / sn), hlS = 1.85 * sin(sm * PI_ / sn);
  float a0 = fract((thS - sm * PI_ / sn + wdg * 0.5) / wdg) * wdg - wdg * 0.5;
  float dS = 9.0;
  for (int j = -2; j <= 2; j++) {
    float aj = a0 + wdg * float(j);
    float px = r * cos(aj), py = r * sin(aj);
    dS = min(dS, length(vec2(px - hS, max(abs(py) - hlS, 0.0))));
  }
  float sigil = (1.0 - smoothstep(0.035, 0.09, dS)) * step(r, 2.3);
  col += sigil * fire(0.15);

  float L = 0.6 + 0.4 * min(1.0, exp(-5.0 * fract(uBeat - r / 9.0)) * uLive + uPeak);
  col *= L;
  float solid = max(step(r, 10.1), tooth) * step(rRaw / uShrink, 13.1);
  float cutA = coreB * inIris * fillB + tCore * inRow;
  float cutB = inIris * step(mod(floor(bi) + floor(uBar / 2.0), 3.0), 0.5);
  float wi = floor(tm / PI_ * 8.0);
  float cutC = step(2.7, r) * step(r, 10.1) * step(abs(wi - mod(floor(uBar), 8.0)), 0.5);
  float holeC = min(1.0, uSunCut < 0.5 ? cutA : (uSunCut < 1.5 ? cutB : cutC));
  if (holeC > 0.5) discard;
  gl_FragColor = vec4(col, max(solid, rim));
}
`;

export function createSun() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSec: { value: 0 }, uBar: { value: 0 }, uBeat: { value: 0 }, uLive: { value: 0 }, uU: { value: 0 },
      uShrink: { value: 1 }, uAsc: { value: 0 }, uPeak: { value: 0 }, uBreath: { value: 0 }, uSunCut: { value: pick(64, 3) }, uSigN: { value: [5, 7, 8, 9][pick(63, 4)] }, uSigM: { value: [2, 3, 3, 4][pick(63, 4)] },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), material);
  mesh.position.set(0, 0, 0);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      const u = material.uniforms;
      const s = fadeIn(sec, 183.35, 186.35);
      u.uSec.value = sec;
      u.uBar.value = barOf(sec);
      u.uBeat.value = beatOf(sec);
      u.uLive.value = liveJS(sec);
      u.uU.value = fadeIn(sec, 180.35, 183.35);
      u.uShrink.value = 1 - s * 0.97;
      u.uAsc.value = sec >= 108.35 && sec < 132.35 ? fadeIn(sec, 108.35, 109.35) : 0;
      u.uPeak.value = sec >= 132.35 && sec < 180.35 ? 1 : 0;
      u.uBreath.value = breathJS(sec) - 1;
      mesh.visible = inLayer('sky', sec);
    },
  };
}
