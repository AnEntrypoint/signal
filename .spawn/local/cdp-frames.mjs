import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds] = process.argv.slice(2);
const log = (stage, detail) => console.log('STAGE ' + stage + ' ' + (detail || ''));
const withDeadline = (promise, ms, stage) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('deadline ' + ms + 'ms at ' + stage)), ms))]);
const targets = await withDeadline((async () => (await fetch('http://127.0.0.1:' + port + '/json/list')).json())(), 20000, 'targets');
const page = targets.find((t) => t.type === 'page');
if (!page) { log('no-page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await withDeadline(new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; }), 10000, 'cdp-attach');
let nextId = 1;
const pending = new Map();
const samples = [];
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (text.startsWith('FRAMES2 ')) { try { samples.push(JSON.parse(text.slice(8))); } catch (e) {} }
  }
};
const send = (method, params) => withDeadline(new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); }), 15000, method);
await send('Page.enable');
await send('Runtime.enable');
const hook = "(() => { if (window.__frames2) return; window.__frames2 = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (callback) => { window.__frames2 += 1; return raf(callback); }; setInterval(() => { const n = window.__frames2; window.__frames2 = 0; if (n) console.log('FRAMES2 ' + JSON.stringify({ href: location.pathname.slice(0, 60), t: Date.now(), n })); }, 1000); })();";
await send('Page.addScriptToEvaluateOnNewDocument', { source: hook, runImmediately: true });
log('hook-installed');
await send('Page.navigate', { url });
log('navigated', url);
await new Promise((resolve) => setTimeout(resolve, Number(seconds) * 1000));
writeFileSync(outJson, JSON.stringify(samples, null, 1));
log('written', outJson + ' ' + samples.length);
ws.close();
process.exit(0);
