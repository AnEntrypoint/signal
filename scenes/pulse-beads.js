import * as THREE from 'three';
import { TAU, ss, barOf, rippleJS, breathJS, eyeOpenJS } from '../port/pulse-clock.js';

const RINGS = [
  { R: 6.2, n: 24, per: 48, dir: 1, off: 0.0, base: [1, 1, 1], lit: [1, 0.85, 0.2], z: 0.45 },
  { R: 9.5, n: 36, per: 72, dir: -1, off: 1.1, base: [0.1, 0.25, 1], lit: [0.6, 0.4, 1], z: 0.8 },
  { R: 13.2, n: 48, per: 96, dir: 1, off: 2.3, base: [1, 0.1, 0.6], lit: [1, 0.8, 0.1], z: 1.15 },
];

export function createBeads() {
  const total = RINGS.reduce((a, r) => a + r.n, 0);
  const geometry = new THREE.SphereGeometry(1, 14, 9);
  const material = new THREE.MeshBasicMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, total);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  return {
    mesh,
    update(sec) {
      const bar = Math.floor(barOf(sec));
      const bs = breathJS(sec);
      let idx = 0;
      for (const ring of RINGS) {
        const rip = rippleJS(sec, ring.R);
        const size = (ring.R > 10 ? 0.4 : ring.R > 7 ? 0.4 : 0.34) * (1 + rip * 0.08) * bs;
        for (let j = 0; j < ring.n; j++, idx++) {
          const fr = j / ring.n;
          const ang = (fr + (sec / ring.per) * ring.dir + ring.off / TAU) * TAU;
          p.set(Math.cos(ang) * ring.R * bs, Math.sin(ang) * ring.R * bs, ring.z);
          s.set(size, size, size);
          m4.compose(p, q, s);
          mesh.setMatrixAt(idx, m4);
          const f = ((fr * 2 - ring.dir * bar / 8) % 1 + 1) % 1;
          const lit = Math.max(ss(0.36, 0.3, f), rip * 0.8);
          const k = 0.25 + 0.75 * Math.min(1, lit);
          col.setRGB(
            (ring.base[0] + (ring.lit[0] - ring.base[0]) * lit) * k,
            (ring.base[1] + (ring.lit[1] - ring.base[1]) * lit) * k,
            (ring.base[2] + (ring.lit[2] - ring.base[2]) * lit) * k,
          );
          mesh.setColorAt(idx, col);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = eyeOpenJS(sec);
    },
  };
}
