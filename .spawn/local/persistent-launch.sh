#!/usr/bin/env bash
set -euo pipefail
ROOT=/workspace/signal/world/signal-stage
FLAGS='["--enable-unsafe-webgpu","--use-vulkan","--use-angle=vulkan","--use-vulkan=swiftshader","--use-webgpu-adapter=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--enable-features=Vulkan,WebGPU"]'
cd "$ROOT"
DISPLAY="${DISPLAY:-:1}" PLAYWRITER_IDLE_MS="${PLAYWRITER_IDLE_MS:-900000}" PLAYWRITER_PAGE_IDLE_MS="${PLAYWRITER_PAGE_IDLE_MS:-900000}" PLAYWRITER_WEBGPU=1 PLAYWRITER_CHROMIUM_ARGS="$FLAGS" timeout 120 node /config/.gmnew/pw/bin/playwriter-project start
ps -eo pid,args | grep -F "user-data-dir=$ROOT/.playwriter/browser-profile" | grep -F 'remote-debugging-port' | grep -v -- '--type=' | grep -v grep | head -1
