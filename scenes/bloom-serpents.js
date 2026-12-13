import * as THREE from 'three';
import { BODIES, frame, tubeR, spine } from '../port/serpent-curve.js';
import { breathJS, beatOf, liveJS } from '../port/pulse-clock.js';
import { inLayer } from '../port/layers.js';
import { pick } from '../port/seed.js';

const SKIN_DEAL = pick(50, 3);
const skinKind = (b) => (SKIN_DEAL === 0 ? b[7] : SKIN_DEAL === 1 ? (b[7] < 1.5 ? 1 - b[7] : b[7]) : (b[7] < 1.5 ? b[8] : b[7]));

const TAU = Math.PI * 2;
const D = Math.PI / 180;

function tubeGeometry(far) {
  const RN = far ? 24 : 48, SN = far ? 8 : 14;
  const pos = [], aS = [], aKind = [], aRing = [], aPair = [], aRoot = [], aPhase = [], aRate = [], aRad = [], idx = [];
  BODIES.forEach((b, bi) => {
    const pair = Math.floor(bi / 2);
    const root = spine(b, 0);
    const phase = pair * 1.7 + 0.3;
    const rate = 0.55 + 0.9 * ((pair * 0.618) % 1);
    const rings = [];
    for (let i = 0; i <= RN; i++) {
      const s = i / RN, F = frame(b, s), r = tubeR(b, s), row = [];
      for (let j = 0; j <= SN; j++) {
        const a = (j / SN) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const n = [F.N[0] * ca + F.B[0] * sa, F.N[1] * ca + F.B[1] * sa, F.N[2] * ca + F.B[2] * sa];
        pos.push(F.P[0] + n[0] * r, F.P[1] + n[1] * r, F.P[2] + n[2] * r);
        aS.push(s); aKind.push(skinKind(b)); aRing.push(b[8]); aPair.push(pair);
        aRoot.push(root[0], root[2]); aPhase.push(phase); aRate.push(rate); aRad.push(b[1]);
        row.push(pos.length / 3 - 1);
      }
      rings.push(row);
    }
    for (let i = 0; i < RN; i++) for (let j = 0; j < SN; j++) {
      const a = rings[i][j], c = rings[i][j + 1], d = rings[i + 1][j + 1], e = rings[i + 1][j];
      idx.push(a, d, c, a, e, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(aKind, 1));
  g.setAttribute('aRing', new THREE.Float32BufferAttribute(aRing, 1));
  g.setAttribute('aPair', new THREE.Float32BufferAttribute(aPair, 1));
  g.setAttribute('aRoot', new THREE.Float32BufferAttribute(aRoot, 2));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(aPhase, 1));
  g.setAttribute('aRate', new THREE.Float32BufferAttribute(aRate, 1));
  g.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  g.setIndex(idx);
  return g;
}

const VERT = `
attribute float aS;
attribute float aKind;
attribute float aRing;
attribute float aPair;
attribute vec2 aRoot;
attribute float aPhase;
attribute float aRate;
attribute float aRad;
uniform float uSec;
uniform float uBreath;
uniform float uBeat;
uniform float uLive;
varying float vS;
varying float vKind;
varying float vPair;
varying float vPhase;
float smooth01(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
void main() {
  float g = mix(smooth01(30.35, 42.35, uSec), smooth01(34.35, 46.35, uSec), aRing);
  g *= smooth01(192.0, 186.0, uSec);
  float sway = sin(uSec * aRate * 0.52 + aPhase) * 0.08 * aS;
  vec2 rel = vec2(position.x - aRoot.x, position.z - aRoot.y);
  vec2 turned = vec2(rel.x * cos(sway) + rel.y * sin(sway), -rel.x * sin(sway) + rel.y * cos(sway));
  float kick = exp(-5.0 * fract(uBeat - aRad / 90.0)) * uLive;
  turned *= 1.0 + kick * 0.05 * aS;
  vec3 p = vec3(aRoot.x + turned.x, position.y, aRoot.y + turned.y) * uBreath;
  p.y += (1.0 - g) * 12.0;
  float dip = max(0.0, sin(aS * 6.2831853 * 1.5 - uSec * aRate * 6.2831853 / 16.0 + aPhase)) * (1.0 - smoothstep(0.0, 0.35, aS)) * 2.2;
  p.y -= dip * g;
  vS = aS; vKind = aKind; vPair = aPair; vPhase = aPhase;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAG = `
uniform float uSec;
uniform float uPeak;
uniform float uCut;
varying float vS;
varying float vKind;
varying float vPair;
varying float vPhase;
vec3 hotOf(float i) {
  float k = mod(i, 5.0);
  if (k < 0.5) return vec3(1.0, 0.72, 0.0);
  if (k < 1.5) return vec3(1.0, 0.0, 0.5);
  if (k < 2.5) return vec3(0.03, 0.95, 0.06);
  if (k < 3.5) return vec3(1.0, 0.3, 0.0);
  return vec3(1.0, 0.02, 0.02);
}
void main() {
  float cut = step(0.85, fract(vS * 5.0 + vPair * 0.37 + uSec / 16.0)) * step(0.15, vS) * uCut;
  if (cut > 0.5) discard;
  vec3 base = mod(vPair, 2.0) < 0.5 ? vec3(0.015, 0.05, 0.9) : vec3(0.3, 0.0, 0.85);
  vec3 hot = hotOf(vPair);
  float stripe = step(0.5, fract(vS * 14.0 - uSec * 0.25));
  float diamond = step(0.5, fract(vS * 9.0));
  vec3 col;
  if (vKind < 0.5) col = mix(vec3(0.0), base, stripe);
  else if (vKind < 1.5) col = mix(base * 0.2, hot, diamond);
  else col = mix(hot, vec3(1.0), 0.2);
  if (vKind > 2.5) col = hot;
  float chase = 1.0 - smoothstep(0.0, 0.32, fract(vS - uSec / 12.0 - vPhase / 6.2831853));
  float tr = mod(floor(vS * 6.0) + floor(vPair), 2.0);
  col = mix(col, hot * (tr > 0.5 ? 1.0 : 0.25), uPeak);
  gl_FragColor = vec4(col * (0.5 + 0.9 * chase), 1.0);
}
`;

export function createSerpents() {
  const geometry = tubeGeometry(false);
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uBreath: { value: 1 }, uPeak: { value: 0 }, uCut: { value: 0 }, uBeat: { value: 0 }, uLive: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      const u = material.uniforms;
      u.uSec.value = sec;
      u.uBreath.value = breathJS(sec);
      u.uBeat.value = beatOf(sec);
      u.uLive.value = liveJS(sec);
      u.uPeak.value = sec >= 132.35 && sec < 180.35 ? 1 : 0;
      u.uCut.value = sec >= 42.35 && sec < 180.35 ? 1 : 0;
      mesh.visible = inLayer('serpents', sec);
    },
  };
}
