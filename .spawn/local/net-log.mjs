import { appendFileSync } from 'node:fs';
const [port, outFile, durationS] = process.argv.slice(2);
const ver = await (await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(6000) })).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('websocket')); });
let nextId = 1;
const pending = new Map();
const send = (method, params, sessionId) => new Promise((resolve) => {
  const id = nextId++;
  const timer = setTimeout(() => { pending.delete(id); resolve({ error: { message: 'timeout ' + method } }); }, 6000);
  pending.set(id, (m) => { clearTimeout(timer); resolve(m); });
  ws.send(JSON.stringify({ id, method, params: params || {}, ...(sessionId ? { sessionId } : {}) }));
});
const write = (row) => appendFileSync(outFile, JSON.stringify({ t: Date.now(), ...row }) + '\n');
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (!m.method) return;
  const p = m.params || {};
  if (m.method === 'Network.requestWillBeSent') write({ ev: 'request', url: String(p.request.url).slice(0, 160), method: p.request.method, type: p.type || '' });
  if (m.method === 'Network.responseReceived') write({ ev: 'response', url: String(p.response.url).slice(0, 160), status: p.response.status });
  if (m.method === 'Network.loadingFailed') write({ ev: 'failed', type: p.type || '', error: p.errorText || '', blocked: p.blockedReason || '' });
  if (m.method === 'Network.webSocketCreated') write({ ev: 'websocket', url: String(p.url).slice(0, 160) });
};
const targets = await send('Target.getTargets');
for (const p of targets.result.targetInfos.filter((x) => x.type === 'page' || x.type === 'iframe')) {
  const att = await send('Target.attachToTarget', { targetId: p.targetId, flatten: true });
  if (att.result) {
    await send('Network.enable', {}, att.result.sessionId);
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, att.result.sessionId);
  }
}
await new Promise((resolve) => setTimeout(resolve, Number(durationS) * 1000));
ws.close();
process.exit(0);
