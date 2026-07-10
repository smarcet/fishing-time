# ADR-0041: GameLoop Class Extraction

**Date:** 2026-07-10
**Status:** Accepted

## Context

The requestAnimationFrame driving loop — deltaTime computation plus the per-frame
`game.update`/`game.draw` calls — lived inline inside `src/main.js`'s `window.load`
handler as a closure-scoped `animationLoop` function. `Game` itself (`src/Game.js`)
already acted as the subsystem orchestrator (layers, spawner, player, score, timer,
reel power bar), but the frame-driving responsibility was split across `main.js`
instead. The inline loop also had no `stop()`: `requestAnimationFrame` re-armed
unconditionally and was never cancelled, and a dead `window.requestAnimFrame` polyfill
(assigned twice, read nowhere) sat inside the same block.

## Decision

Extract the driving loop into a dedicated `GameLoop` class (`src/GameLoop.js`) that
takes the `game` object and an injectable `window` (mirroring the constructor
dependency-injection pattern already used by `E2ETestHarness`). It exposes:

- `start()` — resets the internal clock and drives the first tick synchronously with
  timestamp `0` (preserving the original `animationLoop(0)` behavior: frame-1
  `deltaTime === 0`), then re-arms every subsequent frame through the injected
  window's `requestAnimationFrame`.
- `stop()` — cancels the pending frame via the injected window's
  `cancelAnimationFrame`, halting the loop.

`main.js` now only constructs the loop and calls `start()`/`stop()`; `Game` was not
modified — it already exposed `update(dt)`, `draw()`, and `destroy()`. The dead
`window.requestAnimFrame` polyfill (and its commented-out duplicate) was removed as
part of this change; it was never referenced anywhere in `src/` or `index.html`.

## Alternatives Considered

**Start-only extraction (no `stop()`).** Would have matched the original
fire-and-forget behavior with less code, but leaves the loop with no way to halt —
the same gap the original code had. Rejected in favor of a real lifecycle, since
`beforeunload` already tears down every other subsystem (`e2eHarness.destroy()`,
`mobileSystem.destroy()`, `game.destroy()`) and letting the frame loop keep re-arming
past that point is inconsistent.

**Generic `{ update, draw }` callback interface instead of a `game` object.** More
decoupled and reusable in the abstract, but nothing in this codebase needs a second
driving loop, and it would add ceremony in `main.js` with no current caller. Rejected
per YAGNI — `GameLoop` takes `game` directly, consistent with how `E2ETestHarness`
also takes `game`.

## Consequences

- `Game` is now a pure subsystem orchestrator with no involvement in frame scheduling.
- The loop is independently unit-testable (`__tests__/game-loop.test.js`) by injecting
  a fake `window` with a manually-driven `requestAnimationFrame` queue — no browser
  required.
- `beforeunload` now calls `loop.stop()`, so the animation loop is properly cancelled
  alongside the other subsystems instead of continuing to re-arm indefinitely.
- One new file (`src/GameLoop.js`) plus the standard registration boilerplate in
  `index.js` and a new `<script>` tag in `index.html`.
