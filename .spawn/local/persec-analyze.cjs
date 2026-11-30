const fs = require('fs');
const file = process.argv[2];
if (!fs.existsSync(file)) { console.log('NO_PERSEC_FILE ' + file); process.exit(2); }
const rows = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
if (!rows.some((r) => r.rows && r.rows.length)) { console.log('NO_PERSEC_ROWS ' + file + ' lines=' + rows.length + ' last_error=' + (rows[rows.length - 1].error || 'none')); process.exit(2); }
for (const row of rows) {
  const parts = (row.rows || []).filter((r) => r.value).map((r) => r.value);
  const wasm = parts.reduce((a, v) => a + (v.wasmBytes || 0), 0);
  const offHits = parts.map((v) => JSON.stringify(v.offHits || {})).filter((s) => s !== '{}');
  const msgs = parts.map((v) => v.msgKinds ? Object.values(v.msgKinds).reduce((a, b) => a + b, 0) : 0).reduce((a, b) => a + b, 0);
  console.log(new Date(row.t).toISOString().slice(11, 19), 'workers=' + row.workers, 'wasmMB=' + Math.round(wasm / 1048576), 'msgs=' + msgs, 'offHits=' + (offHits.join(' ') || '-'), 'error=' + (row.error || '-'));
}
