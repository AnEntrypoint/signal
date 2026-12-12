export const SIGHT_GLSL = `
float sightLine(vec3 w, vec3 cam) {
  float zc = clamp(cam.z, -336.0, -36.0);
  float dz = w.z - cam.z;
  float t = (zc - cam.z) / (abs(dz) < 0.001 ? -0.001 : dz);
  vec2 hit = cam.xy + (w.xy - cam.xy) * t - vec2(0.0, 15.0);
  return step(length(hit), 6.0);
}
`;

export function applySight(material, camU) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCam = camU;
    shader.vertexShader = 'varying vec3 vSight;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 sightP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  sightP = instanceMatrix * sightP;
#endif
  vSight = (modelMatrix * sightP).xyz;`);
    shader.fragmentShader = 'uniform vec3 uCam;\nvarying vec3 vSight;\n' + SIGHT_GLSL + '\n' + shader.fragmentShader.replace('void main() {', 'void main() {\n  if (sightLine(vSight, uCam) < 0.5) discard;');
  };
  material.customProgramCacheKey = () => 'sight-line';
  material.needsUpdate = true;
}
