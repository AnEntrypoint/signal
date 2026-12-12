import * as THREE from 'three';
import { breathJS, beatOf, liveJS } from '../port/pulse-clock.js';
import { inLayer, fadeIn } from '../port/layers.js';

const D = Math.PI / 180;
const CENTRE = new THREE.Vector3(0, 15, -362);
const FINGERS = [
  { a: 50, bx: 2.25, by: 1.2, len: 4.1, r: 0.6, curl: [8, 10, 8] },
  { a: 9, bx: 1.75, by: 4.9, len: 5.0, r: 0.49, curl: [8, 12, 10] },
  { a: 1, bx: 0.6, by: 5.05, len: 5.6, r: 0.5, curl: [6, 10, 10] },
  { a: -7, bx: -0.55, by: 4.9, len: 5.15, r: 0.48, curl: [8, 12, 10] },
  { a: -17, bx: -1.65, by: 4.5, len: 4.0, r: 0.42, curl: [10, 14, 10] },
];

function addPart(group, geometry, position, black, hot, scale = [1, 1, 1]) {
  const solid = new THREE.Mesh(geometry, black);
  solid.position.copy(position);
  solid.scale.set(...scale);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), hot);
  edges.position.copy(position);
  edges.scale.set(...scale);
  const contour = new THREE.LineSegments(new THREE.WireframeGeometry(geometry), new THREE.LineBasicMaterial({ color: 0x4a1d3d, transparent: true, opacity: 0.6 }));
  contour.position.copy(position);
  contour.scale.set(...scale);
  group.add(solid, edges, contour);
}

function handGroup(s) {
  const group = new THREE.Group();
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const hot = new THREE.LineBasicMaterial({ color: 0xff2a8a });
  for (const f of FINGERS) {
    const a = f.a * D;
    const dir = [Math.sin(a), Math.cos(a)];
    const pts = [new THREE.Vector3(f.bx, f.by, 0)];
    let th = 0;
    const seg = f.len / 3;
    for (let k = 0; k < 3; k++) {
      th += f.curl[k] * D;
      const last = pts[pts.length - 1];
      pts.push(new THREE.Vector3(last.x + dir[0] * Math.cos(th) * seg, last.y + dir[1] * Math.cos(th) * seg, Math.sin(th) * seg));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    addPart(group, new THREE.TubeGeometry(curve, 24, f.r, 8, false), new THREE.Vector3(0, 0, 0), black, hot);
  }
  addPart(group, new THREE.SphereGeometry(1, 16, 12), new THREE.Vector3(0, 2.6, 0), black, hot, [1.7, 3.2, 0.6]);
  addPart(group, new THREE.CylinderGeometry(1.7, 1.4, 14.2, 16), new THREE.Vector3(0, -6.9, 0), black, hot);
  group.scale.x = s;
  group.userData.hot = hot;
  return group;
}

export function createHands() {
  const root = new THREE.Group();
  root.position.copy(CENTRE);
  const hands = [handGroup(1), handGroup(-1)];
  for (const h of hands) root.add(h);
  return {
    mesh: root,
    update(sec) {
      const reach = fadeIn(sec, 84.35, 90) * (1 - 0.45 * fadeIn(sec, 93.35, 95.6));
      const b = breathJS(sec);
      hands.forEach((h, i) => {
        const s = i === 0 ? 1 : -1;
        h.position.set(s * (19.2 + (1 - reach) * 24), -1.2, 0);
        h.scale.set(s * b, b, b);
        const kick = Math.exp(-5 * ((beatOf(sec) - 8 / 90) % 1 + 1) % 1) * liveJS(sec);
        const k = 0.35 + 0.65 * kick;
        h.userData.hot.color.setRGB(k, 0.165 * k, 0.541 * k);
      });
      root.visible = inLayer('hands', sec);
    },
  };
}
