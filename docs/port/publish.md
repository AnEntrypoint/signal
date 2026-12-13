# Publish: the port on GitHub Pages

The port is the whole site: https://anentrypoint.github.io/signal/ serves the Pages branch (gh-pages) of AnEntrypoint/signal, and that branch holds `web/` at its root and nothing else. The old Spawn clone build that sat at the root (index.html, `_next`, fonts and the rest) was removed on 2026-12-13; it stays in the branch's history (cbe11d8 and before).

https://anentrypoint.github.io/signal/port/ is kept as a redirect so existing links land on the root: `port/index.html` sends the browser to `../` with the query string and hash kept (a meta refresh covers pages with scripts off). It sits beside the port's own `port/*.js` modules, which the redirect does not touch.

## How it is published

`docs/port/publish-pages.sh` builds the branch's tree from `web/` at origin/main's head with a temporary index (no checkout, no force push), adds `port/index.html` (the redirect) and an empty `.nojekyll`, and commits that tree on top of the previous gh-pages head. It refuses to publish if `web/port/index.html` ever exists, since the redirect would replace it.

## The root publish (2026-12-13)

- gh-pages commit 2f4fe95, on top of cbe11d8 (the previous head), from main at a0a8a78.
- Files: the 84 files of `web/`, plus `port/index.html` and `.nojekyll`.
- Pages build: built for 2f4fe95.

## Live check

Headful Chromium (ANGLE Vulkan, Radeon 680M), a fresh profile for each run:

- https://anentrypoint.github.io/signal/ played from a 366x415 viewport through 367x413, 1x1, 3x7, 801x601, 1280x720, 333x999 and back: the trip drew at every size, `gl.getError()` was 0 at every size, the backing never went below 1x1, and the console had no GL errors (only three.js's KHR_parallel_shader_compile notice and the driver's ReadPixels note from the screenshots).
- https://anentrypoint.github.io/signal/port/?at=40 landed on https://anentrypoint.github.io/signal/?at=40 and drew the bloom section while playing.

## Revert

`docs/port/revert-pages.sh <previous-head>` puts a previous Pages tree back as a new commit on top. For this publish the previous head is cbe11d860dda6470550b7acc491815deb96fb298 (the clone build at the root, the port under `port/`).
