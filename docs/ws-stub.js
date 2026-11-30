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
        setTimeout(() => {
          this.readyState = StubWebSocket.CLOSED;
          const error = new Event('error');
          this.dispatchEvent(error);
          if (this.onerror) this.onerror(error);
          const close = new CloseEvent('close', { code: 1006, wasClean: false });
          this.dispatchEvent(close);
          if (this.onclose) this.onclose(close);
        }, 0);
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
  trace('stub-installed', { href: location.href.slice(0, 160) });
})();
