import { writeFileSync } from 'node:fs';
const [port, outPng, prefix] = process.argv.slice(2);
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page' && t.url.startsWith(prefix || 'http'));
if (!page) { console.error('NO_PAGE prefix=' + prefix + ' urls=' + JSON.stringify(targets.map((t) => t.url).slice(0, 6))); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
const reply = new Promise((resolve) => { ws.onmessage = (e) => resolve(JSON.parse(e.data)); });
ws.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png' } }));
const m = await Promise.race([reply, new Promise((r) => setTimeout(() => r({ error: 'timeout' }), 30000))]);
if (!m.result) { console.error('SHOT_FAIL ' + JSON.stringify(m.error || m).slice(0, 200)); process.exit(2); }
writeFileSync(outPng, Buffer.from(m.result.data, 'base64'));
console.log('SHOT ' + outPng + ' from ' + page.url.slice(0, 80));
ws.close();
