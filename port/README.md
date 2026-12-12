# Signal, the port

A buildless three.js rebuild of the signal trip: one track, one clock, the eye and its fields drawn by shaders. It needs no server side and loads nothing outside this folder, except the room's relays when you join a room.

## Run it

Serve this folder with any static server, then open it:

    python3 -m http.server 8000
    # open http://localhost:8000/

Open with a track (the track's URL) to play the sound with the picture:

    ?track=https://example.com/your-track.mp3

## Parameters

- `?track=`: the audio the trip is cut to (its clock is the audio's time when present, else the wall clock)
- `?seed=`: the seed; the same seed deals the same tropes, bodies, skins and cut-outs every time
- `?at=`: start paused at this second of the trip
- `?room=` and `?relay=`: join a room. Pages in one room share the seed and the moment: the room's state is one message, sent to every page that joins. `?relay=` takes comma-separated relay URLs (for example `ws://127.0.0.1:4370`); without it the wireweave default relays are used.

## Controls

- `p`: play or pause (shared with the room)
- `r`: back to the start
- `w a s d`: move the free camera while paused
- drag: look
- wheel: zoom

## What is in it

Every section of the trip has its core pieces: the seed's lids, rays, iris, pupil, beads and knot; the mandala field with its bloom and reset; the stalks, orbs and serpents; the tunnel with its deal, dust, ribs, knot and sight-line; the idol, the hands and the circuit; and the sun with its halo, drips and sigil.

What is still a simplification is recorded in `docs/port/` in the repository that builds this folder, and in the comments-free code's commit messages.

## Layout

- `index.html`: the page and its import map (three.js, wireweave, nostr-tools and xstate are vendored under `vendor/`)
- `main.js`: the renderer, the camera, the clock, the controls and the room
- `scenes/`: one module per piece, each returning a mesh and an `update(sec)`
- `port/`: the shared maths: the clock, the score's layer table, the seed, the sight-line, the room
- `data/`: the camera shots and the score, generated from the source trip
- `check.cjs`, `check-seed.mjs`: the build check (every import resolves) and the seed check (one seed repeats, two differ)
