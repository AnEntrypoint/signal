import * as THREE from 'three';
import { inLayer } from '../port/layers.js';
import { beatOf, barOf } from '../port/pulse-clock.js';
import { pick } from '../port/seed.js';

const FRAMES = 9;
const CENTRE = new THREE.Vector3(0, 15, -362);
const LIT = new THREE.Color(1, 1, 1);
const BLOOM_DEALT = pick(41, 3) < 2;
const BLOOM_ORDER = [1, 5][pick(47, 2)];
const DIM = new THREE.Color(0.3, 0.3, 0.35);

function hexPoints(r, z, t) {
  const out = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6 + t;
    out.push(r * Math.cos(a), r * Math.sin(a), z);
  }
  return out;
}

function frameSegments(i) {
  const r = 11 * Math.pow(3, (i - 8) / 4), z = i * 0.6, t = ((8 - i) * Math.PI) / 12;
  const gap = Math.min(0.38, r * 0.16);
  const outer = hexPoints(r, z, t), inner = hexPoints(r - gap, z, t);
  const pos = [], arc = [];
  for (const ring of [outer, inner]) {
    for (let k = 0; k < 6; k++) {
      const a = k, b = (k + 1) % 6;
      const pa = ring.slice(a * 3, a * 3 + 3), pb = ring.slice(b * 3, b * 3 + 3);
      for (const [p, f] of [[pa, (k) / 6], [pb, (k + 1) / 6]]) {
        pos.push(...p); arc.push(f);
      }
    }
  }
  return { pos, arc };
}

const VERT = `
attribute float aArc;
uniform float uSec;
uniform float uBar;
uniform float uDir;
uniform float uRate;
uniform float uIndex;
uniform float uBloom;
uniform float uOrder;
varying float vLit;
varying float vIndex;
void main() {
  float w = fract(aArc * 3.0 - uDir * uSec / 12.0 + uIndex * 0.33);
  vLit = smoothstep(0.0, 0.06, w) * (1.0 - smoothstep(0.22, 0.42, w));
  vIndex = uIndex;
  float sector = mod(min(floor(atan(position.y, position.x) / 1.0471976 + 3.0), 5.0) * uOrder, 6.0);
  if (sector >= uBloom) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  else gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = `
varying float vLit;
varying float vIndex;
vec3 hotOf(float i) {
  float k = mod(i, 5.0);
  if (k < 0.5) return vec3(1.0, 0.72, 0.0);
  if (k < 1.5) return vec3(1.0, 0.0, 0.5);
  if (k < 2.5) return vec3(0.03, 0.95, 0.06);
  if (k < 3.5) return vec3(1.0, 0.3, 0.0);
  return vec3(1.0, 0.02, 0.03);
}
void main() {
  vec3 graph = vec3(0.2, 0.22, 0.3);
  vec3 col = mix(graph, hotOf(vIndex), vLit * 0.9 + 0.1);
  gl_FragColor = vec4(col, 1.0);
}
`;

function beadsFor(i) {
  const r = 11 * Math.pow(3, (i - 8) / 4), z = i * 0.6, t = ((8 - i) * Math.PI) / 12;
  const gap = Math.min(0.38, r * 0.16);
  const mid = hexPoints(r - gap / 2, z, t);
  const per = i + 2, bs = Math.min(0.1, r * 0.035);
  const inst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(i / 9, 1, 0.55) }), 6 * per);
  const m = new THREE.Matrix4(), s = new THREE.Vector3(bs, bs, bs), q = new THREE.Quaternion();
  const angs = new Float32Array(6 * per);
  let n = 0;
  for (let j = 0; j < 6; j++) {
    const a = mid.slice(j * 3, j * 3 + 3), b = mid.slice(((j + 1) % 6) * 3, ((j + 1) % 6) * 3 + 3);
    for (let k = 0; k < per; k++) {
      const u = (k + 0.5) / per;
      const bx = a[0] + (b[0] - a[0]) * u, by = a[1] + (b[1] - a[1]) * u;
      angs[n] = Math.atan2(by, bx);
      m.compose(new THREE.Vector3(bx, by, z), q, s);
      inst.setMatrixAt(n++, m);
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.userData.angs = angs;
  return inst;
}

function raysAndLanterns() {
  const g = new THREE.Group();
  const pos = [];
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6, cx = Math.cos(a), sy = Math.sin(a);
    pos.push(cx * 1.0, sy * 1.0, -0.6, cx * 11.4, sy * 11.4, -0.6);
  }
  const rays = new THREE.BufferGeometry();
  rays.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.add(new THREE.LineSegments(rays, new THREE.LineBasicMaterial({ color: 0x3a3f66 })));
  for (const s of [1, -1]) {
    const z = 4.8;
    for (const [y0, y1, w0, w1, c] of [[12.4, 14.4, 3.2, 2.0, 0xff2a8a], [12.75, 14.05, 2.55, 1.75, 0xffb300], [14.7, 15.4, 1.5, 0.9, 0x33ff66]]) {
      const pts = [[-w0, s * y0, z], [w0, s * y0, z], [w1, s * y1, z], [-w1, s * y1, z]].map((p) => new THREE.Vector3(...p));
      g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c })));
    }
  }
  return g;
}

function fillAmount(sec) {
  const t = Math.min(1, Math.max(0, (sec - 93.35) / 0.6));
  return t * t * (3 - 2 * t) * (sec < 96.35 ? 1 : 0);
}

export function createIdol() {
  const group = new THREE.Group();
  group.position.copy(CENTRE);
  const frames = [];
  group.add(raysAndLanterns());
  for (let i = 0; i < FRAMES; i++) {
    const { pos, arc } = frameSegments(i);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('aArc', new THREE.Float32BufferAttribute(arc, 1));
    const rate = (1 / 140 + ((i * 0.37) % 1) * (1 / 40 - 1 / 140)) * Math.PI * 2;
    const dir = i % 2 ? -1 : 1;
    const material = new THREE.ShaderMaterial({
      uniforms: { uSec: { value: 0 }, uBar: { value: 0 }, uDir: { value: dir }, uRate: { value: rate }, uIndex: { value: i }, uBloom: { value: 99 }, uOrder: { value: BLOOM_ORDER } },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    const mesh = new THREE.LineSegments(geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    const beads = beadsFor(i);
    mesh.add(beads);
    frames.push({ mesh, material, rate, dir, index: i, total: pos.length / 3, beads });
  }
  return {
    mesh: group,
    update(sec) {
      group.visible = inLayer('chamber', sec);
      for (const f of frames) {
        const u = f.material.uniforms;
        u.uSec.value = sec;
        u.uBloom.value = BLOOM_DEALT && sec >= 84.35 ? Math.floor((sec - 84.35) / 1.5) + 1 : 99;
        u.uBar.value = barOf(sec);
        f.mesh.rotation.z = f.dir * f.rate * (sec - 80);
        f.mesh.position.z = (f.index - 4) * 2.3 * fillAmount(sec);
        if (f.beads) {
          const step = Math.floor(barOf(sec) * 2);
          const angs = f.beads.userData.angs, turn = f.dir * f.rate * (sec - 80);
          for (let n = 0; n < f.beads.count; n++) {
            const cross = Math.abs(Math.sin(3 * (angs[n] + turn))) > 0.97;
            f.beads.setColorAt(n, (n + step) % 6 === 0 || cross ? LIT : DIM);
          }
          f.beads.instanceColor.needsUpdate = true;
        }
        const reveal = Math.min(1, Math.max(0, (sec - 82.35) / 4 - f.index * 0.03));
        const count = Math.floor(f.total * reveal) - (Math.floor(f.total * reveal) % 2);
        f.mesh.geometry.setDrawRange(0, count);
      }
    },
  };
}
