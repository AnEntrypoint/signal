import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, rmSync, mkdirSync } from 'node:fs';
const port = '9411';
const dir = '/workspace/tmp/signal/persec-red';
const out = dir + '/out.jsonl';
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const chrome = spawn('/usr/bin/chromium', ['--headless=new', '--no-sandbox', '--remote-debugging-port=' + port, '--user-data-dir=' + dir + '/profile', 'about:blank'], { detached: true, stdio: 'ignore' });
let version = null;
for (let i = 0; i < 80 && !version; i++) {
  try { version = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); } catch { await new Promise((r) => setTimeout(r, 250)); }
}
const page = await (await fetch('http://127.0.0.1:' + port + '/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
const source = 'self.__probe = { perSec: [{ t: 1, transfer: 2, close: 0 }] }; setInterval(() => {}, 1000);';
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'window.w = new Worker(URL.createObjectURL(new Blob([' + JSON.stringify(source) + '], { type: "text/javascript" })));', returnByValue: true } }));
await new Promise((resolve) => setTimeout(resolve, 2000));
ws.close();
spawnSync('node', ['/workspace/signal/world/signal-stage/.spawn/local/persec-read.mjs', port, out], { timeout: 20000 });
const text = (() => { try { return readFileSync(out, 'utf8'); } catch { return ''; } })();
process.kill(-chrome.pid, 'SIGTERM');
const ok = text.includes('"transfer":2');
console.log(ok ? 'PERSEC_RED_OK' : 'PERSEC_RED_FAIL ' + text.slice(0, 300));
process.exit(ok ? 0 : 1);
