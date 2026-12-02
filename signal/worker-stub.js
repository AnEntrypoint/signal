(() => {
  class StubWebSocket extends EventTarget {
    constructor(url) {
      super();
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
        setTimeout(() => { this.readyState = 1; const open = new Event('open'); this.dispatchEvent(open); if (this.onopen) this.onopen(open); }, 0);
      } else {
        setTimeout(() => { this.readyState = 3; const error = new Event('error'); this.dispatchEvent(error); if (this.onerror) this.onerror(error); const close = { type: 'close', code: 1006, reason: '', wasClean: false }; this.dispatchEvent(new Event('close')); if (this.onclose) this.onclose(close); }, 1500);
      }
    }
    send() {}
    close() { this.readyState = 3; }
  }
  StubWebSocket.CONNECTING = 0;
  StubWebSocket.OPEN = 1;
  StubWebSocket.CLOSING = 2;
  StubWebSocket.CLOSED = 3;
  self.WebSocket = StubWebSocket;
})();
(() => {
  const nativeFetch = self.fetch;
  self.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (/\/session\/attach(\?|$)/.test(url)) return Promise.reject(new TypeError('static build: no session attach server'));
    return nativeFetch.call(this, input, init);
  };
  const revoke = URL.revokeObjectURL.bind(URL);
  URL.revokeObjectURL = (url) => { setTimeout(() => revoke(url), 5000 + Math.random() * 5000); };
})();
