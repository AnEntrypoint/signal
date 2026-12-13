import * as THREE from 'three';
import { breathJS, barOf } from '../port/pulse-clock.js';
import { inLayer } from '../port/layers.js';
import { pick } from '../port/seed.js';
import { SIGHT_GLSL, applySight } from '../port/sight.js';

const SEED_O = pick(30, 6);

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
uniform float uPinch;
uniform float uDw;
uniform float uPf;
varying float vDepth;
varying float vAng;
varying float vMir;
varying vec3 vW;
float ss2(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
void main() {
  vDepth = depth;
  vAng = atan(position.y - 15.0, position.x) / 6.2831853;
  vMir = atan(position.y - 15.0, abs(position.x)) / 6.2831853 + 0.25;
  float x = (depth - uDw) / 18.0;
  float g = exp(-x * x) * ss2(0.0, 0.2, uPf) * ss2(1.0, 0.8, uPf) * uPinch;
  float s = (1.0 - 0.62 * g) * uBreath;
  vec3 p = vec3(position.x * s, (position.y - 15.0) * s + 15.0, position.z);
  vW = (modelMatrix * vec4(p, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAG = `
uniform float uSec;
uniform float uBar;
uniform float uFlight;
uniform float uOn;
uniform float uTruchet;
uniform float uCutWall;
uniform vec3 uCam;
varying vec3 vW;
varying float vMir;
${SIGHT_GLSL}
varying float vDepth;
varying float vAng;
void main() {
  float ph = vDepth / 72.0 - mix(uSec / 24.0, uSec / 4.0, uFlight);
  float d = abs(fract(ph) - 0.5) * 2.0;
  float sweep = smoothstep(0.5, 0.58, d);
  vec3 graph = vec3(0.012, 0.012, 0.04);
  vec3 blue = vec3(0.02, 0.07, 1.0), violet = vec3(0.38, 0.0, 1.0), hot = vec3(1.0, 0.02, 0.03);
  vec3 body = mod(floor(vDepth / 12.0), 2.0) < 0.5 ? blue : violet;
  vec3 accent = mod(floor(vDepth / 36.0), 4.0) < 0.5 ? hot : body;
  vec3 lit = mix(body, accent, step(0.5, mod(floor(vDepth / 6.0), 3.0)) * 0.6);
  vec3 colr = mix(graph, lit, sweep);
  vec2 tq = vec2(vAng * 16.0, vDepth / 6.0);
  vec2 cl = floor(tq);
  vec2 fq = fract(tq);
  float flip = step(0.5, fract(sin(dot(cl, vec2(12.9898, 78.233))) * 43758.5453));
  fq.x = mix(fq.x, 1.0 - fq.x, flip);
  float dT = min(abs(length(fq) - 0.5), abs(length(fq - 1.0) - 0.5));
  float arc = (1.0 - smoothstep(0.05, 0.11, dT)) * uTruchet;
  colr = mix(colr, hot, arc);
  float arm = mod(floor(vMir * 8.0 + vDepth / 12.0) + floor(uBar / 2.0), 4.0);
  if (uCutWall * (1.0 - step(0.5, arm)) > 0.5) discard;
  if (sightLine(vW, uCam) < 0.5) discard;
  gl_FragColor = vec4(colr, uOn);
}
`;

function dustLayer() {
  const N = 400;
  const ring = new Float32Array(N * 2), spoke = new Float32Array(N * 2), rnd = new Float32Array(N * 2), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    for (let e = 0; e < 2; e++) {
      const v = i * 2 + e;
      ring[v] = Math.floor(i / 16);
      spoke[v] = i % 16;
      rnd[v] = ((i * 9301 + 49297) % 233280) / 233280;
      end[v] = e;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  geometry.setAttribute('aRing', new THREE.BufferAttribute(ring, 1));
  geometry.setAttribute('aSpoke', new THREE.BufferAttribute(spoke, 1));
  geometry.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  geometry.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uPhrase: { value: 0 }, uDir: { value: 1 }, uStreak: { value: 0 }, uCam: { value: new THREE.Vector3() } },
    vertexShader: `
attribute float aRing;
attribute float aSpoke;
attribute float aRnd;
attribute float aEnd;
uniform float uSec;
uniform float uPhrase;
uniform float uDir;
uniform float uStreak;
uniform vec3 uCam;
varying float vA;
${SIGHT_GLSL}
void main() {
  float dd = fract(aRing / 25.0 - uSec / mix(100.0, 8.0, uStreak)) * 300.0;
  float turn = mod(aRing, 2.0) * 2.0 - 1.0;
  float ang = aSpoke / 16.0 * 6.2831853 + aRing * 0.031 + turn * uDir * uPhrase / 8.0 * 6.2831853;
  float rad = 3.3 + aRnd * 1.6;
  float tail = mix(0.6, 9.0, uStreak);
  vec3 p = vec3(cos(ang) * rad, sin(ang) * rad + 15.0, -336.0 + dd - aEnd * tail);
  vA = smoothstep(0.0, 6.0, dd) * (1.0 - smoothstep(290.0, 300.0, dd)) * (1.0 - aEnd * 0.6) * sightLine(p, uCam);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`,
    fragmentShader: `
varying float vA;
void main() {
  gl_FragColor = vec4(vec3(1.0, 0.1, 0.5) * vA, 1.0);
}
`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return { mesh: new THREE.LineSegments(geometry, material), material };
}

function stripeTexture() {
  const width = 64;
  const height = 2;
  const far = pick(32, 2) === 1 ? [255, 255, 255] : [0, 0, 0];
  const near = [255, 51, 0];
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = x < 32 ? near : far;
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(24, 1);
  t.needsUpdate = true;
  return t;
}

function teethMesh() {
  const N = 80;
  const inst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.45, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xffb300 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0), inward = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const a = i * 2.39;
    p.set(Math.cos(a) * 5.6, AXIS_Y + Math.sin(a) * 5.6, Z1 + 4 + i * 3.7);
    inward.set(-Math.cos(a), -Math.sin(a), 0);
    q.setFromUnitVectors(up, inward);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

function domeMesh() {
  const N = 12;
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff1a55 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < N; i++) {
    const a = i * 2.4;
    p.set(Math.cos(a) * 5.2, AXIS_Y + Math.sin(a) * 5.2, Z1 + 25 * i + 12);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

function ribsGroup() {
  const group = new THREE.Group();
  for (let k = 0; k < 8; k++) {
    const pts = [];
    for (let z = Z1; z <= Z0; z += 1.5) {
      const a = (z - Z1) * 0.06 + (k * TAU) / 8;
      pts.push(new THREE.Vector3(Math.cos(a) * 5.5, AXIS_Y + Math.sin(a) * 5.5, z));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x9aa0c8 })));
    const nb = Math.floor((Z0 - Z1) / 4);
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a8a }), nb);
    const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3(), ss = new THREE.Vector3(1, 1, 1);
    for (let j = 0; j < nb; j++) {
      const z = Z1 + 2 + 4 * j;
      const a = (z - Z1) * 0.06 + (k * TAU) / 8;
      pp.set(Math.cos(a) * 5.5, AXIS_Y + Math.sin(a) * 5.5, z);
      mm.compose(pp, qq, ss);
      beads.setMatrixAt(j, mm);
    }
    group.add(beads);
  }
  return group;
}

function layer(geometry, side, truchet) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSec: { value: 0 }, uBar: { value: 0 }, uFlight: { value: 0 }, uOn: { value: 1 }, uBreath: { value: 1 },
      uPinch: { value: 0 }, uDw: { value: 150 }, uPf: { value: 0 }, uTruchet: { value: 0 }, uCutWall: { value: 0 }, uCam: { value: new THREE.Vector3() },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material, truchet };
}

export function createTunnel() {
  const wall = layer(wallGeometry(), THREE.BackSide, true);
  const gates = layer(gateGeometry(), THREE.DoubleSide, false);
  const core = layer(coreGeometry(), THREE.DoubleSide, false);
  const group = new THREE.Group();
  group.add(wall.mesh, gates.mesh, core.mesh);
  const layers = [wall, gates, core];
  const camU = { value: new THREE.Vector3() };
  const dust = dustLayer();
  const ribs = ribsGroup();
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(3, 0.45, 240, 12, 2, 3), new THREE.MeshBasicMaterial({ map: stripeTexture() }));
  knot.position.set(0, AXIS_Y, -320);
  applySight(knot.material, camU);
  const domes = domeMesh();
  applySight(domes.material, camU);
  const teeth = teethMesh();
  applySight(teeth.material, camU);
  group.add(dust.mesh, ribs, knot, domes, teeth);
  return {
    mesh: group,
    update(sec, cam) {
      const ph = Math.floor(sec / 12);
      const pf = (sec / 12) % 1;
      const dealt = (id) => ((((id - SEED_O - 2 * ph + 60) % 6) + 6) % 6) < 2;
      const dw = ((0.5 + ph * 0.37) % 1) * 150 + 70;
      group.visible = inLayer('tunnel', sec);
      dust.material.uniforms.uSec.value = sec;
      dust.material.uniforms.uPhrase.value = sec / 12;
      knot.rotation.z = (sec * TAU) / 60;
      dust.material.uniforms.uCam.value.copy(cam);
      camU.value.copy(cam);
      dust.material.uniforms.uStreak.value = sec >= 60.35 && sec < 84.35 && dealt(1) ? 1 : 0;
      domes.visible = dealt(3);
      teeth.visible = dealt(4);
      for (const L of layers) {
        const u = L.material.uniforms;
        u.uSec.value = sec;
        u.uBar.value = barOf(sec);
        u.uFlight.value = sec >= 60.35 ? 1 : 0;
        u.uBreath.value = breathJS(sec);
        u.uCam.value.copy(cam);
        u.uPinch.value = dealt(0) ? 1 : 0;
        u.uDw.value = dw;
        u.uPf.value = pf;
        u.uTruchet.value = L.truchet && dealt(5) ? 1 : 0;
        u.uCutWall.value = L.truchet && sec > 60.35 ? 1 : 0;
      }
    },
  };
}
