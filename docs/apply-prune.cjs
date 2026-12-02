const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, 'signal');
const plan = JSON.parse(fs.readFileSync('/workspace/tmp/signal/prune/prune-plan.json', 'utf8'));
const LOOP = 'push(i){for(let r=0;r<i.length;r+=1){let n=i[r];e=Math.imul(e^n,16777619),t=Math.imul(t+n,1540483477),t^=t>>>15}r+=i.length}';
const LENGTH_ONLY = 'push(i){r+=i.length}';
const MANIFEST_FROM = '"ui frame":["01daf0ef-23ae0b033a02ce6d.mjs",';
const MANIFEST_TO = '"ui frame":[';
const MAP_FROM = '"engine-authored-realm.mjs":"01daf0ef-23ae0b033a02ce6d.mjs",';
const MAP_TO = '';
const mode = process.argv[2];
if (mode !== 'apply' && mode !== 'revert') throw new Error('usage: apply-prune.cjs apply|revert');
const forward = mode === 'apply';
const walk = (dir, out = []) => { for (const n of fs.readdirSync(dir)) { const p = path.join(dir, n); if (fs.statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; };
const swap = (p, from, to) => {
  const text = fs.readFileSync(p, 'utf8');
  const count = text.split(from).length - 1;
  if (count === 0) return false;
  if (count !== 1) throw new Error('anchor count ' + count + ' in ' + p);
  fs.writeFileSync(p, text.replace(from, () => to));
  return true;
};
let digest = 0, manifest = 0;
for (const p of walk(root).filter((f) => f.endsWith('.mjs'))) {
  if (swap(p, forward ? LOOP : LENGTH_ONLY, forward ? LENGTH_ONLY : LOOP)) digest += 1;
}
for (const p of walk(root).filter((f) => f.endsWith('index.html') && f.includes('session/'))) {
}
const keep = new Set(['index.html', 'apple-icon.png', 'icon.png', 'favicon.ico', '.nojekyll', 'spawn-in-notes.3653d893.mp3']);
let deleted = 0, deletedBytes = 0;
if (forward) {
  for (const cat of ['witness-and-ready-pages', 'unrequested-next-chunks', 'unrequested-art-ground', 'unrequested-art-mark', 'unrequested-art-fonts', 'other-unrequested']) {
    for (const rel of plan[cat] || []) {
      if (keep.has(path.basename(rel))) continue;
      const p = path.join(root, rel);
      if (!fs.existsSync(p)) continue;
      deletedBytes += fs.statSync(p).size;
      fs.rmSync(p);
      deleted += 1;
    }
  }
}
console.log(JSON.stringify({ mode, digestSwapped: digest, manifestSwapped: manifest, deleted, deletedBytes }));
