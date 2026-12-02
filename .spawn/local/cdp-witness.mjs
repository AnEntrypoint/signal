import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds, origin] = process.argv.slice(2);
const siteOrigin = origin || 'http://127.0.0.1:4190';
const out = { requests: 0, requestsLocal: 0, requestsOutside: [], blockedCount: 0, blocked: [], failedCount: 0, failed: [], websockets: 0, websocketUrls: [], state: null, error: null };
const finish = (extra) => { Object.assign(out, extra || {}); writeFileSync(outJson, JSON.stringify(out, null, 1)); console.log('STAGE written ' + outJson + ' requests=' + out.requests + ' error=' + (out.error || 'none')); };
const withTimeout = (p, ms, label) => Promise.race([p, new Promise((resolve) => setTimeout(() => resolve({ error: 'timeout ' + label }), ms))]);
const allowed = (u) => u.startsWith(siteOrigin + '/') || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:');
const main = async () => {
  const list = await withTimeout(fetch('http://127.0.0.1:' + port + '/json/list').then((r) => r.json()), 10000, 'json/list');
  if (!Array.isArray(list)) throw new Error('no target list: ' + JSON.stringify(list).slice(0, 200));
  const pages = list.filter((t) => t.type === 'page' && /^https?:/.test(t.url));
  const page = pages[0] || list.find((t) => t.type === 'page');
  if (!page || !page.webSocketDebuggerUrl) throw new Error('no page target (' + list.map((t) => t.type + ':' + t.url).join(', ').slice(0, 300) + ')');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await withTimeout(new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('ws error')); }), 10000, 'ws open');
  let nextId = 1;
  const pending = new Map();
  const send = (method, params) => withTimeout(new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); }), 15000, method);
  const reqs = new Map();
  const failedOn = new Map();
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Network.requestWillBeSent') { out.requests += 1; const u = m.params.request.url; if (u.startsWith(siteOrigin + '/')) out.requestsLocal += 1; }
    if (m.method === 'Network.webSocketCreated') { out.websockets += 1; out.websocketUrls.push(String(m.params.url).slice(0, 200)); }
    if (m.method === 'Network.loadingFailed') { out.failedCount += 1; out.failed.push({ error: m.params.errorText, type: m.params.type || '', requestId: m.params.requestId }); }
    if (m.method === 'Fetch.requestPaused') {
      const u = m.params.request.url;
      if (allowed(u)) ws.send(JSON.stringify({ id: nextId++, method: 'Fetch.continueRequest', params: { requestId: m.params.requestId } }));
      else { out.blockedCount += 1; out.blocked.push(u.slice(0, 200)); if (out.blocked.length <= 50) out.blocked.length; ws.send(JSON.stringify({ id: nextId++, method: 'Fetch.failRequest', params: { requestId: m.params.requestId, errorReason: 'BlockedByClient' } })); }
    }
  };
  await send('Network.enable');
  await send('Runtime.enable');
  await send('Page.enable');
  const f = await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  if (f.error) throw new Error('Fetch.enable: ' + f.error);
  const nav = await withTimeout(new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method: 'Page.navigate', params: { url } })); }), 60000, 'Page.navigate');
  if (nav.error) throw new Error('Page.navigate: ' + nav.error);
  await new Promise((r) => setTimeout(r, Number(seconds) * 1000));
  const st = await send('Runtime.evaluate', { expression: "JSON.stringify({shown: document.documentElement.classList.contains('spawn-world-shown'), stood: document.documentElement.hasAttribute('data-spawn-stood'), alert: (function(){ var n=[...document.querySelectorAll('[role=alert]')].filter(function(e){var r=e.getBoundingClientRect();var s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';}); return n.length?n.map(function(e){return e.innerText.slice(0,120);}):null; })(), kernel: (window.__spawnLastKernelLoadingState||{}).phase || null, eye: (window.__spawnLastKernelLoadingState||{}).eye || null, progress: window.__spawnLastKernelLoadingState || null, retries: window.__spawnStartRetries || 0})", returnByValue: true });
  out.state = st.result && st.result.result ? st.result.result.value : JSON.stringify(st).slice(0, 300);
  out.requestsOutside = [];
  ws.close();
};
main().then(() => finish(), (error) => finish({ error: String(error && error.message || error) })).then(() => process.exit(0));
