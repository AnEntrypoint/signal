(function () {
  const revokeNow = URL.revokeObjectURL.bind(URL);
  URL.revokeObjectURL = (url) => { setTimeout(() => revokeNow(url), 5000 + Math.random() * 5000); };
})();
(function () {
  const trace = (kind, detail) => {
    try { console.log('TRACE ' + kind + ' ' + JSON.stringify(detail).slice(0, 700)); } catch (error) {}
  };
  const here = () => String(new Error().stack || '').split('\n').slice(2, 9).map((line) => line.trim()).join(' | ');
  class StubWebSocket extends EventTarget {
    constructor(url) {
      super();
      this.readyState = StubWebSocket.CONNECTING;
      this.url = String(url || '');
      this.protocol = '';
      this.extensions = '';
      this.bufferedAmount = 0;
      this.binaryType = 'blob';
      this.onopen = null;
      this.onmessage = null;
      this.onerror = null;
      this.onclose = null;
      trace('websocket-stub', { url: this.url.slice(0, 160) });
      if (/session\/attach|body-lane/.test(this.url)) {
        const open = new Event('open');
        setTimeout(() => { this.readyState = StubWebSocket.OPEN; this.dispatchEvent(open); if (this.onopen) this.onopen(open); }, 0);
      }
    }
    send() {}
    close() {}
  }
  StubWebSocket.CONNECTING = 0;
  StubWebSocket.OPEN = 1;
  StubWebSocket.CLOSING = 2;
  StubWebSocket.CLOSED = 3;
  window.WebSocket = StubWebSocket;
  const originalSet = URLSearchParams.prototype.set;
  URLSearchParams.prototype.set = function (name, value) {
    if (name === 'bust') trace('bust', { value: String(value), href: location.href.slice(0, 120), stack: here() });
    return originalSet.call(this, name, value);
  };
  window.addEventListener('message', (event) => {
    const data = event.data;
    trace('message', { origin: event.origin, type: data && typeof data === 'object' ? data.type : typeof data, fromParent: event.source === window.parent, fromSelf: event.source === window });
  }, true);
  document.addEventListener('visibilitychange', () => trace('visibility', { state: document.visibilityState }));
  window.addEventListener('pagehide', () => trace('pagehide', { href: location.href.slice(0, 120) }));
  window.addEventListener('pageshow', () => trace('pageshow', { href: location.href.slice(0, 120) }));
  trace('gpu', { hasGpu: Boolean(navigator.gpu), href: location.href.slice(0, 100) });
  let frameCount = 0;
  const rafNative = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => { frameCount += 1; return rafNative(callback); };
  setInterval(() => { if (frameCount > 0) trace('frames', { perSec: frameCount }); frameCount = 0; }, 1000);
  const NativeWorkerProbe = window.Worker;
  const probePatchUrl = new URL('/signal/worker-stub.js', location.origin).href;
  window.Worker = function (url, options) {
    const resolvedProbe = new URL(String(url), location.href).href;
    const isModuleProbe = Boolean(options && options.type === 'module');
    const probeBody = isModuleProbe ? 'import "' + probePatchUrl + '";\nimport "' + resolvedProbe + '";' : 'importScripts("' + probePatchUrl + '");\nimportScripts("' + resolvedProbe + '");';
    return new NativeWorkerProbe(URL.createObjectURL(new Blob([probeBody], { type: 'text/javascript' })), options);
  };
  window.Worker.prototype = NativeWorkerProbe.prototype;
  trace('stub-installed', { href: location.href.slice(0, 160) });
})();
