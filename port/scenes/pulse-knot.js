import * as THREE from 'three';
import { TAU, breathJS, eyeOpenJS } from '../port/pulse-clock.js';
import { pick } from '../port/seed.js';

const R = 4.0;
const FAMS = [[[1, 1], [-5, 0.5], [13, 0.35]], [[1, 1], [7, 0.5]]];
const FAM = FAMS[pick(35, 2)];

function curve(copy, N) {
  const total = FAM.reduce((a, [, w]) => a + w, 0);
  const s = R / total;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * TAU;
    let x = 0, y = 0;
    for (const [n, w] of FAM) { x += w * Math.cos(n * t); y += w * Math.sin(n * t); }
    const z = -1.0 + copy * 0.22 + 0.13 * Math.sin(6 * t + copy * Math.PI);
    pts.push(x * s, y * s, z);
  }
  return pts;
}

function strand(copy) {
  const N = 720;
  const pts = curve(copy, N);
  const colors = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const along = 0.5 + 0.5 * Math.cos(t * TAU * 6 + copy * Math.PI);
    colors.push(0.1 + 0.9 * along, 0.25 + 0.3 * (1 - along), 1.0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true }));
}

export function createKnot() {
  const group = new THREE.Group();
  const copies = [0, 1].map((c) => {
    const holder = new THREE.Group();
    holder.add(strand(c));
    group.add(holder);
    return holder;
  });
  return {
    mesh: group,
    update(sec) {
      const th = sec * TAU / 72;
      copies[0].rotation.z = th + TAU / 24;
      copies[1].rotation.z = -2 * th;
      group.scale.setScalar(breathJS(sec));
      group.position.z = 0.1;
      group.visible = eyeOpenJS(sec);
    },
  };
}
