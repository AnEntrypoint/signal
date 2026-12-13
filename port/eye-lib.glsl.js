export const EYE_LIB_GLSL = `
const float LID_W = 22.0;
const float LID_H = 19.0;
const float LID_BAND = 0.95;
const float TAU = 6.28318530718;
const float FIRST_BEAT = 0.35;
const float BPM = 160.0;
float ss(float e0, float e1, float x) { float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float blinkF(float sec, float tb) { return 1.0 - ss(tb - 0.1, tb, sec) * (1.0 - ss(tb + 0.06, tb + 0.3, sec)); }
float lidOpen(float sec) {
  float u = (sec - 3.35) / 1.5;
  float stepped = clamp(floor(u) + 1.0 + ss(0.0, 0.3, fract(u)), 0.0, 6.0) / 6.0 * 0.85;
  float open = stepped + step(12.35, sec) * 0.15;
  return open * blinkF(sec, 93.35) * blinkF(sec, 131.6) * (1.0 - ss(186.0, 191.7, sec));
}
float liveF(float sec) { return ss(10.8, 10.85, sec) * ss(190.9, 190.85, sec); }
float rippleF(float sec, float r) {
  float beat = (sec - FIRST_BEAT) * BPM / 60.0;
  return exp(-5.0 * fract(beat - (r - 5.0) / 10.0)) * liveF(sec);
}
float breathF(float sec) { return (sin(sec * TAU / 12.0) * 0.5 + 0.5) * 0.03 + 1.0; }
`;
