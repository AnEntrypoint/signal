import * as THREE from 'three';
import { SHOTS } from './data/shots.js';
import { SCORE } from './data/score.js';
import { createLids } from './scenes/seed-lids.js';
import { createRays } from './scenes/pulse-rays.js';
import { createIris } from './scenes/pulse-iris.js';
import { createPupil } from './scenes/pulse-pupil.js';
import { createBeads } from './scenes/pulse-beads.js';
import { createKnot } from './scenes/pulse-knot.js';
import { createStalks } from './scenes/bloom-stalks.js';
import { createOrbs } from './scenes/bloom-orbs.js';
import { createSerpents } from './scenes/bloom-serpents.js';
import { createTunnel } from './scenes/deep-tunnel.js';
import { createIdol } from './scenes/hex-idol.js';
import { createField } from './scenes/field-mandala.js';
import { createHands } from './scenes/hex-hands.js';
import { createCircuit } from './scenes/hex-circuit.js';
import { createSun } from './scenes/sky-sun.js';
import { createHaloDrips } from './scenes/sky-halo-drips.js';

import { SEED_TEXT } from './port/seed.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('stage');
const hud = document.getElementById('hud');
const audio = document.getElementById('track');
if (params.get('track')) audio.src = params.get('track');

const gpuChoice = { hp: 'high-performance', low: 'low-power' }[params.get('gpu')] || 'default';
const antialias = params.get('aa') !== '0';
const ctxMode = params.get('ctx') || 'default';
const ownContext = ctxMode === 'default' ? null : canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: gpuChoice, failIfMajorPerformanceCaveat: false, desynchronized: ctxMode === 'low' });
const renderer = new THREE.WebGLRenderer(ownContext ? { canvas, context: ownContext, antialias, powerPreference: gpuChoice } : { canvas, antialias, powerPreference: gpuChoice });
const glContext = renderer.getContext();
window.__ctxAttrs = () => glContext.getContextAttributes();
window.__backing = () => ({ ...backing, limit: sizeLimit(), quality });
const maxRatio = Math.min(devicePixelRatio, parseFloat(params.get('dpr')) || 1.5);
let quality = maxRatio;
renderer.setClearColor(0x000000, 1);
window.__renderer = renderer;
const scene = new THREE.Scene();
const eye = new THREE.Group();
eye.position.set(0, 15, -34);
scene.add(eye);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
const lids = createLids();
eye.add(lids.mesh);
const rays = createRays();
eye.add(rays.mesh);
const iris = createIris();
eye.add(iris.mesh);
const pupil = createPupil();
eye.add(pupil.mesh);
const beads = createBeads();
eye.add(beads.mesh);
const knot = createKnot();
eye.add(knot.mesh);
const stalks = createStalks();
scene.add(stalks.mesh);
const orbs = createOrbs();
scene.add(orbs.mesh);
const serpents = createSerpents();
scene.add(serpents.mesh);
const tunnel = createTunnel();
scene.add(tunnel.mesh);
const idol = createIdol();
scene.add(idol.mesh);
const field = createField();
scene.add(field.mesh);
const hands = createHands();
scene.add(hands.mesh);
const circuit = createCircuit();
scene.add(circuit.mesh);
const sun = createSun();
const haloDrips = createHaloDrips();
eye.add(haloDrips.mesh);
eye.add(sun.mesh);

const free = { eye: new THREE.Vector3(0, 15, 78), yaw: 0, pitch: 0, fov: 50 };
let rendering = true;
let renderMode = 'full';
const emptyScene = new THREE.Scene();
function drawFrame() {
  if (renderMode === 'full') renderer.render(scene, camera);
  else if (renderMode === 'empty') renderer.render(emptyScene, camera);
  else if (renderMode === 'clear') renderer.clear();
}
window.__setRender = (on) => { rendering = !!on; state.dirty = true; kick(); };
window.__renderMode = (m) => { renderMode = m; state.dirty = true; kick(); };
const state = { playing: false, resumeOnShow: false, t: 0, last: 0, lastFrame: 0, dirty: true, raf: 0, drag: null, frames: 0 };
const FRAME_MS = 1000 / 30;

const audioDriven = () => audio.src !== '' && !audio.paused && audio.readyState >= 2;

function sectionAt(t) {
  for (const s of SCORE.sections) if (t >= s.from && t < s.to) return s.name;
  return SCORE.sections[SCORE.sections.length - 1].name;
}

function shotAt(t) {
  let a = SHOTS[0], b = SHOTS[SHOTS.length - 1];
  for (let i = 0; i < SHOTS.length - 1; i++) {
    if (t >= SHOTS[i].t && t < SHOTS[i + 1].t) { a = SHOTS[i]; b = SHOTS[i + 1]; break; }
  }
  const span = b.t - a.t || 1;
  const k = Math.min(1, Math.max(0, (t - a.t) / span));
  const s = k * k * (3 - 2 * k);
  const mix = (x, y) => x + (y - x) * s;
  return {
    eye: a.eye.map((v, i) => mix(v, b.eye[i])),
    aim: a.aim.map((v, i) => mix(v, b.aim[i])),
    fov: mix(a.fov, b.fov),
    roll: mix(a.roll, b.roll),
  };
}

function placeCamera() {
  if (state.playing || state.t > 0) {
    const shot = shotAt(state.t);
    camera.fov = shot.fov;
    camera.position.set(...shot.eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(...shot.aim);
    camera.rotateZ(THREE.MathUtils.degToRad(shot.roll));
  } else {
    camera.fov = free.fov;
    camera.position.copy(free.eye);
    camera.rotation.set(free.pitch, free.yaw, 0, 'YXZ');
  }
  camera.updateProjectionMatrix();
}

const sizeLimit = () => Math.max(1, Math.min(glContext.getParameter(glContext.MAX_TEXTURE_SIZE) || 4096, glContext.getParameter(glContext.MAX_RENDERBUFFER_SIZE) || 4096, ...(glContext.getParameter(glContext.MAX_VIEWPORT_DIMS) || [4096])));
const backing = { w: 0, h: 0, cssW: 0, cssH: 0, pending: true, lost: false };
function applySize() {
  backing.pending = false;
  const cssW = Math.max(1, Math.floor(innerWidth) || 1);
  const cssH = Math.max(1, Math.floor(innerHeight) || 1);
  const limit = sizeLimit();
  const ratio = Math.min(quality, limit / cssW, limit / cssH);
  const w = Math.max(1, Math.min(limit, Math.floor(cssW * ratio)));
  const h = Math.max(1, Math.min(limit, Math.floor(cssH * ratio)));
  camera.aspect = cssW / cssH;
  if (w === backing.w && h === backing.h && cssW === backing.cssW && cssH === backing.cssH) return;
  Object.assign(backing, { w, h, cssW, cssH });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
}

let resizeTimer = 0;
function resize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { backing.pending = true; state.dirty = true; kick(); }, 120);
}

function updateHud() {
  const sec = state.t.toFixed(2);
  hud.textContent = (state.playing ? 'playing' : 'paused') + '  ' + sec + ' / ' + SCORE.duration + '  ' + sectionAt(state.t) + '\n[p] play/pause  [r] reset  [wasd] move (paused)  [drag] look  [wheel] zoom';
}

let frameEma = 0;
let qualityChangedAt = 0;
function adaptQuality(dt) {
  if (dt > 200) return;
  frameEma = frameEma ? frameEma * 0.9 + dt * 0.1 : dt;
  const t = performance.now();
  if (t - qualityChangedAt < 3000) return;
  if (frameEma > 45 && quality > 0.5) quality = Math.max(0.5, quality * 0.75);
  else if (frameEma < 36 && quality < maxRatio) quality = Math.min(maxRatio, quality * 1.25);
  else return;
  qualityChangedAt = t;
  backing.pending = true;
}

function frameBody(now) {
  state.raf = 0;
  if (document.hidden || backing.lost) return;
  if (state.playing && now - state.lastFrame < FRAME_MS) { state.raf = requestAnimationFrame(frame); return; }
  const dt = state.last ? Math.min(0.25, (now - state.last) / 1000) : 0;
  state.last = now;
  if (state.playing && state.lastFrame) adaptQuality(now - state.lastFrame);
  state.lastFrame = now;
  if (state.playing) {
    if (link) state.t = Math.min(SCORE.duration, roomTime(Date.now()));
    else state.t = audioDriven() ? audio.currentTime : Math.min(SCORE.duration, state.t + dt);
    if (state.t >= SCORE.duration) pause();
  }
  lids.update(state.t);
  rays.update(state.t);
  iris.update(state.t);
  pupil.update(state.t);
  beads.update(state.t);
  knot.update(state.t);
  stalks.update(state.t);
  orbs.update(state.t);
  serpents.update(state.t);
  tunnel.update(state.t, camera.position);
  idol.update(state.t);
  field.update(state.t);
  hands.update(state.t);
  circuit.update(state.t);
  sun.update(state.t);
  haloDrips.update(state.t);
  if (backing.pending) applySize();
  placeCamera();
  if (rendering) drawFrame();
  updateHud();
  if (!document.documentElement.classList.contains('spawn-world-shown')) document.documentElement.classList.add('spawn-world-shown');
  state.dirty = false;
  state.frames += 1;
  if (state.playing) state.raf = requestAnimationFrame(frame);
}

function frame(now) {
  try {
    frameBody(now);
  } catch (err) {
    window.__frameError = String((err && err.stack) || err);
    console.error('frame error, the loop continues: ' + window.__frameError);
    state.raf = state.playing ? requestAnimationFrame(frame) : 0;
  }
}

function kick() {
  if (state.raf || document.hidden) return;
  if (!state.playing && !state.dirty) return;
  state.raf = requestAnimationFrame(frame);
}

function play() {
  if (state.playing) return;
  state.playing = true;
  publishRoom();
  if (audio.src) audio.play().catch(() => {});
  state.last = 0;
  state.dirty = true;
  kick();
}

function pause() {
  if (!state.playing) return;
  state.playing = false;
  publishRoom();
  audio.pause();
  const shot = shotAt(state.t);
  free.eye.set(...shot.eye);
  free.fov = shot.fov;
  free.yaw = 0;
  free.pitch = 0;
  state.dirty = true;
  kick();
}

function reset() {
  state.t = 0;
  publishRoom();
  audio.currentTime = 0;
  state.dirty = true;
  kick();
}

addEventListener('keydown', (e) => {
  if (e.repeat && e.key !== 'w' && e.key !== 'a' && e.key !== 's' && e.key !== 'd') return;
  const k = e.key.toLowerCase();
  if (k === 'p') { state.playing ? pause() : play(); return; }
  if (k === 'r') { reset(); return; }
  if (!state.playing) {
    const step = 1.5;
    const fwd = new THREE.Vector3(-Math.sin(free.yaw), 0, -Math.cos(free.yaw));
    const right = new THREE.Vector3(Math.cos(free.yaw), 0, -Math.sin(free.yaw));
    if (k === 'w') free.eye.addScaledVector(fwd, step);
    if (k === 's') free.eye.addScaledVector(fwd, -step);
    if (k === 'a') free.eye.addScaledVector(right, -step);
    if (k === 'd') free.eye.addScaledVector(right, step);
    state.dirty = true;
    kick();
  }
});

canvas.addEventListener('pointerdown', (e) => { state.drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { state.drag = null; });
addEventListener('pointermove', (e) => {
  if (!state.drag || state.playing) return;
  free.yaw -= (e.clientX - state.drag.x) * 0.004;
  free.pitch = Math.max(-1.4, Math.min(1.4, free.pitch - (e.clientY - state.drag.y) * 0.004));
  state.drag = { x: e.clientX, y: e.clientY };
  state.dirty = true;
  kick();
});
addEventListener('wheel', (e) => {
  if (state.playing) return;
  free.fov = Math.max(15, Math.min(90, free.fov + e.deltaY * 0.02));
  state.dirty = true;
  kick();
}, { passive: true });
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    if (state.playing) { state.resumeOnShow = true; audio.pause(); }
    state.last = 0;
  } else {
    if (state.resumeOnShow) { state.resumeOnShow = false; if (audio.src) audio.play().catch(() => {}); }
    state.dirty = true;
    kick();
  }
});

applySize();
state.dirty = true;
kick();
if (params.get('pre') !== '0') {
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  renderer.compileAsync(scene, camera).catch(() => {}).finally(() => {
    hidden.forEach((o) => { o.visible = false; });
    state.dirty = true;
    kick();
  });
}
let link = null;
const shared = { t: 0, wall: 0, playing: false };
const roomTime = (nowMs) => (shared.playing ? shared.t + (nowMs - shared.wall) / 1000 : shared.t);
function publishRoom() {
  if (!link) return;
  shared.t = state.t;
  shared.wall = Date.now();
  shared.playing = state.playing;
  link.publish({ t: shared.t, wall: shared.wall, playing: shared.playing, seed: SEED_TEXT });
}
function applyRoom(s) {
  if (s.seed !== SEED_TEXT) {
    const u = new URL(location.href);
    u.searchParams.set('seed', s.seed);
    location.replace(u.href);
    return;
  }
  shared.t = s.t;
  shared.wall = s.wall;
  shared.playing = s.playing;
  state.t = Math.min(SCORE.duration, roomTime(Date.now()));
  state.playing = s.playing;
  state.dirty = true;
  kick();
}
const roomName = params.get('room');
if (roomName) {
  const at0 = Number(params.get('at'));
  const t0 = Number.isFinite(at0) ? at0 : 0;
  Object.assign(shared, { t: t0, wall: Date.now(), playing: false });
  const initial = { k: 'state', t: t0, wall: shared.wall, playing: false, seed: SEED_TEXT };
  import('./port/room.js').then(({ startRoom }) => {
    link = startRoom({
      room: roomName,
      relays: params.get('relay') ? params.get('relay').split(',') : null,
      initial,
      onRemote: applyRoom,
    });
  });
}
const sceneGroups = { lids: lids.mesh, rays: rays.mesh, iris: iris.mesh, pupil: pupil.mesh, beads: beads.mesh, knot: knot.mesh, halo: haloDrips.mesh, sun: sun.mesh, stalks: stalks.mesh, orbs: orbs.mesh, serpents: serpents.mesh, tunnel: tunnel.mesh, idol: idol.mesh, hands: hands.mesh, circuit: circuit.mesh, field: field.mesh };
const sceneBits = {};
Object.keys(sceneGroups).forEach((name, i) => {
  const bit = i + 1;
  sceneBits[name] = bit;
  sceneGroups[name].traverse((o) => o.layers.set(bit));
});
camera.layers.enableAll();
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  window.__ctxLost = (window.__ctxLost || 0) + 1;
  backing.lost = true;
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = 0;
});
canvas.addEventListener('webglcontextrestored', () => {
  window.__ctxRestored = (window.__ctxRestored || 0) + 1;
  backing.lost = false;
  Object.assign(backing, { w: 0, h: 0, pending: true });
  state.last = 0;
  state.dirty = true;
  kick();
});
window.__scenes = {
  names: Object.keys(sceneBits),
  toggle(name, on) { if (on) camera.layers.enable(sceneBits[name]); else camera.layers.disable(sceneBits[name]); },
  irisMode(lite, transparent) { iris.mesh.material.uniforms.uLite.value = lite ? 1 : 0; iris.mesh.material.transparent = !!transparent; iris.mesh.material.needsUpdate = true; },
  info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, lost: window.__ctxLost || 0, restored: window.__ctxRestored || 0, frames: state.frames }; },
};
const at = Number(params.get('at'));
if (params.has('at') && Number.isFinite(at)) {
  state.t = Math.min(SCORE.duration, Math.max(0, at));
  audio.currentTime = state.t;
  state.dirty = true;
  kick();
}
window.__signal = { play, pause, reset, seek(t) { state.t = t; publishRoom(); state.dirty = true; kick(); }, state, get t() { return state.t; } };
