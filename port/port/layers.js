import { LAYERS } from '../data/layers.js';

export function inLayer(name, sec) {
  for (const [a, b] of LAYERS[name]) if (sec >= a && sec < b) return true;
  return false;
}

export function fadeIn(sec, a, b) {
  const t = Math.min(1, Math.max(0, (sec - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function growEdgeJS(sec) {
  if (sec < 24.35) return sec < 12.35 ? 0.7 : 0.7 + 3.3 * fadeIn(sec, 12.35, 12.85);
  const b = (sec - 24.35) / 1.5;
  const st = Math.min(1, Math.max(0, (Math.floor(b) + fadeIn(b - Math.floor(b), 0, 0.3)) / 16));
  return st * 87 + 4;
}

export function resetEdgeJS(sec) {
  if (sec <= 96.35 || sec >= 108.35) return 999;
  const b = (sec - 96.35 - 4.5) / 1.5;
  const st = Math.min(1, Math.max(0, (Math.floor(b) + fadeIn(b - Math.floor(b), 0, 0.3)) / 5));
  return st * 96;
}
