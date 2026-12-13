import * as THREE from 'three';
import { inLayer } from '../port/layers.js';
import { breathJS, beatOf, liveJS } from '../port/pulse-clock.js';
import { backOutJS, endJS, phraseOf } from '../port/field-clock.js';

const TAU = Math.PI * 2;
const RINGS = [[21, 10, 0.25], [42, 14, -0.125], [62, 16, 0.0833333]];

function orbGeometry() {
  const LON = 20, LAT = 12;
  const pos = [], idx = [];
  const P = (lo, la) => {
    const th = (lo / LON) * TAU, ph = (la / LAT) * Math.PI, s = Math.sin(ph);
    pos.push(Math.cos(th) * s, Math.cos(ph), Math.sin(th) * s);
    return pos.length / 3 - 1;
  };
  for (let lo = 0; lo < LON; lo++) for (let la = 0; la < LAT; la++) {
    const a = P(lo, la), b = P(lo + 1, la), c = P(lo + 1, la + 1), d = P(lo, la + 1);
    if (la > 0) idx.push(a, b, c);
    if (la < LAT - 1) idx.push(a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function instances() {
  const rnd = seeded(7);
  const orb = [], turn = [];
  let seed = 0;
  for (const [rad, n, rate] of RINGS) {
    for (let k = 0; k < n / 2; k++, seed++) {
      const size = 0.8 + 1.4 * rnd();
      const height = 3 + 6 * rnd();
      const rr = rad + (rnd() - 0.5) * 5;
      const a0 = -Math.PI / 2 + ((k + 0.5 + (rnd() - 0.5) * 0.4) / (n / 2)) * Math.PI;
      orb.push(rr, a0, size, height + size); turn.push(rate, seed);
      orb.push(rr, Math.PI - a0, size, height + size); turn.push(-rate, seed);
    }
  }
  return { orb, turn, count: orb.length / 4 };
}

const VERT = `
attribute vec4 orb;
attribute vec2 turn;
uniform float uSec;
uniform float uBeat;
uniform float uPhrase;
uniform float uEnd;
uniform float uBreath;
uniform float uLive;
varying vec3 vN;
varying float vKind;
float backOut(float x) {
  float k = clamp(x, 0.0, 1.0) - 1.0;
  return k * k * k * 2.70158 + k * k * 1.70158 + 1.0;
}
void main() {
  float ang = orb.y + turn.x * uPhrase * 6.2831853;
  float appear = backOut((uSec - 36.35 - turn.y * 0.12) / 0.9) * uEnd;
  float kick = exp(-5.0 * fract(uBeat - orb.x / 90.0)) * uLive;
  float bob = 0.15 * sin(uBeat * 0.5) + 0.5 * sin(uBeat * 0.3927 + turn.y);
  vec3 local = position * orb.z * appear * (kick * 0.06 + 1.0);
  vec3 centre = vec3(cos(ang) * orb.x, orb.w + bob, sin(ang) * orb.x) * uBreath;
  vN = normalize(normalMatrix * normal);
  vKind = mod(turn.y, 3.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(local + centre, 1.0);
}
`;

const FRAG = `
varying vec3 vN;
varying float vKind;
vec3 pick(float k, vec3 a, vec3 b, vec3 c) {
  return k < 0.5 ? a : (k < 1.5 ? b : c);
}
void main() {
  float nz = abs(vN.z);
  vec3 rim = pick(vKind, vec3(1.3, 0.5, 0.0), vec3(1.3, 0.95, 0.05), vec3(1.3, 0.5, 0.0));
  vec3 body = pick(vKind, vec3(1.0, 0.3, 0.0), vec3(1.0, 0.03, 0.02), vec3(1.0, 0.7, 0.0));
  vec3 core = pick(vKind, vec3(0.75, 0.02, 0.02), vec3(0.8, 0.0, 0.4), vec3(0.9, 0.2, 0.0));
  vec3 col = rim;
  col = mix(col, vec3(0.0), smoothstep(0.288, 0.312, nz));
  col = mix(col, body, smoothstep(0.358, 0.382, nz));
  col = mix(col, core, smoothstep(0.608, 0.632, nz));
  col = mix(col, body, smoothstep(0.768, 0.792, nz));
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createOrbs() {
  const { orb, turn, count } = instances();
  const geometry = new THREE.InstancedBufferGeometry();
  const base = orbGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.setAttribute('normal', base.getAttribute('position'));
  geometry.setAttribute('orb', new THREE.InstancedBufferAttribute(new Float32Array(orb), 4));
  geometry.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(turn), 2));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uBeat: { value: 0 }, uPhrase: { value: 0 }, uEnd: { value: 1 }, uBreath: { value: 1 }, uLive: { value: 0 } },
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
      u.uPhrase.value = phraseOf(sec);
      u.uEnd.value = endJS(sec);
      u.uBreath.value = breathJS(sec);
      u.uLive.value = liveJS(sec);
      mesh.visible = inLayer('orbs', sec);
    },
  };
}
