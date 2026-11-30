const [port, outFile] = process.argv.slice(2);
const { appendFileSync } = await import('node:fs');
const ver = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const workers = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Target.attachedToTarget' && /worker/.test(m.params.targetInfo.type)) {
    workers.push({ sessionId: m.params.sessionId, type: m.params.targetInfo.type, url: m.params.targetInfo.url });
  }
};
const send = (method, params, sessionId) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params: params || {}, ...(sessionId ? { sessionId } : {}) }));
});
const t = Date.now();
const targets = (await send('Target.getTargets')).result.targetInfos;
for (const p of targets.filter((x) => x.type === 'page' || x.type === 'iframe')) {
  const att = await send('Target.attachToTarget', { targetId: p.targetId, flatten: true });
  if (att.result) await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, att.result.sessionId);
}
await new Promise((resolve) => setTimeout(resolve, 1000));
const expression = '(() => { const p = self.__probe; const mems = globalThis.__wasmMems || []; return JSON.stringify({ perSec: p ? p.perSec || [] : null, offHits: p ? p.offHits || null : null, msgKinds: p ? p.msgKinds || null : null, wasmBytes: mems.reduce((a, m) => a + m.buffer.byteLength, 0), wasmCount: mems.length }); })()';
const rows = [];
for (const w of workers) {
  const ev = await send('Runtime.evaluate', { expression, returnByValue: true }, w.sessionId);
  const value = ev.result && ev.result.result ? ev.result.result.value : null;
  rows.push({ type: w.type, url: String(w.url || '').slice(0, 40), value: value ? JSON.parse(value) : null, exception: Boolean(ev.result && ev.result.exceptionDetails) });
}
appendFileSync(outFile, JSON.stringify({ t, workers: workers.length, rows }) + '\n');
ws.close();
