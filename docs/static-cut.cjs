const fs = require('fs');
const path = require('path');
const [source, overlayRoot] = process.argv.slice(2);
const target = path.join(overlayRoot, 'signal');
fs.rmSync(overlayRoot, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
const stubPath = path.join(path.dirname(process.argv[1]), 'ws-stub.js');
fs.copyFileSync(stubPath, path.join(target, 'ws-stub.js'));
const tag = '<script src="/signal/ws-stub.js"></script>';
const walk = (dir, rel) => {
  for (const name of fs.readdirSync(dir)) {
    const from = path.join(dir, name);
    const to = path.join(target, rel, name);
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      walk(from, path.join(rel, name));
    } else if (name.endsWith('.html')) {
      const html = fs.readFileSync(from, 'utf8');
      const patched = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html;
      fs.writeFileSync(to, patched);
    } else {
      fs.symlinkSync(from, to);
    }
  }
};
walk(source, '');
const count = (dir) => fs.readdirSync(dir).length;
console.log('OVERLAY ' + target + ' entries=' + count(target));
