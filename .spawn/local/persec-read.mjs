const [port, outFile] = process.argv.slice(2);
const { appendFileSync } = await import('node:fs');
const ver = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params, sessionId) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params: params || {}, ...(sessionId ? { sessionId } : {}) }));
});
const t = Date.now();
const targets = (await send('Target.getTargets')).result.targetInfos;
const rows = [];
for (const w of targets.filter((x) => /worker/.test(x.type))) {
  const att = await send('Target.attachToTarget', { targetId: w.targetId, flatten: true });
  if (!att.result) { rows.push({ type: w.type, error: 'attach' }); continue; }
  const ev = await send('Runtime.evaluate', { expression: '(() => { const p = self.__probe; return p ? JSON.stringify({ perSec: p.perSec || [], createImageBitmap: p.createImageBitmap }) : null; })()', returnByValue: true }, att.result.sessionId);
  rows.push({ type: w.type, value: ev.result && ev.result.result ? ev.result.result.value : null, exception: ev.result && ev.result.exceptionDetails ? true : false });
}
appendFileSync(outFile, JSON.stringify({ t, rows }) + '\n');
ws.close();
