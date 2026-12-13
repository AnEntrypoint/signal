# Budget: the port's CPU and frame time

The spec's budget: CPU per second near zero when idle, well under one core while playing, frame time within budget, and a hidden tab costs nothing. These are the measurements, and the honest status against each.

## What was measured

Host: RTX 3060 Laptop GPU, ANGLE on Vulkan (renderer string `ANGLE (NVIDIA, Vulkan 1.4.312, NVIDIA GeForce RTX 3060 Laptop GPU)`). Chromium, headed on a 1040x599 viewport at device pixel ratio 1. Each figure is mean cores (all of the browser's processes) over 8 seconds of per-thread sampling (`cpu-threads-src/threads.sh`). Each playing run used a fresh browser profile with the NVIDIA shader disk cache off.

| State | Cores (mean) | Frames per second | Notes |
|---|---|---|---|
| Idle, loaded, not playing | 0.02 | 0 | one sample |
| Playing, bloom section (30 s) | 15 to 17 | 22 | the default; 3 clean runs |
| Playing, antialiasing off | 15.1 | 22.6 | one run |
| Playing, resolution cap 0.75 | 15.1 | 22.2 | one run |
| Playing, iris as a flat colour, transparent | 7.7 | 22 | attribution run |
| Playing, iris as a flat colour, opaque | 6.2 | 22 | attribution run |
| Playing, iris hidden | 4.9 | 22 | attribution run, but the restored reading after it was also 4.8, so this drop is run drift |
| Hidden tab (blank tab in front) | about 10 | 0 | the frame loop returns when the tab is hidden; the cores read here are from the host's swap pressure, not the page |

Where the playing CPU is spent (bloom, clean run): the GPU process about 9 cores across twelve driver worker threads, the renderer's main thread about 3 cores (per-frame GL command encoding), the compositor about 0.2. The page's JavaScript is idle 94% of the time in the profile.

## Trace and halo measurements (exclusive windows)

Chrome traces beside process CPU (`cpu-trace-src/trace.mjs`), with the swap rate from `vmstat` recorded for each case so host load can be told apart. Renderer string: `ANGLE (NVIDIA, Vulkan 1.4.312, NVIDIA GeForce RTX 3060 Laptop GPU)`.

- The GPU process's main thread is busy about 18 to 21 ms a frame (26 fps), and the renderer's main thread about 2.5 ms a frame. Those per-frame figures stayed the same whichever single scene was switched off.
- Process CPU moved from run to run (the baseline read 5.4 cores in one run and 8.6 in another, on the same build), so one switch-off reading is not a measurement. The halo's apparent drop from 5.4 to 2.8 cores did not repeat: in the same window, the plane was 8.6 cores on and 9.9 off, and the annulus ring was 8.4 on and 5.3 off, with no consistent change in GPU time.
- The halo is kept as drawn (the full plane); the annulus is available as `?halo=ring`.
- The freeze that reads zero frames when a scene is switched off has no exception in the console (the frame guard logs one). The browser window was headful on a shared display, and Chrome pauses requestAnimationFrame for an occluded window, so the loop idles. The frame counter moved again later, which fits an occlusion pause.

## Frame-rate measurement (exclusive window)

The per-frame overhead found in the item 0 window (about 19 ms of GPU main-thread time a frame, whatever is drawn) suggested that capping the frame rate would lower the playing CPU. The same build, one browser, measured at each cap:

| Cap | Frames a second | Process cores | GPU main ms a frame |
|---|---|---|---|
| 30 (before) | 25.2 | 8.6 | 18.8 |
| 24 (candidate default) | 23.0 | 8.1 | 19.0 |
| 15 (probe) | 14.8 | 8.8 | 19.9 |
| 30 (again) | 25.2 | 10.5 | 19.8 |

The process CPU did not follow the frame rate: at 15 frames a second it was no lower than at 30. The GPU main-thread time per second fell with the frame rate, but the process CPU did not, so the spend is not per frame. The host was swapping hard during this run (about 14.8 GB of 20 GB swap in use, under 300 MB of RAM free), which moves process CPU. The 24 fps default was not committed; the cap stays at 30.

## Status against the budget

- **Idle near zero: met** (0.02 cores, one sample).
- **Playing well under one core: not met.** About 15 cores at 22 fps on this host.
- **Frame time within budget: not met.** About 45 ms a frame at 22 fps, against a 30 fps cap (33 ms).
- **Hidden tab costs nothing: not verified.** The frame loop returns when the document is hidden, by code, but the measurement that should show it is confounded by host load.

## What was ruled out

- **Antialiasing** (multisampling): 17.3 cores on, 15.1 off. Small.
- **Fill rate** (resolution): 17.3 cores at full, 15.1 at 0.75. Small.
- **JavaScript per frame:** the playing page's main thread is idle 94%.
- **Shader compile on first draw:** with the disk cache off, every run's first frame came within 0.3 s, with or without the precompile fix (`?pre=0`).
- **The iris's shader:** a flat-colour iris costs the same as the full one (7.7 vs 7.7 cores).

## Confounds

The host was swapping during these measurements: about 12.7 GB of 15 GB RAM in use, about 10.9 GB of 20 GB swap in use, around 100 MB a second moving in and out, and about half of the CPU in system and wait time. Other agents' processes were using CPU on the same host. A GPU process that faults on swapped memory reads as CPU load, so these figures overstate what the page itself costs on an idle machine with memory to spare. A clean budget number needs a host with free memory, measured again with this file's method.

## Next

1. Re-measure on a host with free memory (no swap traffic), the three states above, and the hidden tab.
2. If the playing cost holds on a quiet host, the candidates are the GPU-side work per frame: draw calls (23 per frame), triangles (about 76k per frame; the stalks are the largest instanced draw), and the transparent passes. Each scene's share is in `window.__scenes` (toggle a scene off by its layer mask and read the cores).
