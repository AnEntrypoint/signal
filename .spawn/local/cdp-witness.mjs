import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds, origin] = process.argv.slice(2);
const siteOrigin = origin || 'http://127.0.0.1:4190';
const allowed = (u) => u.startsWith(siteOrigin + '/') || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:');
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page');
if (!page) { console.log('STAGE no-page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const requests = [];
const blocked = [];
const failed = [];
const urlById = new Map();
const wsCreated = [];
const send = (method, params) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); });
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Network.requestWillBeSent') { urlById.set(m.params.requestId, m.params.request.url); requests.push({ url: m.params.request.url.slice(0, 200), type: m.params.type || '' }); }
  if (m.method === 'Network.webSocketCreated') wsCreated.push(m.params.url.slice(0, 200));
  if (m.method === 'Network.loadingFailed') failed.push({ url: (urlById.get(m.params.requestId) || '').slice(0, 200), type: m.params.type || '', error: m.params.errorText || '', blockedReason: m.params.blockedReason || null });
  if (m.method === 'Fetch.requestPaused') {
    const u = m.params.request.url;
    if (allowed(u)) send('Fetch.continueRequest', { requestId: m.params.requestId });
    else { blocked.push(u.slice(0, 200)); send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' }); }
  }
};
await send('Network.enable');
await send('Page.enable');
await send('Runtime.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
await send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, Number(seconds) * 1000));
const state = await send('Runtime.evaluate', { expression: "JSON.stringify({shown: document.documentElement.classList.contains('spawn-world-shown'), stood: document.documentElement.hasAttribute('data-spawn-stood'), alert: (function(){ var n=[...document.querySelectorAll('[role=alert]')].filter(function(e){var r=e.getBoundingClientRect();var s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';}); return n.length?n.map(function(e){return e.innerText.slice(0,120);}):null; })(), kernel: (window.__spawnLastKernelLoadingState || {}).phase || null, eye: (window.__spawnLastKernelLoadingState || {}).eye || null})", returnByValue: true });
const page200 = requests.filter((r) => r.url.startsWith(siteOrigin + '/')).length;
const outside = requests.filter((r) => !allowed(r.url));
writeFileSync(outJson, JSON.stringify({ websockets: wsCreated.length, websocketUrls: wsCreated.slice(0, 20), requests: requests.length, requestsLocal: page200, requestsOutside: outside.slice(0, 50), blockedCount: blocked.length, blocked: blocked.slice(0, 50), failedCount: failed.length, failed: failed.slice(0, 50), state: state.result && state.result.result && state.result.result.value }, null, 1));
console.log('STAGE written ' + outJson + ' requests=' + requests.length + ' blocked=' + blocked.length + ' failed=' + failed.length);
ws.close();
