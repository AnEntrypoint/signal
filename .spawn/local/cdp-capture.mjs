import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds] = process.argv.slice(2);
const log = (stage, detail) => console.log('STAGE ' + stage + ' ' + (detail || ''));
const withDeadline = (promise, ms, stage) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('deadline ' + ms + 'ms at ' + stage)), ms))]);
const version = await withDeadline((async () => (await fetch('http://127.0.0.1:' + port + '/json/version')).json())(), 20000, 'browser-up');
log('browser-up', version.Browser);
const targets = await withDeadline((async () => (await fetch('http://127.0.0.1:' + port + '/json/list')).json())(), 10000, 'targets');
const page = targets.find((t) => t.type === 'page');
if (!page) { log('no-page', JSON.stringify(targets.map((t) => t.url).slice(0, 5))); process.exit(1); }
log('top-page-found', page.url.slice(0, 80));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await withDeadline(new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; }), 10000, 'cdp-attach');
log('cdp-attached');
let nextId = 1;
const pending = new Map();
const events = [];
const t0 = Date.now();
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (text.startsWith('CAPTURE ')) { try { events.push(Object.assign({ at: Date.now() - t0 }, JSON.parse(text.slice(8)))); } catch (e) {} }
  }
};
const send = (method, params) => withDeadline(new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); }), 15000, method);
await send('Page.enable');
await send('Runtime.enable');
const hook = "(() => { const cap = (kind, detail) => { try { console.log('CAPTURE ' + JSON.stringify(Object.assign({ kind, href: location.href.slice(0, 160), t: Date.now() }, detail)).slice(0, 2400)); } catch (e) {} }; const describe = (data) => { try { return { type: data && typeof data === 'object' ? (data.type || data.kind || null) : typeof data, keys: data && typeof data === 'object' ? Object.keys(data).slice(0, 12) : null, preview: JSON.stringify(data).slice(0, 600) }; } catch (e) { return { type: typeof data, preview: String(data).slice(0, 200) }; } }; const nativePost = window.postMessage.bind(window); window.postMessage = function (message, ...rest) { cap('post-out', { target: this === window ? 'self' : 'other', origin: typeof rest[0] === 'string' ? rest[0] : (rest[0] && rest[0].targetOrigin !== undefined ? String(rest[0].targetOrigin) : ''), data: describe(message) }); return nativePost(message, ...rest); }; window.addEventListener('message', (event) => cap('post-in', { origin: event.origin, fromParent: event.source === window.parent, data: describe(event.data) }), true); })();";
await send('Page.addScriptToEvaluateOnNewDocument', { source: hook, runImmediately: true });
log('hook-installed');
await send('Page.navigate', { url });
log('navigated', url);
for (let elapsed = 0; elapsed < Number(seconds); elapsed += 2) {
  await new Promise((resolve) => setTimeout(resolve, 2000));
  log('capturing', events.length + ' messages at ' + (Date.now() - t0) + 'ms');
}
writeFileSync(outJson, JSON.stringify(events, null, 1));
log('written', outJson + ' ' + events.length);
ws.close();
process.exit(0);
