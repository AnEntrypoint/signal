import * as THREE from 'three';
import { emitter } from '../port/emit.js';
import { EYE_LIB_GLSL } from '../port/eye-lib.glsl.js';

const LID = { W: 22, H: 19, band: 0.95 };

export function lidGeometry() {
  const e = emitter();
  const W = 22, Z = 2.2, BAND = 0.95;
  for (const X of [0, 100]) {
    const N = 48;
    e.color(0, 0, 0);
    for (let i = 0; i < N; i++) {
      const a = -W + (2 * W * i) / N + X, b = -W + (2 * W * (i + 1)) / N + X;
      e.quad([a, -10, Z], [b, -10, Z], [b, -11, Z], [a, -11, Z]);
    }
    const M = 110;
    for (let i = 0; i < M; i++) {
      const a = -W + (2 * W * i) / M + X, b = -W + (2 * W * (i + 1)) / M + X;
      e.color(1, 0.78, 0.02);
      e.quad([a, -0.12, Z + 0.1], [b, -0.12, Z + 0.1], [b, 0.16, Z + 0.1], [a, 0.16, Z + 0.1]);
      const v = i % 2 ? 1 : 0;
      e.color(v, v, v);
      e.quad([a, 0.16, Z + 0.1], [b, 0.16, Z + 0.1], [b, BAND, Z + 0.1], [a, BAND, Z + 0.1]);
    }
    const L = 27;
    for (let k = 0; k < L; k++) {
      const x = -W * 0.93 + (2 * W * 0.93 * k) / (L - 1) + X;
      const tip = BAND + (k % 2 ? 2.1 : 1.35);
      e.color(1, 1, 1);
      e.tri([x - 0.17, BAND, Z + 0.15], [x + 0.17, BAND, Z + 0.15], [x, tip, Z + 0.15]);
      if (k % 2) e.color(1, 0.03, 0.55); else e.color(0.06, 1, 0.1);
      const R = k % 2 ? 0.3 : 0.24, U = 10, V = 6;
      const P = (u, v) => { const p = (u / U) * Math.PI * 2, q = (v / V) * Math.PI; return [x + R * Math.sin(q) * Math.cos(p), tip + R * Math.cos(q), Z + 0.15 + R * Math.sin(q) * Math.sin(p)]; };
      for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) {
        const a = P(u, v), b = P(u + 1, v), c = P(u + 1, v + 1), d = P(u, v + 1);
        if (v > 0) e.tri(a, b, c);
        if (v < V - 1) e.tri(a, c, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(e.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(e.colors, 3));
  return geometry;
}

const VERT = `
${EYE_LIB_GLSL}
uniform float uSec;
attribute vec3 color;
varying vec3 vColor;
const float W = 22.0;
const float H = 19.0;
const float BAND = 0.95;
void main() {
  vColor = color;
  float lower = step(50.0, position.x);
  float x = position.x - lower * 100.0;
  float sgn = 1.0 - 2.0 * lower;
  float o = lidOpen(uSec);
  float xn = x / W;
  float E = max(0.0, 1.0 - xn * xn) * H;
  float isBody = step(position.y, -5.0);
  float s = -position.y - 10.0;
  float yBody = E * (o + (1.0 - o) * s);
  float slope = x * (-2.0 * H / (W * W)) * o;
  float inv = 1.0 / sqrt(slope * slope + 1.0);
  float d = position.y;
  float xo = x - slope * inv * d;
  float yo = E * o + inv * d;
  float bs = (sin(uSec * TAU / 12.0) * 0.5 + 0.5) * 0.03 + 1.0;
  vec3 p = vec3(mix(xo, x, isBody) * bs, sgn * mix(yo, yBody, isBody) * bs, position.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAG = `
varying vec3 vColor;
void main() {
  if (max(vColor.r, max(vColor.g, vColor.b)) < 0.5) discard;
  gl_FragColor = vec4(vColor, 1.0);
}
`;

export function createLids() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(lidGeometry(), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) { material.uniforms.uSec.value = sec; },
  };
}