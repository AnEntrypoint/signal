const fs = require('fs');
const path = require('path');
const [source, overlayRoot, mode] = process.argv.slice(2);
const target = path.join(overlayRoot, 'signal');
const patched = mode !== 'control';
fs.rmSync(overlayRoot, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
fs.copyFileSync(path.join(path.dirname(process.argv[1]), 'ws-stub.js'), path.join(target, 'ws-stub.js'));
fs.writeFileSync(path.join(target, 'worker-probe.js'), fs.readFileSync(path.join(path.dirname(process.argv[1]), 'worker-probe.js'), 'utf8').split('__' + 'OFF__').join('none'));
const tag = '<script src="/signal/ws-stub.js"></script>';
const watchdog = [
  { name: /^2e743592-.*\.mjs$/, edits: [
    ['restandCacheBusted($){', 'restandCacheBusted($){return!1;'],
    ['escalateOrExhaust($,X,Y,z){', 'escalateOrExhaust($,X,Y,z){return;'],
  ] },
];
const applyEdits = (name, text) => {
  let out = text;
  for (const rule of watchdog) {
    if (!rule.name.test(name)) continue;
    for (const [from, to] of rule.edits) {
      const count = out.split(from).length - 1;
      if (count !== 1) throw new Error('static cut anchor count ' + count + ' in ' + name + ': ' + from);
      out = out.replace(from, () => to);
    }
  }
  return out;
};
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
      fs.writeFileSync(to, /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html);
    } else if (patched && name.endsWith('.mjs') && watchdog.some((rule) => rule.name.test(name))) {
      fs.writeFileSync(to, applyEdits(name, fs.readFileSync(from, 'utf8')));
    } else {
      fs.symlinkSync(from, to);
    }
  }
};
walk(source, '');
console.log('OVERLAY ' + target + ' mode=' + (patched ? 'patched' : 'control') + ' entries=' + fs.readdirSync(target).length);
