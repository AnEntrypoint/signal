import * as THREE from 'three';
import { breathJS, barOf } from '../port/pulse-clock.js';
import { inLayer } from '../port/layers.js';

const AXIS_Y = 15, RAD = 6, Z0 = -36, Z1 = -336, TAU = Math.PI * 2;
const GATES = 50;

function wallGeometry() {
  const N = 48, M = 40;
  const pos = [], dep = [], idx = [];
  for (let j = 0; j <= M; j++) {
    const z = Z0 + ((Z1 - Z0) * j) / M;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      pos.push(Math.cos(a) * RAD, AXIS_Y + Math.sin(a) * RAD, z);
      dep.push(Z0 - z);
    }
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + ((i + 1) % N), c = (j + 1) * N + ((i + 1) % N), d = (j + 1) * N + i;
    idx.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('depth', new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  return g;
}

function gateGeometry() {
  const N = 96, pos = [], dep = [], idx = [];
  for (let k = 0; k < GATES; k++) {
    const z = Z1 + 3 + 6 * k;
    const base = pos.length / 3;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      pos.push(Math.cos(a) * 3.8, AXIS_Y + Math.sin(a) * 3.8, z);
      dep.push(Z0 - z);
      pos.push(Math.cos(a) * 5.8, AXIS_Y + Math.sin(a) * 5.8, z);
      dep.push(Z0 - z);
    }
    for (let i = 0; i < N; i++) {
      const p = base + 2 * i, q = base + 2 * ((i + 1) % N);
      idx.push(p, p + 1, q + 1, p, q + 1, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('depth', new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  return g;
}

function coreGeometry() {
  const N = 64, pos = [], dep = [], idx = [];
  pos.push(0, AXIS_Y, Z1); dep.push(Z0 - Z1);
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    pos.push(Math.cos(a) * RAD, AXIS_Y + Math.sin(a) * RAD, Z1);
    dep.push(Z0 - Z1);
  }
  for (let i = 0; i < N; i++) idx.push(0, i + 1, i + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('depth', new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  return g;
}

const VERT = `
attribute float depth;
uniform float uBreath;
uniform float uPinch;
uniform float uDw;
uniform float uPf;
varying float vDepth;
varying float vAng;
float ss2(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
void main() {
  vDepth = depth;
  vAng = atan(position.y - 15.0, position.x) / 6.2831853;
  float x = (depth - uDw) / 18.0;
  float g = exp(-x * x) * ss2(0.0, 0.2, uPf) * ss2(1.0, 0.8, uPf) * uPinch;
  float s = (1.0 - 0.62 * g) * uBreath;
  vec3 p = vec3(position.x * s, (position.y - 15.0) * s + 15.0, position.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAG = `
uniform float uSec;
uniform float uBar;
uniform float uFlight;
uniform float uOn;
uniform float uTruchet;
varying float vDepth;
varying float vAng;
void main() {
  float ph = vDepth / 72.0 - mix(uSec / 24.0, uSec / 4.0, uFlight);
  float d = abs(fract(ph) - 0.5) * 2.0;
  float sweep = smoothstep(0.5, 0.58, d);
  vec3 graph = vec3(0.012, 0.012, 0.04);
  vec3 blue = vec3(0.02, 0.07, 1.0), violet = vec3(0.38, 0.0, 1.0), hot = vec3(1.0, 0.02, 0.03);
  vec3 body = mod(floor(vDepth / 12.0), 2.0) < 0.5 ? blue : violet;
  vec3 accent = mod(floor(vDepth / 36.0), 4.0) < 0.5 ? hot : body;
  vec3 lit = mix(body, accent, step(0.5, mod(floor(vDepth / 6.0), 3.0)) * 0.6);
  vec3 colr = mix(graph, lit, sweep);
  vec2 tq = vec2(vAng * 16.0, vDepth / 6.0);
  vec2 cl = floor(tq);
  vec2 fq = fract(tq);
  float flip = step(0.5, fract(sin(dot(cl, vec2(12.9898, 78.233))) * 43758.5453));
  fq.x = mix(fq.x, 1.0 - fq.x, flip);
  float dT = min(abs(length(fq) - 0.5), abs(length(fq - 1.0) - 0.5));
  float arc = (1.0 - smoothstep(0.05, 0.11, dT)) * uTruchet;
  colr = mix(colr, hot, arc);
  gl_FragColor = vec4(colr, uOn);
}
`;

function layer(geometry, side, truchet) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSec: { value: 0 }, uBar: { value: 0 }, uFlight: { value: 0 }, uOn: { value: 1 }, uBreath: { value: 1 },
      uPinch: { value: 0 }, uDw: { value: 150 }, uPf: { value: 0 }, uTruchet: { value: truchet ? 0 : 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material, truchet };
}

export function createTunnel() {
  const wall = layer(wallGeometry(), THREE.BackSide, true);
  const gates = layer(gateGeometry(), THREE.DoubleSide, false);
  const core = layer(coreGeometry(), THREE.DoubleSide, false);
  const group = new THREE.Group();
  group.add(wall.mesh, gates.mesh, core.mesh);
  const layers = [wall, gates, core];
  return {
    mesh: group,
    update(sec) {
      const ph = Math.floor(sec / 12);
      const pf = (sec / 12) % 1;
      const dealt = (id) => ((id - 2 * ph + 60) % 6) < 2;
      const dw = ((0.5 + ph * 0.37) % 1) * 150 + 70;
      group.visible = inLayer('tunnel', sec);
      for (const L of layers) {
        const u = L.material.uniforms;
        u.uSec.value = sec;
        u.uBar.value = barOf(sec);
        u.uFlight.value = sec >= 60.35 ? 1 : 0;
        u.uBreath.value = breathJS(sec);
        u.uPinch.value = dealt(0) ? 1 : 0;
        u.uDw.value = dw;
        u.uPf.value = pf;
        u.uTruchet.value = L.truchet && dealt(5) ? 1 : 0;
      }
    },
  };
}
