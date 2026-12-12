import * as THREE from 'three';
import { inLayer } from '../port/layers.js';
import { BODIES, frame, tubeR } from '../port/serpent-curve.js';
import { beatOf, breathJS } from '../port/pulse-clock.js';

function tubeGeometry(far) {
  const RN = far ? 24 : 48, SN = far ? 8 : 14;
  const pos = [], aS = [], aKind = [], aRing = [], aPair = [], idx = [];
  BODIES.forEach((b, bi) => {
    const rings = [];
    for (let i = 0; i <= RN; i++) {
      const s = i / RN, F = frame(b, s), r = tubeR(b, s), row = [];
      for (let j = 0; j <= SN; j++) {
        const a = (j / SN) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const n = [F.N[0] * ca + F.B[0] * sa, F.N[1] * ca + F.B[1] * sa, F.N[2] * ca + F.B[2] * sa];
        pos.push(F.P[0] + n[0] * r, F.P[1] + n[1] * r, F.P[2] + n[2] * r);
        aS.push(s); aKind.push(b[7]); aRing.push(b[8]); aPair.push(Math.floor(bi / 2));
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
  g.setIndex(idx);
  return g;
}

const VERT = `
attribute float aS;
attribute float aKind;
attribute float aRing;
attribute float aPair;
uniform float uSec;
uniform float uBreath;
varying float vS;
varying float vKind;
varying float vPair;
float smooth01(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
void main() {
  float g = mix(smooth01(30.35, 42.35, uSec), smooth01(34.35, 46.35, uSec), aRing);
  g *= smooth01(192.0, 186.0, uSec);
  vec3 p = position * uBreath;
  p.y += (1.0 - g) * 12.0;
  vS = aS; vKind = aKind; vPair = aPair;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const FRAG = `
uniform float uSec;
varying float vS;
varying float vKind;
varying float vPair;
vec3 hotOf(float i) {
  float k = mod(i, 5.0);
  if (k < 0.5) return vec3(1.0, 0.72, 0.0);
  if (k < 1.5) return vec3(1.0, 0.0, 0.5);
  if (k < 2.5) return vec3(0.03, 0.95, 0.06);
  if (k < 3.5) return vec3(1.0, 0.3, 0.0);
  return vec3(1.0, 0.02, 0.02);
}
void main() {
  vec3 base = mod(vPair, 2.0) < 0.5 ? vec3(0.015, 0.05, 0.9) : vec3(0.3, 0.0, 0.85);
  vec3 hot = hotOf(vPair);
  float stripe = step(0.5, fract(vS * 14.0 - uSec * 0.25));
  float diamond = step(0.5, fract(vS * 9.0));
  vec3 col;
  if (vKind < 0.5) col = mix(vec3(0.0), base, stripe);
  else if (vKind < 1.5) col = mix(base * 0.2, hot, diamond);
  else col = mix(hot, vec3(1.0), 0.2);
  if (vKind > 2.5) col = hot;
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSerpents() {
  const geometry = tubeGeometry(false);
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uBreath: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      material.uniforms.uSec.value = sec;
      material.uniforms.uBreath.value = breathJS(sec);
      mesh.visible = inLayer('serpents', sec);
    },
  };
}
