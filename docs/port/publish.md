# Publish: the port on GitHub Pages

The port is served at https://anentrypoint.github.io/signal/port/ from the Pages branch of AnEntrypoint/signal. It sits in a new folder `port/` on that branch, beside the live Spawn build at the root, which is unchanged.

## What was published

- Publish commit on gh-pages: 61b4ca9, on top of 5766612 (the previous head). Built by `docs/port/publish-pages.sh` from the `web/` folder at main's head, with a temporary index: no checkout, no force push.
- Files: everything under `web/` (the shell, the scenes, `port/`, `data/`, the vendored three.js, wireweave, nostr-tools and xstate, and `README.md`).

## Live check (stage 6 witness)

Witness: `/workspace/tmp/signal/live-check/shots/report.json`, run as gate ticket signal-live-check.

- Page: https://anentrypoint.github.io/signal/port/ (no query: wall-clock time, no track, no room)
- Shown: true (the first frame drew)
- Frames while playing for 5 s: 107
- Requests: 31, all to anentrypoint.github.io
- Requests to any Spawn host: 0
- Verdict: PASS

## Revert

If a later publish breaks the live check, `docs/port/revert-pages.sh <previous-head>` puts the previous Pages tree back as a new commit on top (the previous head for this publish is 5766612e926e40a74fa3a1c28f10f9b22e9a30de). The live check runs the revert itself when it fails.
