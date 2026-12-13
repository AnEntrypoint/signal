import * as THREE from 'three';
import { barOf, eyeOpenJS } from '../port/pulse-clock.js';
import { unit } from '../port/seed.js';

function gasketCircles() {
  const out = [], r1 = 1 / (1 + 2 / Math.sqrt(3));
  const O = { k: -1, x: 0, y: 0 };
  const inner = [90, 210, 330].map((a) => ({ k: 1 / r1, x: (1 - r1) * Math.cos((a * Math.PI) / 180), y: (1 - r1) * Math.sin((a * Math.PI) / 180) }));
  const add = (C, l) => { if (1 / C.k > 0.012) out.push([C.x, C.y, 1 / Math.abs(C.k), l]); };
  const fill = (a, b, d, e, l) => {
    const k = 2 * (a.k + b.k + d.k) - e.k;
    const n = { k, x: (2 * (a.k * a.x + b.k * b.x + d.k * d.x) - e.k * e.x) / k, y: (2 * (a.k * a.y + b.k * b.y + d.k * d.y) - e.k * e.y) / k };
    add(n, l);
    if (l < 3) { fill(a, b, n, d, l + 1); fill(a, d, n, b, l + 1); fill(b, d, n, a, l + 1); }
  };
  out.push([0, 0, 1, 0]);
  inner.forEach((C) => add(C, 0));
  const [A, B, C] = inner;
  fill(A, B, C, O, 1); fill(O, A, B, C, 1); fill(O, B, C, A, 1); fill(O, A, C, B, 1);
  return out;
}
const GASKET = gasketCircles();
const GASKET_GLSL = `const int NG = ${GASKET.length};
const vec4 GAS[NG] = vec4[NG](${GASKET.map((c) => `vec4(${c.map((v) => v.toFixed(6)).join(',')})`).join(',')});`;

const FRAG = `
${GASKET_GLSL}
uniform float uSec;
uniform float uBar;
uniform float uOn;
uniform float uDepthSeed;
varying vec2 vP;
const float TAU_ = 6.28318530718;
float rowDots(vec2 p, float rc, float n, float spd, float rad, float ph) {
  float an2 = atan(p.y, p.x) / TAU_ + uSec * spd + ph;
  float q = fract(an2 * n) - 0.5;
  float cw = rc * TAU_ / n;
  float d = sqrt(q * q * cw * cw + (length(p) - rc) * (length(p) - rc));
  return 1.0 - smoothstep(rad - 0.01, rad, d);
}
vec3 A = vec3(0.1, 0.25, 1.0);
vec3 B = vec3(0.5, 0.05, 1.0);
vec3 HOT = vec3(1.0, 0.1, 0.6);
void main() {
  float r = length(vP);
  float an = atan(vP.y, vP.x) / TAU_;
  float aa = max(fwidth(r) * 1.5, 0.01);
  float ph = r * 1.4 + uSec * 0.25;
  float f = fract(ph);
  float on = smoothstep(0.0, aa * 1.4, f) * (1.0 - smoothstep(0.42 - aa * 1.4, 0.42, f));
  float odd = fract(floor(ph) * 0.5) * 2.0;
  vec3 col = mix(A, B, odd) * on * (smoothstep(0.5, 4.6, r) * 0.8 + 0.2);
  float q = fract(an * 12.0 + uSec / 96.0) - 0.5;
  float d = sqrt(q * q * pow(TAU_ * 3.3 / 12.0, 2.0) + (r - 3.3) * (r - 3.3));
  float dots = 1.0 - smoothstep(0.38 - aa, 0.38, d);
  col = mix(col, HOT, dots);
  float far = rowDots(vP, 2.2, 8.0, 0.012, 0.3, uDepthSeed) * 0.45;
  float mid = rowDots(vP, 3.2, 12.0, -0.02, 0.34, uDepthSeed * 0.5) * 0.7;
  col += vec3(0.2, 0.1, 1.0) * far + vec3(1.0, 0.4, 0.1) * mid;
  vec2 gp = vP / 4.4;
  float gw = max(fwidth(gp.x), 0.0005);
  float hw = max(gw * 0.9, 0.008);
  float lvlLit = mod(floor(uBar), 4.0);
  vec3 gcol = vec3(0.0);
  for (int i = 0; i < NG; i++) {
    vec4 C = GAS[i];
    vec2 qq = gp - C.xy;
    float dq = length(qq);
    float rim = 1.0 - smoothstep(hw, hw + gw, abs(dq - C.z));
    float eyeR = C.z > 0.06 ? 1.0 - smoothstep(hw * 0.7, hw * 0.7 + gw, abs(dq - C.z * 0.45)) : 0.0;
    float run = cos(atan(qq.y, abs(qq.x)) * 2.0 + uSec * 0.5) * 0.5 + 0.5;
    vec3 hueC = C.w < 0.5 ? A : (C.w < 1.5 ? mix(A, B, run) : (C.w < 2.5 ? mix(B, HOT, run) : HOT));
    float on2 = (1.0 - smoothstep(0.0, 0.8, abs(lvlLit - C.w))) * 0.75 + 0.35;
    gcol = max(gcol, hueC * max(rim, eyeR * 0.7) * on2);
  }
  float gA = step(r, 4.45);
  float heart = smoothstep(0.7, 0.8, r);
  col = mix(col * heart, gcol, gA);
  gl_FragColor = vec4(col, uOn);
}
`;
const VERT = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export function createPupil() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uBar: { value: 0 }, uOn: { value: 1 }, uDepthSeed: { value: unit(29) } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), material);
  mesh.position.z = 0.05;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      material.uniforms.uSec.value = sec;
      material.uniforms.uBar.value = barOf(sec);
      mesh.visible = eyeOpenJS(sec);
    },
  };
}
