const [port, outFile] = process.argv.slice(2);
const { appendFileSync } = await import('node:fs');
const TIMEOUT_MS = 4000;
const writeRow = (fields) => appendFileSync(outFile, JSON.stringify({ t: Date.now(), ...fields }) + '\n');
const fail = (reason) => { writeRow({ workers: 0, rows: [], error: reason }); console.error('PERSEC_READ_FAIL ' + reason); process.exit(1); };
let version = null;
try { version = await (await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(TIMEOUT_MS) })).json(); } catch (error) { fail('version ' + error.message); }
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve) => { ws.onopen = resolve; ws.onerror = () => fail('websocket error'); });
let nextId = 1;
const pending = new Map();
const workers = [];
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Target.attachedToTarget' && /worker/.test(m.params.targetInfo.type)) {
    workers.push({ sessionId: m.params.sessionId, type: m.params.targetInfo.type, url: m.params.targetInfo.url });
  }
};
const send = (method, params, sessionId) => new Promise((resolve) => {
  const id = nextId++;
  const timer = setTimeout(() => { pending.delete(id); resolve({ error: { message: 'timeout ' + method } }); }, TIMEOUT_MS);
  pending.set(id, (m) => { clearTimeout(timer); resolve(m); });
  ws.send(JSON.stringify({ id, method, params: params || {}, ...(sessionId ? { sessionId } : {}) }));
});
const t = Date.now();
const targets = await send('Target.getTargets');
if (!targets.result) fail('getTargets ' + JSON.stringify(targets.error));
for (const p of targets.result.targetInfos.filter((x) => x.type === 'page' || x.type === 'iframe')) {
  const att = await send('Target.attachToTarget', { targetId: p.targetId, flatten: true });
  if (att.result) await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, att.result.sessionId);
}
await new Promise((resolve) => setTimeout(resolve, 1000));
const expression = 'JSON.stringify((() => { const p = self.__probe; const mems = globalThis.__wasmMems || []; return { perSec: p ? p.perSec || [] : null, offHits: p ? p.offHits || null : null, msgKinds: p ? p.msgKinds || null : null, sites: p ? p.sites || null : null, wasmBytes: mems.reduce((a, m) => a + m.buffer.byteLength, 0), wasmCount: mems.length }; })())';
const rows = [];
for (const w of workers) {
  const ev = await send('Runtime.evaluate', { expression, returnByValue: true }, w.sessionId);
  const raised = ev.error ? ev.error.message : (ev.result && ev.result.exceptionDetails ? 'exception' : null);
  const value = ev.result && ev.result.result && ev.result.result.value ? JSON.parse(ev.result.result.value) : null;
  rows.push({ type: w.type, url: String(w.url || '').slice(0, 40), value, error: raised });
}
writeRow({ workers: workers.length, rows, targets: targets.result.targetInfos.length, ms: Date.now() - t });
ws.close();
process.exit(0);
