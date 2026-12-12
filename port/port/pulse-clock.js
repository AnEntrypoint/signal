export const FIRST_BEAT = 0.35;
export const BPM = 160;
export const TAU = Math.PI * 2;
export function ss(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
export function beatOf(sec) { return (sec - FIRST_BEAT) * BPM / 60; }
export function barOf(sec) { return beatOf(sec) / 4; }
export function liveJS(sec) { return ss(10.8, 10.85, sec) * ss(190.9, 190.85, sec); }
export function rippleJS(sec, r) {
  const b = beatOf(sec) - (r - 5) / 10;
  return Math.exp(-5 * (b - Math.floor(b))) * liveJS(sec);
}
export function breathJS(sec) { return (Math.sin(sec * TAU / 12) * 0.5 + 0.5) * 0.03 + 1; }
export function eyeOpenJS(sec) {
  return (sec >= 3.35 && sec < 57.35) || (sec >= 108.35 && sec < 195);
}
