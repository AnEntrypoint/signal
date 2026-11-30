import { writeFileSync, readFileSync } from 'node:fs';
import http from 'node:http';
const [port, url, outJson, seconds] = process.argv.slice(2);
const gatePort = readFileSync(new URL('../../.playwriter/port', import.meta.url), 'utf8').trim();
const startedAt = Date.now();
const log = (stage, detail) => console.log('STAGE ' + stage + ' ' + (detail || ''));
const lease = http.get({ host: '127.0.0.1', port: gatePort, path: '/__pwp/lease', headers: { 'x-pwp-pid': String(process.pid) } }, (res) => { res.on('data', () => {}); res.on('error', () => {}); });
lease.on('error', (error) => log('lease-error', error.message));
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page');
if (!page) { log('no-page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const samples = [];
const flush = () => writeFileSync(outJson, JSON.stringify(samples.filter((s) => s.t >= startedAt - 1000), null, 1));
ws.onerror = (event) => log('ws-error', String((event && event.message) || (event && event.type) || 'error'));
ws.onclose = () => { log('ws-closed', 'samples=' + samples.length); flush(); };
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (text.startsWith('FRAMES2 ')) { try { samples.push(JSON.parse(text.slice(8))); } catch (e) {} }
  }
};
const send = (method, params) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); });
await send('Page.enable');
await send('Runtime.enable');
const hook = "(() => { if (window.__frames2) return; window.__frames2 = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (callback) => { window.__frames2 += 1; return raf(callback); }; setInterval(() => { const n = window.__frames2; window.__frames2 = 0; if (n) console.log('FRAMES2 ' + JSON.stringify({ href: location.pathname.slice(0, 60), t: Date.now(), n })); }, 1000); })();";
await send('Page.addScriptToEvaluateOnNewDocument', { source: hook, runImmediately: true });
log('hook-installed', 'lease-port=' + gatePort);
await send('Page.navigate', { url });
log('navigated', url);
const flushTimer = setInterval(flush, 10000);
await new Promise((resolve) => setTimeout(resolve, Number(seconds) * 1000));
clearInterval(flushTimer);
flush();
log('written', outJson + ' ' + samples.filter((s) => s.t >= startedAt - 1000).length);
lease.destroy();
ws.close();
process.exit(0);
