import * as THREE from 'three';
import { inLayer } from '../port/layers.js';
import { breathJS, beatOf, barOf, liveJS } from '../port/pulse-clock.js';
import { backOutJS, riseJS, endJS, kickJS } from '../port/field-clock.js';

const TAU = Math.PI * 2;

function stalkGeometry() {
  const pos = [], uv = [], idx = [];
  const push = (p, u) => { pos.push(p[0], p[1], p[2]); uv.push(u[0], u[1]); return pos.length / 3 - 1; };
  const S = 5, r0 = 0.045, r1 = 0.022;
  for (let s = 0; s < S; s++) {
    const a = (s / S) * TAU, b = ((s + 1) / S) * TAU;
    const A0 = push([Math.cos(a) * r0, 0, Math.sin(a) * r0], [0, 0]);
    const B0 = push([Math.cos(b) * r0, 0, Math.sin(b) * r0], [0, 0]);
    const A1 = push([Math.cos(a) * r1, 1, Math.sin(a) * r1], [0, 1]);
    const B1 = push([Math.cos(b) * r1, 1, Math.sin(b) * r1], [0, 1]);
    idx.push(A0, A1, B1, A0, B1, B0);
  }
  const R = 0.22, LON = 8, LAT = 4;
  const P = (lo, la) => {
    const th = (lo / LON) * TAU, ph = (la / LAT) * Math.PI;
    const y = Math.cos(ph), s = Math.sin(ph);
    return push([Math.cos(th) * s * R, y * R, Math.sin(th) * s * R], [1, y * 0.5 + 0.5]);
  };
  for (let lo = 0; lo < LON; lo++) for (let la = 0; la < LAT; la++) {
    const a = P(lo, la), b = P(lo + 1, la), c = P(lo + 1, la + 1), d = P(lo, la + 1);
    if (la > 0) idx.push(a, b, c);
    if (la < LAT - 1) idx.push(a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function rows() {
  const out = [];
  let row = 0;
  for (let r = 8; r <= 88.01; r += 2.5, row++) {
    const n = Math.round((TAU * r) / 1.62);
    for (let k = 0; k < n; k++) {
      const ang = ((k + (row % 2) * 0.5) / n) * TAU;
      const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      let mul = 1;
      if (z < 20 && z > -34 && Math.abs(x) < 2.5) {
        if (Math.abs(x) < 1.3 || k % 2) continue;
        mul = 0.3;
      }
      out.push(r, ang, row, mul);
    }
  }
  return out;
}

const VERT = `
attribute vec4 polar;
uniform float uSec;
uniform float uBeat;
uniform float uBar;
uniform float uRise;
uniform float uEnd;
uniform float uBreath;
uniform float uLive;
varying float vPart;
varying float vV;
varying float vH;
varying float vKick;
varying float vRow;
float backOut(float x) {
  float k = clamp(x, 0.0, 1.0) - 1.0;
  return k * k * k * 2.70158 + k * k * 1.70158 + 1.0;
}
void main() {
  float r = polar.x, ang = polar.y, row = polar.z, mul = polar.w;
  float kick = exp(-5.0 * fract(uBeat - r / 90.0)) * uLive;
  float wave = sin(r * 0.35 - uBar * 1.5707963 + cos(ang * 8.0) * 1.5) * 0.5 + 0.5;
  float h = (wave * 1.6 + 0.6 + kick * 0.22) * mul;
  float s = backOut((uRise - 1.5 - r) / 4.0) * uEnd;
  float part = uv.x;
  vec3 L = position;
  vec3 bead = vec3(L.x, 0.0, L.z) * (kick * 0.08 + 1.0) + vec3(0.0, L.y + h, 0.0);
  vec3 stem = vec3(L.x, L.y * h, L.z);
  vec3 local = (part > 0.5 ? bead : stem) * s;
  vec3 base = vec3(cos(ang) * r, 0.0, sin(ang) * r) * uBreath;
  vPart = part; vV = uv.y; vH = h; vKick = kick; vRow = row;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(local + base, 1.0);
}
`;

const FRAG = `
varying float vPart;
varying float vV;
varying float vH;
varying float vKick;
varying float vRow;
vec3 hotOf(float i) {
  float k = mod(i, 5.0);
  if (k < 0.5) return vec3(1.0, 0.72, 0.0);
  if (k < 1.5) return vec3(1.0, 0.0, 0.5);
  if (k < 2.5) return vec3(0.03, 0.95, 0.06);
  if (k < 3.5) return vec3(1.0, 0.3, 0.0);
  return vec3(1.0, 0.02, 0.02);
}
void main() {
  vec3 bead = mix(hotOf(vRow), vec3(0.0), step(0.6, vV));
  vec3 stem = vec3(0.9) * step(0.5, fract(vV * vH * 2.5));
  vec3 col = vPart > 0.5 ? bead : stem;
  gl_FragColor = vec4(col * (0.25 + 0.75 * min(1.0, vKick + 0.2)), 1.0);
}
`;

export function createStalks() {
  const pl = rows();
  const count = pl.length / 4;
  const geometry = new THREE.InstancedBufferGeometry();
  const base = stalkGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.setAttribute('uv', base.getAttribute('uv'));
  geometry.setAttribute('polar', new THREE.InstancedBufferAttribute(new Float32Array(pl), 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSec: { value: 0 }, uBeat: { value: 0 }, uBar: { value: 0 }, uRise: { value: 0 }, uEnd: { value: 1 }, uBreath: { value: 1 }, uLive: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      const u = material.uniforms;
      u.uSec.value = sec;
      u.uBeat.value = beatOf(sec);
      u.uBar.value = barOf(sec);
      u.uRise.value = riseJS(sec);
      u.uEnd.value = endJS(sec);
      u.uBreath.value = breathJS(sec);
      u.uLive.value = liveJS(sec);
      mesh.visible = inLayer('stalks', sec);
    },
  };
}
