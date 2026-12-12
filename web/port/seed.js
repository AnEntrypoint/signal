const text = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('seed')) || '1';

function hash32(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const SEED_TEXT = text;
export const SEED = hash32(text);

export function unit(channel) {
  let x = (SEED ^ Math.imul(channel + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function pick(channel, n) {
  return Math.floor(unit(channel) * n);
}
