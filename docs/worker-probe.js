(() => {
  const nativeFetch = self.fetch;
  self.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (/\/session\/attach(\?|$)/.test(url)) return Promise.reject(new TypeError('static build: no session attach server'));
    return nativeFetch.call(this, input, init);
  };
})();
(function () {
  class StubWebSocket {
    constructor(url) {
      this.url = String(url || '');
      this.readyState = 0;
      this.protocol = '';
      this.extensions = '';
      this.bufferedAmount = 0;
      this.binaryType = 'blob';
      this.onopen = null;
      this.onmessage = null;
      this.onerror = null;
      this.onclose = null;
      if (/session\/attach|body-lane/.test(this.url)) {
        setTimeout(() => { this.readyState = 1; const open = { type: 'open' }; if (this.onopen) this.onopen(open); }, 0);
      }
    }
    addEventListener() {}
    removeEventListener() {}
    dispatchEvent() { return true; }
    send() {}
    close() { this.readyState = 3; }
  }
  StubWebSocket.CONNECTING = 0;
  StubWebSocket.OPEN = 1;
  StubWebSocket.CLOSING = 2;
  StubWebSocket.CLOSED = 3;
  self.WebSocket = StubWebSocket;
})();
const P = (self.__probe = Object.assign(self.__probe || {}, {}));
P.sites = P.sites || {};
P.offHits = P.offHits || {};
const OFF = '__OFF__'.split(',');
const offOn = (group) => OFF.includes(group);
Error.stackTraceLimit = 8;
const siteRecord = (api) => {
  const stack = String(new Error().stack || '').split('\n');
  const key = api + ' @ ' + stack.slice(4, 7).map((l) => l.trim()).join(' < ').slice(0, 300);
  let s = P.sites[key];
  if (!s) { s = P.sites[key] = { calls: 0, bytes: 0, stack: stack.slice(0, 9).map((l) => l.trim()).join(' | ').slice(0, 900), perSec: {} }; }
  s.calls += 1;
  return s;
};
const siteBytes = (api, bytes) => {
  const s = siteRecord(api);
  const sec = Math.floor(Date.now() / 1000);
  s.bytes += bytes;
  s.perSec[sec] = (s.perSec[sec] || 0) + bytes;
  s.callsPerSec = s.callsPerSec || {};
  s.callsPerSec[sec] = (s.callsPerSec[sec] || 0) + 1;
  const callKeys = Object.keys(s.callsPerSec);
  if (callKeys.length > 40) delete s.callsPerSec[callKeys[0]];
  const keys = Object.keys(s.perSec);
  if (keys.length > 40) delete s.perSec[keys[0]];
};
const payloadBytes = (value, depth, seen) => {
  if (value === null || typeof value !== 'object' || depth > 5 || seen.has(value)) return 0;
  seen.add(value);
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  if (typeof ImageBitmap !== 'undefined' && value instanceof ImageBitmap) return value.width * value.height * 4;
  let total = 0;
  for (const key of Object.keys(value)) total += payloadBytes(value[key], depth + 1, seen);
  return total;
};
const payloadOf = (value) => payloadBytes(value, 0, new Set());
const wrapSite = (proto, name, api, bytesOf) => {
  const original = proto && proto[name];
  if (typeof original !== 'function') return;
  proto[name] = function (...args) { const result = original.apply(this, args); siteBytes(api, bytesOf(this, args, result)); return result; };
};
const offWrap = (proto, name, group) => {
  const original = proto && proto[name];
  if (typeof original !== 'function') return;
  proto[name] = function (...args) {
    if (offOn(group)) { P.offHits[group] = (P.offHits[group] || 0) + 1; return group === 'bitmap' ? null : undefined; }
    return original.apply(this, args);
  };
};
offWrap(GPUQueue.prototype, 'writeBuffer', 'uploads');
offWrap(GPUQueue.prototype, 'writeTexture', 'uploads');
offWrap(GPUCommandEncoder.prototype, 'copyTextureToBuffer', 'readbacks');
offWrap(GPUCommandEncoder.prototype, 'copyBufferToBuffer', 'readbacks');
offWrap(GPUComputePassEncoder.prototype, 'dispatchWorkgroups', 'compute');
offWrap(GPURenderPassEncoder.prototype, 'draw', 'draws');
offWrap(GPURenderPassEncoder.prototype, 'drawIndexed', 'draws');
offWrap(OffscreenCanvas.prototype, 'transferToImageBitmap', 'bitmap');
wrapSite(GPUDevice.prototype, 'createBuffer', 'createBuffer', (t, a) => (a[0] && a[0].size) || 0);
wrapSite(GPUDevice.prototype, 'createTexture', 'createTexture', () => 0);
wrapSite(GPUDevice.prototype, 'createBindGroup', 'createBindGroup', () => 0);
wrapSite(GPUQueue.prototype, 'writeBuffer', 'writeBuffer', (t, a) => payloadOf(a[2]));
wrapSite(GPUQueue.prototype, 'writeTexture', 'writeTexture', (t, a) => payloadOf(a[1]));
wrapSite(GPUQueue.prototype, 'submit', 'submit', () => 0);
wrapSite(GPUBuffer.prototype, 'mapAsync', 'mapAsync', (t) => t.size || 0);
wrapSite(GPUBuffer.prototype, 'getMappedRange', 'getMappedRange', (t, a, r) => (r && r.byteLength) || 0);
wrapSite(OffscreenCanvas.prototype, 'transferToImageBitmap', 'transferToImageBitmap', (t, a, r) => (r ? r.width * r.height * 4 : 0));
const cibSite = self.createImageBitmap;
if (typeof cibSite === 'function') {
  self.createImageBitmap = async function (...args) { const bmp = await cibSite.apply(this, args); siteBytes('createImageBitmap', bmp ? bmp.width * bmp.height * 4 : 0); return bmp; };
}
const basePostSite = self.postMessage;
self.postMessage = function (m, ...rest) {
  siteBytes('postMessage:' + (m && m.kind ? m.kind : typeof m), payloadOf(m));
  return basePostSite.call(this, m, ...rest);
};
