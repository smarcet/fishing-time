# ADR-0052: Title Screen ("Tap to Play") and Pause on Hidden Tab

**Date:** 2026-12-14
**Status:** Accepted

## Context

After ADR-0051 the round started the moment loading finished. The timer ran
before the player was ready, and on phones the first sounds were likely
blocked, because browsers only allow audio after a user gesture. Separately,
leaving the tab and coming back billed the whole absence to the timer:
`requestAnimationFrame` stops in hidden tabs, so the first frame back carried
the full gap as its `deltaTime`.

## Decision

- **Title screen:** the loading screen (ADR-0051) no longer fades on its own. When
  loading is done, `LoadingScreen.ready(canvas, onStart)` swaps the progress bar for
  a pulsing **"Tap to play"** button, with an "or press Space" hint that is hidden
  on touch devices. A click or tap anywhere on the screen, or Space/Enter, starts
  the round, and that gesture also unlocks audio.
- **Separate gates in `Game`:** `waitForStart` (`isWaitingToStart()`, `start()`) and
  `setSuspended()` are independent of `setPaused()`, which `MobileSystem` drives for
  the portrait block. If they shared one flag, rotating the phone would start or
  resume the round behind the screen. A test covers this.
- **The Space that starts the game must not also cast.** The start handler listens
  on `window` in the **capture** phase and stops propagation, so
  `KeyboardInputSystem` never sees that key. `Game.start()` and resuming also drop
  any pending cast or reel input, once immediately and once more on the first live
  frame. Verified in Chromium: 0 casts after starting with Space.
- **Pause on hidden tab:** on `visibilitychange` to hidden, if a round is in
  progress, `main.js` suspends it and shows the same screen as **"Paused / Tap to
  continue"**.
- **Delta clamp:** `GameLoop` caps a frame's `deltaTime` at 100 ms
  (`GAME_LOOP_MAX_DELTA_MS`) and never lets it go negative. That protects the timer
  even when no visibility event fires.
- `?e2e=1` skips the title screen so automated runs start immediately.
  `E2ETestHarness` gains `isEnabled()`.

## Verification

In Chromium, on desktop (Space) and on mobile with touch emulated (tap): the timer
stayed at 120 for 3 s on the title screen. Starting gave 0 casts. A simulated hidden
tab showed "Paused" for 2.5 s, and after continuing the timer had lost no time.

## Consequences

- Below 10 fps the clamp makes the game run slightly slow instead of skipping
  ahead. That is acceptable for an arcade game.
