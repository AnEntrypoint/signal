import { readdirSync, readFileSync, readlinkSync, appendFileSync } from 'node:fs';
const [mode, ...rest] = process.argv.slice(2);
const readText = (path) => { try { return readFileSync(path, 'utf8'); } catch { return null; } };
const field = (text, key) => { const m = text.match(new RegExp('^' + key + ':\\s+(\\d+)', 'm')); return m ? Number(m[1]) : null; };
const readLink = (path) => { try { return readlinkSync(path); } catch { return null; } };
const sampleProcs = (needle) => {
  const procs = [];
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name) || Number(name) === process.pid) continue;
    const raw = readText('/proc/' + name + '/cmdline');
    if (!raw || !raw.includes(needle)) continue;
    const status = readText('/proc/' + name + '/status');
    if (!status) continue;
    const roll = readText('/proc/' + name + '/smaps_rollup');
    const words = raw.split(/\0| /).filter(Boolean);
    const typeArg = words.find((a) => a.startsWith('--type='));
    procs.push({
      pid: Number(name),
      ppid: field(status, 'PPid'),
      type: typeArg ? typeArg.slice('--type='.length) : 'browser',
      rss: field(status, 'VmRSS'),
      pd: roll ? field(roll, 'Private_Dirty') : null,
      exe: readLink('/proc/' + name + '/exe'),
      cmd: raw.replace(/\0/g, ' ').slice(0, 240),
    });
  }
  return procs;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sumByType = (procs) => {
  const acc = {};
  for (const p of procs) {
    const s = acc[p.type] || (acc[p.type] = { pd: 0, n: 0 });
    s.pd += p.pd || 0;
    s.n += 1;
  }
  return acc;
};
if (mode === 'sample') {
  const [needle, out, maxS] = rest;
  const start = Date.now();
  let seen = false;
  let idle = 0;
  while (Date.now() - start < Number(maxS) * 1000) {
    const procs = sampleProcs(needle);
    if (procs.length) { seen = true; idle = 0; } else if (seen && ++idle > 3) break;
    appendFileSync(out, JSON.stringify({ t: Date.now(), procs }) + '\n');
    await sleep(1000);
  }
} else if (mode === 'summary') {
  const lines = readText(rest[0]).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const t0 = lines[0].t;
  const perType = {};
  const perPid = {};
  for (const line of lines) {
    const at = line.t - t0;
    for (const [type, s] of Object.entries(sumByType(line.procs))) {
      const row = perType[type] || (perType[type] = { firstT: at, peakPdKb: 0, peakT: 0, peakProcs: 0, lastPdKb: 0 });
      if (s.pd > row.peakPdKb) { row.peakPdKb = s.pd; row.peakT = at; row.peakProcs = s.n; }
      row.lastPdKb = s.pd;
    }
    for (const p of line.procs) {
      const q = perPid[p.pid] || (perPid[p.pid] = { type: p.type, ppid: p.ppid, cmd: p.cmd, exe: p.exe, firstT: at, peakPdKb: 0, peakRssKb: 0 });
      q.peakPdKb = Math.max(q.peakPdKb, p.pd || 0);
      q.peakRssKb = Math.max(q.peakRssKb, p.rss || 0);
      q.lastT = at;
    }
  }
  console.log('samples=' + lines.length + ' perType=' + JSON.stringify(perType));
  const top = Object.entries(perPid).sort((a, b) => b[1].peakPdKb - a[1].peakPdKb).slice(0, 12).map(([pid, q]) => ({ pid: Number(pid), ...q }));
  console.log('topByPeakPrivateDirty=' + JSON.stringify(top));
}
