#!/bin/bash
set -u
if [ -n "${PROBE_PROFILE:-}" ]; then . "$PROBE_PROFILE"; fi
WORLD=/workspace/signal/world/signal-stage
TARGET="$1"
MODE="${2:-live}"
OUT=/workspace/tmp/signal/verify/probe-$(date +%s)
STAGE=$WORLD/.spawn/local/.probe-stage-$(basename "$OUT")
mkdir -p "$OUT" "$STAGE"
cd "$WORLD"
if [ "$MODE" = serve ]; then
  if curl -sf http://127.0.0.1:4173/__health > /dev/null 2>&1; then echo "probe rc=1 session=0 out=$OUT port_busy_4173"; exit 1; fi
  SNAPSHOT_ROOT=/workspace/signal PORT=4173 HOST=127.0.0.1 setsid nohup node .spawn/local/serve-local.mjs > "$OUT/server.out" 2>&1 < /dev/null &
  echo $! > "$OUT/server.pid"
  for i in $(seq 1 60); do curl -sf http://127.0.0.1:4173/__health > /dev/null && break; sleep 0.5; done
fi
if curl -sf http://127.0.0.1:9333/json/version > /dev/null 2>&1; then echo "probe rc=1 session=0 out=$OUT port_busy_9333"; exit 1; fi
setsid env DISPLAY=:1 ${PROBE_BROWSER:-/usr/lib/chromium/chromium.real} --no-sandbox --user-data-dir="$OUT/profile" --remote-debugging-port=9333 --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1" --no-first-run --no-default-browser-check --enable-logging=stderr --vmodule=oom_priority_manager=2,memory_pressure_monitor_linux=2,sad_tab=2 --enable-unsafe-webgpu --enable-features=Vulkan,WebGPU --use-angle=vulkan --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader --enable-unsafe-swiftshader --enable-logging=stderr --vmodule=render_process_host*=2,child_process*=2,zygote*=2,tab_manager*=2,memory_pressure*=2,bad_message*=2,process_metrics*=1 ${CHROME_EXTRA:-} about:blank > "$OUT/browser.out" 2>&1 &
echo $! > "$OUT/browser.pid"
for i in $(seq 1 60); do curl -sf http://127.0.0.1:9333/json/version > "$OUT/version.json" && break; sleep 0.5; done
WS=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$OUT/version.json','utf8')).webSocketDebuggerUrl)")
PWS=$(pgrep -f playwriter-ws-server | tr "\n" " ")
ID=$(playwriter session new --direct "$WS" 2>&1 | grep -o 'Session [0-9]*' | awk '{print $2}')
echo "$ID" > "$OUT/session.id"
for p in $(pgrep -f playwriter-ws-server); do case " $PWS " in *" $p "*) ;; *) echo "$p" > "$OUT/ws.pid";; esac; done
setsid bash .spawn/local/bound-watch.sh "$OUT" > /dev/null 2>&1 & echo $! > "$OUT/watch.pid"
setsid bash .spawn/local/tree-sample.sh "$OUT" > /dev/null 2>&1 & echo $! > "$OUT/sample.pid"
setsid bash .spawn/local/memavail-sample.sh "$OUT" > /dev/null 2>&1 & echo $! > "$OUT/memavail.pid"
PROBE="${PROBE:-.spawn/local/probe-scene.js}"
export SAMPLE="${SAMPLE:-1}" READ="${READ:-1}"
bash .spawn/local/render-probe.sh "$PROBE" "$STAGE" "$TARGET" > "$OUT/probe.js"
PLAYWRITER_EXEC_TIMEOUT=600000 timeout 600 playwriter -s "$ID" -e "$(cat "$OUT/probe.js")" > "$OUT/probe.out" 2>&1
PRC=$?
cp -r "$STAGE"/. "$OUT"/
rm -rf "$STAGE"
echo "probe rc=$PRC session=$ID out=$OUT"
cut -c1-4000 "$OUT/probe.out"
kill -- -"$(cat $OUT/browser.pid)" 2>/dev/null
kill "$(cat $OUT/watch.pid)" 2>/dev/null
kill "$(cat $OUT/sample.pid)" 2>/dev/null
kill "$(cat $OUT/memavail.pid)" 2>/dev/null
if [ -n "$ID" ]; then playwriter session delete "$ID" > /dev/null 2>&1; fi
if [ -f "$OUT/ws.pid" ]; then kill "$(cat $OUT/ws.pid)" 2>/dev/null; fi
if [ "$MODE" = serve ]; then kill -- -"$(cat $OUT/server.pid)" 2>/dev/null; fi
sleep 2
echo "after: browser alive=$(kill -0 $(cat $OUT/browser.pid) 2>/dev/null && echo yes || echo no)"
