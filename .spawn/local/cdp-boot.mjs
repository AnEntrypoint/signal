import { writeFileSync, appendFileSync } from 'node:fs';
const [port, url, outNdjson, seconds, origin] = process.argv.slice(2);
const siteOrigin = origin || url.split('/signal/')[0];
const t0 = Date.now();
const rec = (kind, data) => appendFileSync(outNdjson, JSON.stringify({ t: Date.now() - t0, kind, ...data }) + '\n');
writeFileSync(outNdjson, '');
const withTimeout = (p, ms, label) => Promise.race([p, new Promise((resolve) => setTimeout(() => resolve({ error: 'timeout ' + label }), ms))]);
const main = async () => {
  const list = await withTimeout(fetch('http://127.0.0.1:' + port + '/json/list').then((r) => r.json()), 10000, 'json/list');
  const page = list.find((t) => t.type === 'page' && /^https?:/.test(t.url)) || list.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await withTimeout(new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('ws error')); }), 10000, 'ws open');
  let nextId = 1;
  const pending = new Map();
  const send = (method, params) => withTimeout(new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); }), 15000, method);
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.consoleAPICalled') rec('console.' + m.params.type, { text: m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300) });
    if (m.method === 'Runtime.exceptionThrown') rec('exception', { text: String((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text).slice(0, 300), url: String(m.params.exceptionDetails.url || '').slice(-90) });
    if (m.method === 'Log.entryAdded') rec('log.' + m.params.entry.level, { text: String(m.params.entry.text).slice(0, 200), url: String(m.params.entry.url || '').slice(-90) });
    if (m.method === 'Network.loadingFailed') rec('net.failed', { error: m.params.errorText, type: m.params.type || '' });
  };
  await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable'); await send('Page.enable');
  await send('Page.navigate', { url });
  const end = Date.now() + Number(seconds) * 1000;
  while (Date.now() < end) {
    const st = await send('Runtime.evaluate', { expression: "JSON.stringify({ready: document.readyState, shown: document.documentElement.classList.contains('spawn-world-shown'), stood: document.documentElement.hasAttribute('data-spawn-stood'), kernel: (window.__spawnLastKernelLoadingState||{}).phase||null, wait: (window.__spawnLastKernelLoadingState||{}).bootWaitCondition||null, substatus: (window.__spawnLastKernelLoadingState||{}).substatus||null, world: (window.__spawnLastKernelLoadingState||{}).world||null, eye: (window.__spawnLastKernelLoadingState||{}).eye||null, iframes: document.querySelectorAll('iframe').length, alert: !!document.querySelector('[role=alert]')})", returnByValue: true });
    rec('state', { value: st.result && st.result.result ? st.result.result.value : st.error || 'none' });
    await new Promise((r) => setTimeout(r, 2000));
  }
  ws.close();
};
main().then(() => rec('done', {}), (error) => rec('error', { text: String(error.message || error) })).then(() => process.exit(0));
