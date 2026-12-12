import * as THREE from 'three';
import { inLayer } from '../port/layers.js';
import { breathJS, barOf, beatOf } from '../port/pulse-clock.js';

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
varying float vDepth;
void main() {
  vDepth = depth;
  vec3 p = vec3(position.x, position.y, position.z);
  p.xy = (p.xy - vec2(0.0, 15.0)) * uBreath + vec2(0.0, 15.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAG = `
uniform float uSec;
uniform float uBar;
uniform float uFlight;
uniform float uOn;
varying float vDepth;
void main() {
  float ph = vDepth / 72.0 - mix(uSec / 24.0, uSec / 4.0, uFlight);
  float d = abs(fract(ph) - 0.5) * 2.0;
  float sweep = smoothstep(0.5, 0.58, d);
  vec3 graph = vec3(0.012, 0.012, 0.04);
  vec3 blue = vec3(0.02, 0.07, 1.0), violet = vec3(0.38, 0.0, 1.0), hot = vec3(1.0, 0.02, 0.03);
  vec3 body = mod(floor(vDepth / 12.0), 2.0) < 0.5 ? blue : violet;
  vec3 accent = mod(floor(vDepth / 36.0), 4.0) < 0.5 ? hot : body;
  vec3 lit = mix(body, accent, step(0.5, mod(floor(vDepth / 6.0), 3.0)) * 0.6);
  gl_FragColor = vec4(mix(graph, lit, sweep), uOn);
}
`;

function layer(geometry, side) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uBar: { value: 0 }, uFlight: { value: 0 }, uOn: { value: 1 }, uBreath: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material };
}

export function createTunnel() {
  const wall = layer(wallGeometry(), THREE.BackSide);
  const gates = layer(gateGeometry(), THREE.DoubleSide);
  const core = layer(coreGeometry(), THREE.DoubleSide);
  const group = new THREE.Group();
  group.add(wall.mesh, gates.mesh, core.mesh);
  const layers = [wall, gates, core];
  return {
    mesh: group,
    update(sec) {
      group.visible = inLayer('tunnel', sec);
      for (const L of layers) {
        L.material.uniforms.uSec.value = sec;
        L.material.uniforms.uBar.value = barOf(sec);
        L.material.uniforms.uFlight.value = sec >= 60.35 ? 1 : 0;
        L.material.uniforms.uBreath.value = breathJS(sec);
      }
    },
  };
}
