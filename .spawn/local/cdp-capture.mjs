import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds] = process.argv.slice(2);
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const send = (method, params) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); });
const events = [];
const t0 = Date.now();
const hook = String.raw`(() => {
  const cap = (kind, detail) => { try { console.log('CAPTURE ' + JSON.stringify(Object.assign({ kind, href: location.href.slice(0, 160), t: Date.now() }, detail)).slice(0, 2400)); } catch (e) {} };
  const describe = (data) => { try { return { type: data && typeof data === 'object' ? (data.type || data.kind || null) : typeof data, keys: data && typeof data === 'object' ? Object.keys(data).slice(0, 12) : null, preview: JSON.stringify(data).slice(0, 600) }; } catch (e) { return { type: typeof data, preview: String(data).slice(0, 200) }; } };
  const nativePost = window.postMessage.bind(window);
  window.postMessage = function (message, ...rest) { cap('post-out', { target: this === window ? 'self' : 'other', origin: rest[0] && rest[0].targetOrigin !== undefined ? String(rest[0].targetOrigin) : (typeof rest[0] === 'string' ? rest[0] : ''), data: describe(message) }); return nativePost(message, ...rest); };
  window.addEventListener('message', (event) => cap('post-in', { origin: event.origin, fromParent: event.source === window.parent, data: describe(event.data) }), true);
})();`;
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: hook, runImmediately: true });
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (text.startsWith('CAPTURE ')) { try { events.push({ at: Date.now() - t0, ...JSON.parse(text.slice(8)) }); } catch (e) {} }
  }
};
await send('Page.navigate', { url });
await new Promise((resolve) => setTimeout(resolve, Number(seconds) * 1000));
writeFileSync(outJson, JSON.stringify(events, null, 1));
console.log('CAPTURED ' + events.length);
ws.close();
