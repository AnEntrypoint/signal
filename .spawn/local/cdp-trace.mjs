import { writeFileSync, readFileSync, appendFileSync } from 'node:fs';
import http from 'node:http';
const [port, url, outJson, seconds] = process.argv.slice(2);
const gatePort = readFileSync(new URL('../../.playwriter/port', import.meta.url), 'utf8').trim();
const lease = http.get({ host: '127.0.0.1', port: gatePort, path: '/__pwp/lease', headers: { 'x-pwp-pid': String(process.pid) } }, (res) => { res.on('data', () => {}); });
lease.on('error', () => {});
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const traceEvents = [];
const frames = [];
let traceDone = null;
let traceCount = 0;
writeFileSync(outJson, '');
const traceFinished = new Promise((resolve) => { traceDone = resolve; });
ws.onclose = () => { console.log('STAGE ws-closed'); };
ws.onerror = (e) => console.log('STAGE ws-error ' + String((e && e.message) || 'error'));
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Tracing.dataCollected') { let chunk = ''; for (const e of m.params.value) { if ((e.dur || 0) >= 2000 || /GC|Shader|Pipeline|Compile|Resource|Dawn|TimeStamp|Commit|Submit|Frame|Fetch|Request|Response|Finish|Task|Paint|Draw|Buffer/.test(e.name || '')) { chunk += JSON.stringify(e) + '\n'; traceCount += 1; } } if (chunk) appendFileSync(outJson, chunk); }
  if (m.method === 'Tracing.tracingComplete') traceDone();
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (text.startsWith('FRAMES2 ')) { try { frames.push(JSON.parse(text.slice(8))); } catch (e) {} }
  }
};
const send = (method, params) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); });
const hook = "(() => { if (window.__frames2) return; window.__frames2 = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (callback) => { window.__frames2 += 1; return raf(callback); }; setInterval(() => { const n = window.__frames2; window.__frames2 = 0; console.timeStamp('FRAMES2 ' + JSON.stringify({ h: location.pathname.slice(0, 40), n })); console.log('FRAMES2 ' + JSON.stringify({ href: location.pathname.slice(0, 60), t: Date.now(), n })); }, 1000); })();";
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: hook, runImmediately: true });
const categories = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'v8', 'v8.gc', 'disabled-by-default-v8.cpu_profiler', 'gpu', 'disabled-by-default-gpu.dawn', 'loading', 'net', 'toplevel', 'blink.user_timing', 'cc', 'viz'];
await send('Tracing.start', { categories: categories.join(','), transferMode: 'ReportEvents' });
await send('Page.navigate', { url });
const endAt = Date.now() + Number(seconds) * 1000;
const flush = setInterval(() => writeFileSync(outJson + '.frames.json', JSON.stringify(frames)), 10000);
while (Date.now() < endAt) await new Promise((r) => setTimeout(r, 1000));
await send('Tracing.end');
await traceFinished;
clearInterval(flush);

writeFileSync(outJson + '.frames.json', JSON.stringify(frames));
console.log('STAGE written ' + outJson + ' events=' + traceCount + ' frames=' + frames.length);
lease.destroy();
ws.close();
process.exit(0);
