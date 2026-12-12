import * as THREE from 'three';
import { inLayer } from '../port/layers.js';

const CENTRE = new THREE.Vector3(0, 15, -362);
const LEN = [2.6, 1.9, 1.4, 1.0];
const R = 12;

function circuitSegments() {
  const segs = [];
  const grow = (p, ang, lv) => {
    const q = [p[0] + Math.cos(ang) * LEN[lv], p[1] + Math.sin(ang) * LEN[lv]];
    segs.push(p[0], p[1], 0, q[0], q[1], 0);
    if (lv === 3) return;
    grow(q, ang + Math.PI / 3, lv + 1);
    grow(q, ang - Math.PI / 3, lv + 1);
  };
  const hex = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const p = [Math.cos(a) * R, Math.sin(a) * R];
    hex.push(p);
    grow(p, a, 0);
  }
  for (let k = 0; k < 6; k++) {
    const a = hex[k], b = hex[(k + 1) % 6];
    segs.push(a[0], a[1], 0, b[0], b[1], 0);
  }
  return segs;
}

const COPIES = [
  { color: 0x3ab0ff, opacity: 1, z: -13, scale: 1, rate: 1 / 96 },
  { color: 0xff2a8a, opacity: 0.55, z: -17, scale: 1.2, rate: -1 / 72 },
  { color: 0x33ff66, opacity: 0.3, z: -21, scale: 1.42, rate: 1 / 56 },
];

export function createCircuit() {
  const segs = circuitSegments();
  const total = segs.length / 3;
  const group = new THREE.Group();
  group.position.copy(CENTRE);
  const copies = COPIES.map((c, i) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
    const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: c.color, transparent: true, opacity: c.opacity }));
    mesh.position.z = c.z;
    mesh.scale.setScalar(c.scale);
    group.add(mesh);
    return { mesh, rate: c.rate, index: i };
  });
  return {
    mesh: group,
    update(sec) {
      group.visible = inLayer('chamber', sec);
      for (const c of copies) {
        c.mesh.rotation.z = sec * Math.PI * 2 * c.rate + c.index * 0.5236;
        const reveal = Math.min(1, Math.max(0, (sec - 84.35) / 4.5 - c.index * 0.2));
        const n = Math.floor(total * reveal);
        c.mesh.geometry.setDrawRange(0, n - (n % 2));
      }
    },
  };
}
