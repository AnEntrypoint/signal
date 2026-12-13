import * as THREE from 'three';
import { barOf } from '../port/pulse-clock.js';
import { pick } from '../port/seed.js';
import { inLayer, fadeIn } from '../port/layers.js';

const GROW_FRAG = `
uniform float uGrow;
uniform float uOn;
uniform float uFlame;
varying float vX;
varying float vY;
varying float vD;
void main() {
  float a = (vD - 4.0) * 13.0 * 3.14159265 / 180.0;
  float rx = sin(a) * 12.2;
  float ry = -cos(a) * 12.2;
  float k = abs(vD - 4.0);
  float base = k < 0.5 ? 1.0 : (k < 1.5 ? 0.55 : (k < 2.5 ? 0.8 : (k < 3.5 ? 0.42 : 0.66)));
  float s = ry - vY;
  float Ld = 29.0 * uGrow * base;
  float stem = step(-0.6, s) * step(s, Ld) * step(abs(vX - rx), 0.3);
  float head = step(length(vec2(vX - rx, s - Ld)) / 0.9, 1.0);
  vec3 col = mix(vec3(1.0, 0.3, 0.0), vec3(1.0, 0.72, 0.0), clamp(1.0 - s / max(Ld, 0.01), 0.0, 1.0));
  vec3 flame = mix(vec3(1.0, 0.2, 0.0), vec3(1.0, 0.95, 0.6), head);
  float chev = mix(0.3, 1.0, step(0.5, fract((s - abs(vX - rx) * 0.7) / 0.8)));
  col = uFlame > 0.5 ? flame : col * chev;
  gl_FragColor = vec4(col * (0.6 + 0.4 * head), max(stem, head) * uOn);
}
`;

const DRIP_VERT = `
attribute float aDrip;
varying float vX;
varying float vY;
varying float vD;
void main() {
  vX = position.x;
  vY = position.y;
  vD = aDrip;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HALO_FRAG = `
uniform float uBar;
uniform float uOn;
varying vec2 vP;
void main() {
  float r = length(vP);
  float inH = step(14.5, r) * step(r, 29.0);
  float off = fract(uBar) * 1.6 * 0.5;
  float bx = (r - 14.5 - off) / 1.6;
  float bf = fract(bx);
  float lines = step(bf, 0.06) + step(0.94, bf);
  float moire = step(fract(r / 0.5), 0.12);
  vec3 col = vec3(1.0, 0.45, 0.02) * 0.55;
  float cells = 16.0;
  float tc = fract(atan(vP.x, vP.y) / 6.2831853 * cells + uBar * 0.1) - 0.5;
  float cw = r * 6.2831853 / cells;
  float bead = step(length(vec2(tc * cw, (bf - 0.5) * 1.6)), 0.3) * inH;
  float a = max(max(min(lines, 1.0), moire * 0.5) * inH, bead);
  float chev = step(0.5, fract((r - 14.5) * 0.8 + abs(vP.x) / (r + 0.01) * 0.8 - uBar * 0.05)) * inH * 0.35;
  a = max(a, chev);
  gl_FragColor = vec4(col * a, a * uOn);
}
`;

const HALO_VERT = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export function createHaloDrips() {
  const group = new THREE.Group();
  const halo = new THREE.Mesh(
    new URLSearchParams(location.search).get('halo') === 'ring' ? new THREE.RingGeometry(14.3, 29.3, 128) : new THREE.PlaneGeometry(60, 60),
    new THREE.ShaderMaterial({ uniforms: { uBar: { value: 0 }, uOn: { value: 1 } }, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false }),
  );
  halo.position.z = -1;
  group.add(halo);

  const pos = [], drip = [];
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 13 * Math.PI / 180;
    const rx = Math.sin(a) * 12.2, ry = -Math.cos(a) * 12.2;
    const x0 = rx - 1.5, x1 = rx + 1.5, y0 = ry - 34, y1 = ry + 0.6;
    pos.push(x0, y0, 0.4, x1, y0, 0.4, x1, y1, 0.4, x0, y0, 0.4, x1, y1, 0.4, x0, y1, 0.4);
    for (let v = 0; v < 6; v++) drip.push(i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aDrip', new THREE.Float32BufferAttribute(drip, 1));
  const drips = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({ uniforms: { uGrow: { value: 0 }, uOn: { value: 1 }, uFlame: { value: pick(67, 2) } }, vertexShader: DRIP_VERT, fragmentShader: GROW_FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  );
  group.add(drips);

  return {
    mesh: group,
    update(sec) {
      const bar = barOf(sec);
      const ib = bar % 8;
      const grow = 0.42 + (Math.floor(ib) + fadeIn(ib % 1, 0, 0.35)) / 8 * 0.58;
      halo.material.uniforms.uBar.value = bar;
      drips.material.uniforms.uGrow.value = grow;
      group.visible = inLayer('sky', sec);
    },
  };
}
