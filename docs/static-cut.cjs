const fs = require('fs');
const path = require('path');
const [source, targetSignal, mode] = process.argv.slice(2);
const patched = mode !== 'control';
const here = path.dirname(process.argv[1]);
const tag = '<script src="/signal/ws-stub.js"></script>';
const grantAnchor = 'if(api.test(u))return Promise.reject(new TypeError("static build"));';
const claimScript = '<script>(function(){var t=setInterval(function(){var s=window.__spawnKernelLoadingStateSaid;if(window.__spawnEarlyErrors&&s&&s.phase&&s.phase!=="error"){clearInterval(t);window.__spawnEarlyErrors.claim();}},500);})();</script>';
const watchdogScript = require('fs').readFileSync(path.join(here, 'start-watchdog.txt'), 'utf8').trim();
const grantAnswer = String.raw`if(/\/api\/session\/grant(\?|$)/.test(u)){var wid=(decodeURIComponent(location.pathname).match(/world:([0-9a-f]{32})/)||[])[1]||"";var b64=function(s){return btoa(unescape(encodeURIComponent(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");};var claims=b64(JSON.stringify({sub:"static-local-visitor",cls:{class:"visitor"},scope:{kind:"session",world:wid},limits:{faculties:[]}}));return Promise.resolve(new Response(JSON.stringify({grantWire:"eyJhbGciOiJub25lIn0."+claims+".static",presentationWire:"",roomTokens:null}),{status:200,headers:{"content-type":"application/json"}}));}`;
const watchdog = [
  { name: /^2e743592-.*\.mjs$/, edits: [
    ['restandCacheBusted($){', 'restandCacheBusted($){return!1;'],
    ['escalateOrExhaust($,X,Y,z){', 'escalateOrExhaust($,X,Y,z){return;'],
  ] },
  { name: /^e89687aa-.*\.mjs$/, edits: [
    ["dve(()=>$Lo(\"./\"+globalThis.__spawnBuilt.doors[\"eac0cd3f\"]).then(()=>import(\"./\"+globalThis.__spawnBuilt.doors[\"eac0cd3f\"])))", "dve(()=>Promise.resolve())"],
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
fs.rmSync(targetSignal, { recursive: true, force: true });
fs.mkdirSync(targetSignal, { recursive: true });
fs.copyFileSync(path.join(here, 'ws-stub.js'), path.join(targetSignal, 'ws-stub.js'));
fs.copyFileSync(path.join(here, 'worker-stub.js'), path.join(targetSignal, 'worker-stub.js'));
let copied = 0, patchedFiles = 0, htmlFiles = 0;
const walk = (dir, rel) => {
  for (const name of fs.readdirSync(dir)) {
    const from = path.join(dir, name);
    const to = path.join(targetSignal, rel, name);
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      walk(from, path.join(rel, name));
    } else if (name.endsWith('.html')) {
      let html = fs.readFileSync(from, 'utf8');
      if (patched && html.includes(grantAnchor)) {
        const grantCount = html.split(grantAnchor).length - 1;
        if (grantCount !== 1) throw new Error('static cut grant anchor count ' + grantCount + ' in ' + name);
        html = html.replace(grantAnchor, () => grantAnswer + grantAnchor);
      }
      if (patched) {
        const headCount = html.split('</head>').length - 1;
        if (headCount === 1) html = html.replace('</head>', () => claimScript + watchdogScript + '</head>');
        else if (headCount !== 0) throw new Error('static cut head anchor count ' + headCount + ' in ' + name);
      }
      fs.writeFileSync(to, /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html);
      htmlFiles += 1;
    } else if (patched && name.endsWith('.mjs') && watchdog.some((rule) => rule.name.test(name))) {
      fs.writeFileSync(to, applyEdits(name, fs.readFileSync(from, 'utf8')));
      patchedFiles += 1;
    } else {
      fs.copyFileSync(from, to);
      copied += 1;
    }
  }
};
walk(source, '');
console.log('STATIC_CUT ' + targetSignal + ' mode=' + (patched ? 'patched' : 'control') + ' copied=' + copied + ' html=' + htmlFiles + ' watchdog_patched=' + patchedFiles);
