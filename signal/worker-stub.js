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
