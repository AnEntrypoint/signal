import { writeFileSync } from 'node:fs';
const [port, prefix, expr] = process.argv.slice(2);
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page' && t.url.startsWith(prefix));
if (!page) { console.error('NO_PAGE ' + JSON.stringify(targets.map((t) => t.url).slice(0, 6))); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
const reply = new Promise((resolve) => { ws.onmessage = (e) => resolve(JSON.parse(e.data)); });
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
const m = await Promise.race([reply, new Promise((r) => setTimeout(() => r({ error: 'timeout' }), 20000))]);
console.log(JSON.stringify(m.result ? m.result.result.value : m).slice(0, 4000));
ws.close();
