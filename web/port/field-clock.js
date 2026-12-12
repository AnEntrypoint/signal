import { ss, beatOf, breathJS, liveJS } from './pulse-clock.js';

export const BLOOM_START = 24.35;
export const RISE_SPAN = 24;
export const RADIUS = 90;

export function backOutJS(x) {
  const k = Math.min(1, Math.max(0, x)) - 1;
  return k * k * k * 2.70158 + k * k * 1.70158 + 1;
}
export function riseJS(sec) { return ((sec - BLOOM_START) / RISE_SPAN) * 87 + 4; }
export function endJS(sec) { return ss(192, 188.5, sec); }
export function kickJS(sec, r) {
  const b = beatOf(sec) - r / RADIUS;
  return Math.exp(-5 * (b - Math.floor(b))) * liveJS(sec);
}
export function phraseOf(sec) { return sec / 12; }
export { breathJS };
