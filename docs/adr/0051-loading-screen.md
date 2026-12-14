# ADR-0051: Loading Screen, Generic Sprite Hiding and First-Frame Timing

**Date:** 2026-12-14
**Status:** Accepted

## Context

Opening the game on a slow connection showed a blue 300×150 rectangle and a row
of loose sprites until every image had loaded. Three causes:

1. `#canvas1` had `background: blue`. Before `window.load`, `main.js` hasn't sized
   it yet, so the browser draws the default 300×150 canvas in blue.
2. Sprite `<img>` tags were hidden by a hand-maintained list of IDs in
   `main.css`. The helm, coin, message bottle and telescope sprites (ADR-0047
   to ADR-0050) were never added to it, so they showed on the page.
3. Reproducing it exposed a timing bug: `GameLoop.start()` anchored the first frame
   at 0, but `requestAnimationFrame` timestamps count from page navigation. A 12 s
   load was billed to the round timer as one giant first `deltaTime`, so players
   started at 107 s instead of 120 s.

## Decision

- **Loading screen in the markup:** `#loading-screen` lives in `index.html`, so it
  shows from the very first paint, before any script runs. It has a sea gradient,
  a gold "Fishing Time!" title, a progress bar and "Loading... N%".
- **`LoadingScreen`** starts on `DOMContentLoaded` and counts `document.images`,
  already complete or arriving via `load`/`error`. Errors count too, so a missing
  asset can't freeze the bar. `main.js` calls `finish(canvas)` once the loop is
  running: the canvas gets `.is-ready`, and the screen fades out and is then hidden,
  with a timer fallback for when no `transitionend` fires.
- **Generic sprite hiding:** the ID list is replaced by `body > img { display: none }`.
  Images with `display: none` still load and still draw into the canvas. A test
  checks that every `<img>` is a direct child of `<body>`, so the rule covers it.
- **Canvas:** the background is now the theme navy (`#003d7a`) instead of blue, and
  the canvas stays `visibility: hidden` until `.is-ready`.
- **First frame:** `GameLoop.start()` anchors `_lastTime` at `performance.now()`
  (or 0 when unavailable, as in tests), so the first real frame gets a normal ~16 ms
  `deltaTime`.

## Verification

In Chromium, with every background image delayed by 1.5 s, on desktop and on mobile
(touch emulated): the loading screen showed the title and a live percentage with no
loose sprites or blue box, and the round started at 119 s instead of 107 s.

## Consequences

- New sprites need no CSS change.
- Long pauses after start (a hidden tab) still produce a large `deltaTime`. That is
  unchanged by this ADR and could be clamped separately if wanted.
