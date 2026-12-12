const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname);
const files = [];
(function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) { if (n !== 'vendor') walk(p); } else if (n.endsWith('.js') || n.endsWith('.mjs')) files.push(p); } })(root);
let bad = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const re = /(?:import\s[^'"]*from\s*|import\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) {
    const target = path.resolve(path.dirname(f), m[1]);
    if (!fs.existsSync(target)) bad.push(path.relative(root, f) + ' -> ' + m[1]);
  }
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const m of html.matchAll(/src="\.\/([^"]+)"/g)) if (!fs.existsSync(path.join(root, m[1]))) bad.push('index.html -> ' + m[1]);
const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
for (const v of Object.values(map.imports)) if (!fs.existsSync(path.join(root, v))) bad.push('importmap -> ' + v);
console.log(JSON.stringify({ files: files.length, unresolved: bad.length, bad: bad.slice(0, 10) }));
process.exit(bad.length ? 1 : 0);
