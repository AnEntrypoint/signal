import * as THREE from 'three';
import { inLayer } from '../port/layers.js';
import { barOf } from '../port/pulse-clock.js';

const CENTRE = new THREE.Vector3(0, 15, -362);
const LEN = [2.6, 1.9, 1.4, 1.0];
const TOTAL = LEN.reduce((a, b) => a + b, 0);
const R = 12;

function circuitSegments() {
  const segs = [];
  const depth = [];
  const grow = (p, ang, lv, d0) => {
    const q = [p[0] + Math.cos(ang) * LEN[lv], p[1] + Math.sin(ang) * LEN[lv]];
    segs.push(p[0], p[1], 0, q[0], q[1], 0);
    depth.push(d0 / TOTAL, d0 / TOTAL + LEN[lv] / TOTAL);
    if (lv === 3) return;
    grow(q, ang + Math.PI / 3, lv + 1, d0 + LEN[lv]);
    grow(q, ang - Math.PI / 3, lv + 1, d0 + LEN[lv]);
  };
  const hex = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const p = [Math.cos(a) * R, Math.sin(a) * R];
    hex.push(p);
    grow(p, a, 0, 0);
  }
  for (let k = 0; k < 6; k++) {
    const a = hex[k], b = hex[(k + 1) % 6];
    segs.push(a[0], a[1], 0, b[0], b[1], 0);
    depth.push(-1, -1);
  }
  return { segs, depth };
}

const COPIES = [
  { color: 0x3ab0ff, opacity: 1, z: -13, scale: 1, rate: 1 / 96 },
  { color: 0xff2a8a, opacity: 0.55, z: -17, scale: 1.2, rate: -1 / 72 },
  { color: 0x33ff66, opacity: 0.3, z: -21, scale: 1.42, rate: 1 / 56 },
];

export function createCircuit() {
  const { segs, depth } = circuitSegments();
  const total = segs.length / 3;
  const group = new THREE.Group();
  group.position.copy(CENTRE);
  const copies = COPIES.map((c, i) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
    const base = new THREE.Color(c.color);
    const colors = new Float32Array(total * 3);
    for (let v = 0; v < total; v++) colors.set([base.r, base.g, base.b], v * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: c.opacity }));
    mesh.position.z = c.z;
    mesh.scale.setScalar(c.scale);
    group.add(mesh);
    return { mesh, rate: c.rate, index: i, base, colors };
  });
  return {
    mesh: group,
    update(sec) {
      group.visible = inLayer('chamber', sec);
      const bar = barOf(sec);
      const step = Math.floor(bar * 4);
      for (const c of copies) {
        c.mesh.rotation.z = sec * Math.PI * 2 * c.rate + c.index * 0.5236;
        const reveal = Math.min(1, Math.max(0, (sec - 84.35) / 4.5 - c.index * 0.2));
        const n = Math.floor(total * reveal);
        c.mesh.geometry.setDrawRange(0, n - (n % 2));
        for (let v = 0; v < total; v++) {
          const seg = Math.floor(v / 2);
          const chase = (seg + step) % 12 < 2;
          const d = depth[v];
          const front = d >= 0 && ((d * 2 - bar * 0.5) % 1 + 1) % 1 < 0.15;
          const k = chase || front ? 1 : 0.3;
          c.colors[v * 3] = c.base.r * k;
          c.colors[v * 3 + 1] = c.base.g * k;
          c.colors[v * 3 + 2] = c.base.b * k;
        }
        c.mesh.geometry.attributes.color.needsUpdate = true;
      }
    },
  };
}
