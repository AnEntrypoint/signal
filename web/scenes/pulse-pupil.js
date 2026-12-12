import * as THREE from 'three';
import { TAU, barOf, eyeOpenJS } from '../port/pulse-clock.js';

const FRAG = `
uniform float uSec;
uniform float uOn;
varying vec2 vP;
const float TAU_ = 6.28318530718;
vec3 A = vec3(0.1, 0.25, 1.0);
vec3 B = vec3(0.5, 0.05, 1.0);
vec3 HOT = vec3(1.0, 0.1, 0.6);
void main() {
  float r = length(vP);
  float an = atan(vP.y, vP.x) / TAU_;
  float aa = max(fwidth(r) * 1.5, 0.01);
  float ph = r * 1.4 + uSec * 0.25;
  float f = fract(ph);
  float on = smoothstep(0.0, aa * 1.4, f) * (1.0 - smoothstep(0.42 - aa * 1.4, 0.42, f));
  float odd = fract(floor(ph) * 0.5) * 2.0;
  vec3 col = mix(A, B, odd) * on * (smoothstep(0.5, 4.6, r) * 0.8 + 0.2);
  float dots = 0.0;
  float q = fract(an * 12.0 + uSec / 96.0) - 0.5;
  float d = sqrt(q * q * pow(TAU_ * 3.3 / 12.0, 2.0) + (r - 3.3) * (r - 3.3));
  dots = 1.0 - smoothstep(0.38 - aa, 0.38, d);
  col = mix(col, HOT, dots);
  float heart = smoothstep(0.7, 0.8, r);
  gl_FragColor = vec4(col * heart, uOn);
}
`;
const VERT = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export function createPupil() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSec: { value: 0 }, uOn: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), material);
  mesh.position.z = 0.05;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(sec) {
      material.uniforms.uSec.value = sec;
      mesh.visible = eyeOpenJS(sec);
    },
  };
}
