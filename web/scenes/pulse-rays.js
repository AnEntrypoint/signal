import * as THREE from 'three';
import { emitter } from '../port/emit.js';
import { EYE_LIB_GLSL } from '../port/eye-lib.glsl.js';

export function rayGeometry() {
  const e = emitter();
  const Z = -0.5;
  const prof = [[14.6, 1.5], [16.4, 1.78], [18.6, 1.45], [21.5, 0.85], [24.3, 0.36], [26, 0]];
  const disc = (cx, cy, rad, z, n = 12) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28318, b = ((i + 1) / n) * 6.28318;
      e.tri([cx, cy, z], [cx + rad * Math.cos(a), cy + rad * Math.sin(a), z], [cx + rad * Math.cos(b), cy + rad * Math.sin(b), z]);
    }
  };
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2, cx = Math.cos(t), cy = Math.sin(t);
    const P = (u, v) => [u * cx - v * cy, u * cy + v * cx];
    const petal = (u0, us, ws, z) => {
      for (let k = 0; k < prof.length - 1; k++) {
        const ua = u0 + (prof[k][0] - 14.6) * us, ub = u0 + (prof[k + 1][0] - 14.6) * us;
        const wa = prof[k][1] * ws, wb = prof[k + 1][1] * ws;
        const a = P(ua, -wa), b = P(ua, wa), c = P(ub, wb), d = P(ub, -wb);
        e.quad([a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z], [d[0], d[1], z]);
      }
    };
    if (i % 2) e.color(0.03, 0.12, 1); else e.color(0.42, 0.02, 1);
    petal(14.6, 1, 1, Z);
    e.color(0, 0, 0);
    petal(15.3, 0.8, 0.62, Z + 0.03);
    if (i % 2) e.color(1, 0.03, 0.55); else e.color(1, 0.78, 0.02);
    for (const [u, rad] of [[16.5, 0.42], [18.3, 0.32], [19.8, 0.24], [21.1, 0.17]]) {
      const q = P(u, 0);
      disc(q[0], q[1], rad, Z + 0.06);
    }
  }
  e.color(1, 1, 1);
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    disc(27 * Math.cos(t), 27 * Math.sin(t), i % 4 ? 0.2 : 0.34, Z, 10);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(e.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(e.colors, 3));
  return geometry;
}

const VERT = `
uniform float uSec;
attribute vec3 color;
varying vec3 vColor;
${EYE_LIB_GLSL}
void main() {
  vColor = color;
  vec2 g = position.xy;
  float r = length(g);
  float halo = step(26.4, r);
  float o = lidOpen(uSec);
  float rayK = ((r - 15.0) * (o * (rippleF(uSec, 20.0) * 0.05 + 1.0)) + 15.0) / r;
  float haloK = mix(0.5, rippleF(uSec, 27.0) * 0.03 + 1.0, o);
  float k = mix(rayK, haloK, halo) * breathF(uSec);
  float petTh = uSec * TAU / 85.0 + 0.5 * TAU / 24.0;
  float haloTh = uSec * (-TAU) / 83.0 + 0.5 * TAU;
  float th = mix(petTh, haloTh, halo);
  float cs = cos(th), sn = sin(th);
  vec2 rot = vec2(g.x * cs - g.y * sn, g.x * sn + g.y * cs);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(rot * k, position.z, 1.0);
}
`;

const FRAG = `
uniform float uOn;
varying vec3 vColor;
void main() {
  if (uOn < 0.01) discard;
  gl_FragColor = vec4(vColor, uOn);
}
`;

function winJS(sec, a, b, fade = 1.5) {
  const s = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  return s(a - fade / 2, a + fade / 2, sec) * (1 - s(b - fade / 2, b + fade / 2, sec));
}

export function createRays() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uOn: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const mesh = new THREE.Mesh(rayGeometry(), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      material.uniforms.uSec.value = sec;
      material.uniforms.uOn.value = Math.max(winJS(sec, 12.35, 36.35), winJS(sec, 132.35, 180.35));
    },
  };
}
