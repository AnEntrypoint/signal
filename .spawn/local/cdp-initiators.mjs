import { writeFileSync } from 'node:fs';
const [port, url, outJson, seconds] = process.argv.slice(2);
const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
const page = targets.find((t) => t.type === 'page' && t.url.includes('anentrypoint.github.io') || t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
const reqs = new Map();
const failed = [];
const send = (method, params, sessionId) => new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); const msg = { id, method, params: params || {} }; if (sessionId) msg.sessionId = sessionId; ws.send(JSON.stringify(msg)); });
const summarizeStack = (initiator) => { const frames = []; const walk = (st) => { if (!st) return; for (const cf of (st.callFrames || [])) frames.push((cf.functionName || '(anon)') + ' @' + String(cf.url || '').slice(-60) + ':' + cf.lineNumber + ':' + cf.columnNumber); if (st.parent) walk(st.parent); }; walk(initiator.stack); return { type: initiator.type, url: initiator.url || '', frames: frames.slice(0, 8) }; };
ws.onmessage = (event) => {
  const m = JSON.parse(event.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Target.attachedToTarget') {
    const sid = m.params.sessionId;
    send('Network.enable', {}, sid);
    send('Runtime.runIfWaitingForDebugger', {}, sid);
  }
  if (m.method === 'Network.requestWillBeSent') {
    const u = m.params.request.url;
    if (!/\/session\/attach|world-store|__local|session\/world|mp3|\/mark\//.test(u)) return;
    reqs.set(m.params.requestId, { url: u.slice(0, 200), method: m.params.request.method, type: m.params.type || '', initiator: summarizeStack(m.params.initiator || {}), session: m.sessionId ? 'worker' : 'page', redirect: !!m.params.redirectResponse });
  }
  if (m.method === 'Network.loadingFailed') {
    const r = reqs.get(m.params.requestId);
    failed.push({ requestId: m.params.requestId, error: m.params.errorText, canceled: !!m.params.canceled, type: m.params.type || '', request: r || null });
  }
  if (m.method === 'Network.responseReceived') {
    const r = reqs.get(m.params.requestId);
    if (r) r.status = m.params.response.status;
  }
};
await send('Network.enable');
await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
await send('Page.enable');
await send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, Number(seconds) * 1000));
const result = { failed: failed.map((f) => ({ error: f.error, canceled: f.canceled, type: f.type, url: f.request ? f.request.url : '?', status: f.request ? f.request.status : null, session: f.request ? f.request.session : null, initiator: f.request ? f.request.initiator : null })), responses404: [...reqs.values()].filter((r) => r.status >= 400).map((r) => ({ url: r.url, status: r.status, session: r.session, initiator: r.initiator })) };
result.summary = { failedTrue: result.failed.filter((f) => !(f.error === 'net::ERR_ABORTED' && f.url !== '?')).length + result.responses404.length, cancelledByPage: result.failed.filter((f) => f.error === 'net::ERR_ABORTED' && f.url !== '?').length, failedDetail: result.failed.filter((f) => !(f.error === 'net::ERR_ABORTED' && f.url !== '?')).map((f) => f.error + ' ' + f.url.slice(0, 80)), r4xx: result.responses404.length };
writeFileSync(outJson, JSON.stringify(result, null, 1));
console.log('STAGE written ' + outJson + ' failedTrue=' + result.summary.failedTrue + ' cancelledByPage=' + result.summary.cancelledByPage + ' 4xx=' + result.responses404.length);
ws.close();
process.exit(0);
