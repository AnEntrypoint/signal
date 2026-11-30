const fs = require('fs');
const [a, b] = process.argv.slice(2);
const aggregate = (file) => {
  const snap = JSON.parse(fs.readFileSync(file, 'utf8'));
  const fields = snap.snapshot.meta.node_fields;
  const types = snap.snapshot.meta.node_types[0];
  const n = fields.length;
  const iType = fields.indexOf('type'), iName = fields.indexOf('name'), iSize = fields.indexOf('self_size');
  const strings = snap.strings;
  const out = new Map();
  const nodes = snap.nodes;
  for (let i = 0; i < nodes.length; i += n) {
    const type = types[nodes[i + iType]];
    const name = strings[nodes[i + iName]];
    const key = type + ':' + name.slice(0, 80);
    const cur = out.get(key) || { count: 0, bytes: 0 };
    cur.count += 1; cur.bytes += nodes[i + iSize];
    out.set(key, cur);
  }
  return out;
};
const before = aggregate(a), after = aggregate(b);
const rows = [];
for (const [key, v] of after) {
  const old = before.get(key) || { count: 0, bytes: 0 };
  rows.push({ key, countDelta: v.count - old.count, bytesDelta: v.bytes - old.bytes });
}
rows.sort((x, y) => y.bytesDelta - x.bytesDelta);
console.log('TOP_GROWTH_BY_BYTES');
for (const r of rows.slice(0, 15)) console.log(r.bytesDelta, r.countDelta, r.key);
