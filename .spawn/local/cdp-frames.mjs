import { writeFileSync, readFileSync } from 'node:fs';
import http from 'node:http';
const [port, url, outJson, seconds] = process.argv.slice(2);
const gatePort = readFileSync(new URL('../../.playwriter/port', import.meta.url), 'utf8').trim();
const deadline = Date.now() + Number(seconds) * 1000;
const log = (stage, detail) => console.log('STAGE ' + stage + ' ' + (detail || '') + ' ' + new Date().toISOString());
const lease = http.get({ host: '127.0.0.1', port: gatePort, path: '/__pwp/lease', headers: { 'x-pwp-pid': String(process.pid) } }, (res) => { res.on('data', () => {}); res.on('end', () => log('lease-ended')); });
lease.on('error', (error) => log('lease-error', error.message));
const samples = [];
const flush = () => writeFileSync(outJson, JSON.stringify(samples, null, 1));
const flushTimer = setInterval(flush, 10000);
const hook = "(() => { if (window.__frames2) return; window.__frames2 = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (callback) => { window.__frames2 += 1; return raf(callback); }; setInterval(() => { const n = window.__frames2; window.__frames2 = 0; if (n) console.log('FRAMES2 ' + JSON.stringify({ href: location.pathname.slice(0, 60), t: Date.now(), n })); }, 1000); })();";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let attempt = 0;
while (Date.now() < deadline - 2000) {
  attempt += 1;
  let page = null;
  try { page = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((t) => t.type === 'page'); } catch (e) { log('targets-error', e.message); }
  if (!page) { await sleep(2000); continue; }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve) => { ws.onopen = resolve; ws.onerror = resolve; });
  let nextId = 1;
  const pending = new Map();
  const send = (method, params) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); try { ws.send(JSON.stringify({ id, method, params: params || {} })); } catch (e) { resolve({}); } });
  let closed = false;
  const closedP = new Promise((resolve) => { ws.onclose = () => { closed = true; resolve(); }; ws.onerror = () => { closed = true; resolve(); }; });
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (text.startsWith('FRAMES2 ')) { try { const s = JSON.parse(text.slice(8)); if (s.t >= attemptStart) samples.push(s); } catch (e) {} }
    }
  };
  const attemptStart = Date.now() - 1000;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: hook, runImmediately: true });
  if (attempt === 1 || page.url.startsWith('chrome') === false) await send('Page.navigate', { url });
  log('attached', 'attempt=' + attempt + ' page=' + String(page.url).slice(0, 60));
  while (!closed && Date.now() < deadline) await Promise.race([sleep(1000), closedP]);
  try { ws.close(); } catch (e) {}
  if (!closed) break;
  log('detached', 'samples=' + samples.length);
  await sleep(2000);
}
clearInterval(flushTimer);
flush();
log('written', outJson + ' ' + samples.length);
lease.destroy();
process.exit(0);
