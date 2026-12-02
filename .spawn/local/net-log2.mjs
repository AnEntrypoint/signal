import { appendFileSync } from 'node:fs';
const [port, outFile, durationS] = process.argv.slice(2);
const ver = await (await fetch('http://127.0.0.1:' + port + '/json/version', { signal: AbortSignal.timeout(6000) })).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('websocket')); });
let nextId = 1;
const send = (method, params, sessionId) => new Promise((resolve) => {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params: params || {}, ...(sessionId ? { sessionId } : {}) }));
  setTimeout(() => resolve(null), 4000);
});
const write = (row) => appendFileSync(outFile, JSON.stringify({ t: Date.now(), ...row }) + '\n');
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.method === 'Target.attachedToTarget') {
    const sid = m.params.sessionId;
    write({ ev: 'attached', type: m.params.targetInfo.type, url: String(m.params.targetInfo.url).slice(0, 160) });
    send('Network.enable', {}, sid);
    send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sid);
    send('Runtime.runIfWaitingForDebugger', {}, sid);
    return;
  }
  if (!m.method) return;
  const p = m.params || {};
  if (m.method === 'Network.requestWillBeSent') write({ ev: 'request', url: String(p.request.url).slice(0, 300), method: p.request.method, type: p.type || '', sid: m.sessionId || '' });
  if (m.method === 'Network.responseReceived') write({ ev: 'response', url: String(p.response.url).slice(0, 300), status: p.response.status, sid: m.sessionId || '' });
  if (m.method === 'Network.loadingFailed') write({ ev: 'failed', type: p.type || '', error: p.errorText || '', blocked: p.blockedReason || '', sid: m.sessionId || '' });
};
send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
send('Target.setDiscoverTargets', { discover: true });
await new Promise((r) => setTimeout(r, Number(durationS) * 1000));
ws.close();
process.exit(0);
