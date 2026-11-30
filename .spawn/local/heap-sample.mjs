import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
const [port, outFile, durationS, snapDir] = process.argv.slice(2);
const TIMEOUT_MS = 6000;
const ver = await (await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(TIMEOUT_MS) })).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('websocket')); });
let nextId = 1;
const pending = new Map();
const sessions = new Map();
let snapChunks = null;
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Target.attachedToTarget') {
    const info = m.params.targetInfo;
    if (/worker|page|iframe/.test(info.type)) sessions.set(m.params.sessionId, { sessionId: m.params.sessionId, type: info.type, url: String(info.url || '').slice(0, 60), targetId: info.targetId });
  }
  if (m.method === 'HeapProfiler.addHeapSnapshotChunk' && snapChunks && m.sessionId === snapChunks.sessionId) snapChunks.parts.push(m.params.chunk);
};
const send = (method, params, sessionId, timeoutMs = TIMEOUT_MS) => new Promise((resolve) => {
  const id = nextId++;
  const timer = setTimeout(() => { pending.delete(id); resolve({ error: { message: 'timeout ' + method } }); }, timeoutMs);
  pending.set(id, (m) => { clearTimeout(timer); resolve(m); });
  ws.send(JSON.stringify({ id, method, params: params || {}, ...(sessionId ? { sessionId } : {}) }));
});
const targets = await send('Target.getTargets');
for (const p of targets.result.targetInfos.filter((x) => x.type === 'page' || x.type === 'iframe')) {
  const att = await send('Target.attachToTarget', { targetId: p.targetId, flatten: true });
  if (att.result) await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, att.result.sessionId);
}
await new Promise((resolve) => setTimeout(resolve, 1500));
const start = Date.now();
const snapTimes = (snapDir ? [8, 24] : []);
let snapTarget = null;
const takeSnapshot = async (session, label) => {
  snapChunks = { sessionId: session.sessionId, parts: [] };
  await send('HeapProfiler.enable', {}, session.sessionId);
  const res = await send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }, session.sessionId, 120000);
  const text = snapChunks.parts.join('');
  snapChunks = null;
  mkdirSync(snapDir, { recursive: true });
  writeFileSync(snapDir + '/' + label + '.heapsnapshot', text);
  appendFileSync(outFile, JSON.stringify({ t: Date.now(), snapshot: label, target: session.url, bytes: text.length, error: res.error ? res.error.message : null }) + '\n');
};
while (Date.now() - start < Number(durationS) * 1000) {
  const elapsed = (Date.now() - start) / 1000;
  const row = { t: Date.now(), elapsed: Math.round(elapsed), sessions: [] };
  for (const s of sessions.values()) {
    const heap = await send('Runtime.getHeapUsage', {}, s.sessionId);
    row.sessions.push({ type: s.type, url: s.url, targetId: s.targetId, used: heap.result ? heap.result.usedSize : null, total: heap.result ? heap.result.totalSize : null, error: heap.error ? heap.error.message : null });
  }
  appendFileSync(outFile, JSON.stringify(row) + '\n');
  if (snapDir && snapTimes.length && elapsed >= snapTimes[0]) {
    const top = row.sessions.filter((x) => x.used !== null).sort((a, b) => b.used - a.used)[0];
    if (top) {
      snapTarget = snapTarget || top.targetId;
      const session = [...sessions.values()].find((s) => s.targetId === snapTarget);
      if (session) await takeSnapshot(session, 'snap-' + Math.round(elapsed) + 's');
    }
    snapTimes.shift();
  }
  await new Promise((resolve) => setTimeout(resolve, 2000));
}
ws.close();
process.exit(0);
