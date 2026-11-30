import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds] = process.argv.slice(2);
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page' && t.url.startsWith(url));
if (!page) { console.log('STAGE no-page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const events = [];
const t0 = Date.now();
const stamp = () => Date.now() - t0;
const describe = (args) => args.map((a) => a.value ?? a.description ?? a.type).join(' ');
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') events.push({ t: stamp(), kind: 'console.' + m.params.type, text: describe(m.params.args).slice(0, 400) });
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; events.push({ t: stamp(), kind: 'exception', text: ((d.exception && d.exception.description) || d.text || '').slice(0, 400), url: d.url || '', line: d.lineNumber }); }
  if (m.method === 'Log.entryAdded') events.push({ t: stamp(), kind: 'log.' + m.params.entry.level, text: (m.params.entry.text || '').slice(0, 300), url: m.params.entry.url || '' });
};
const send = (method, params) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); });
await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Page.reload', { ignoreCache: true });
await new Promise((r) => setTimeout(r, Number(seconds) * 1000));
const state = await send('Runtime.evaluate', { expression: "JSON.stringify({kernel: window.__spawnLastKernelLoadingState || null, said: window.__spawnKernelLoadingStateSaid || null, alert: (document.querySelector('[role=alert]') || {}).innerText || null, body: (document.body && document.body.innerText || '').slice(0, 300)})", returnByValue: true });
writeFileSync(outJson, JSON.stringify({ events, state: state.result && state.result.result && state.result.result.value }, null, 1));
console.log('STAGE written ' + outJson + ' events=' + events.length);
ws.close();
