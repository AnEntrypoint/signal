# Stage 1 CPU baseline: the live page (2026-12-11)

Page: https://anentrypoint.github.io/signal/ (gh-pages 5766612), fresh profile, headed through the playwriter launcher on :1, one run.
Window: load until the world shows (68 s to shown), then 60 s idle, then 60 s in use (keys, clicks, wheel). Profiles are the CDP sampling profiler (1 ms) on the page target.

Main-thread CPU, from the profile (busy time = total minus the (idle) node, per 10 s):

| window | 0-10 s | 10-20 s | 20-30 s | 30-40 s | 40-50 s | 50-60 s |
|---|---|---|---|---|---|---|
| idle (cores) | 0.71 | 0.76 | 0.28 | 0.20 | 0.17 | 0.22 |
| in use (cores) | 0.26 | 0.16 | 0.16 | 0.13 | 0.15 | 0.14 |

Idle is 0.2 cores after the first 20 s, and about 0.7 cores in the first 20 s, when the kernel is still settling after shown. The largest self-time entries in idle: (program) 11%, the kernel's accessor get at aabb4631.mjs:113, requestAnimationFrame, postMessage and setTimeout, each under 1.2%. So the idle cost is spread over native work, not one loop.

Not measured here: whole-process CPU (the GPU and renderer processes). The first sampler matched no process, so its per-second process numbers are zero and not used. A rerun (signal-cpu-baseline-procs) is queued.

Target for the port (signal-port.md): idle near zero, in use well under one core.
