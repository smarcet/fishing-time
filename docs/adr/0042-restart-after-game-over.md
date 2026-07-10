# ADR-0042: Restart After Game Over via In-Place Game.reset()

**Date:** 2026-07-10
**Status:** Accepted

## Context

Once a round ended (`_gameResult` set to `'win'`/`'lose'` in `Game._handleTimeUp`,
`src/Game.js`), the only way to play again was a full page reload. The player needed
a way to start a new round immediately — a visible "Restart" button (for mobile,
which has no keyboard) plus an 'r'/'R' key shortcut (for desktop).

`main.js`'s `window.load` handler constructs `game`, `loop` (`GameLoop`, see
ADR-0041), `mobileSystem`, `e2eHarness`, and `inputSystem` exactly once and wires them
together by reference. Any restart mechanism has to fit inside that existing wiring
without re-running the whole bootstrap sequence.

## Decision

Add `Game.reset()`, which mutates the **existing** `Game` instance in place instead of
constructing a new one:

- Extracted the round-state portion of the constructor into a private
  `_initRoundState()` (fish spawner, player, enemies, bubbles, score system, reel
  power bar, timer system, `_gameResult`, `_resultElapsed`).
- `reset()` destroys the four listener-bound subsystems that register
  `document.addEventListener` in their own constructors (`_scoreSystem`,
  `_timerSystem`, `_reelPowerBar`, `_player.getHook()`) via a shared
  `_destroyRoundSubsystems()` helper (also used by `destroy()`), then re-runs
  `_initRoundState()` and `_applyProfileScales()`.
- `_layers`, `_enemyFactory`, `_inputHandler`/`_inputSystem`, `_audioSystem`, and the
  long-lived `EVENT_TIMER_TIMEUP` listener are untouched — they are environment/session
  state, not round state.

`main.js` adds a hidden `<button id="restart-button">` and a `window` `keydown`
listener for 'r'/'R', both gated through one `handleRestart()` that checks
`!restartButton.hidden && !game.isPaused()`. Both triggers listen for the *existing*
`EVENT_TIMER_TIMEUP` event (already dispatched by `Game._handleTimeUp` on both win and
lose) instead of a new event constant.

For E2E determinism, `Game.forceGameOverForE2E(result)` bypasses the real 120s timer:
it sets `_gameResult`, calls the new `TimerSystem.forceExpire()` (freezes the on-screen
clock at 0 instead of leaving it desynced from the "GAME OVER" overlay), and dispatches
`EVENT_TIMER_TIMEUP` so the restart button reacts exactly like the natural path. It
no-ops while `_paused` or a result is already decided, mirroring the natural path's own
invariants. Exposed via `E2ETestHarness` as `window.__fishingTimeE2E.forceGameOver`
under the existing `?e2e=1` gate.

## Alternatives Considered

**Destroy and reconstruct `Game` + `GameLoop`.** Simpler in isolation (no
`reset()`/`_initRoundState()` split needed), but `main.js` holds `mobileSystem`,
`e2eHarness`, and `inputSystem` references bound to the *current* `game` object —
replacing `game` would require re-wiring `mobileSystem.attach(game, inputSystem)` and
`new E2ETestHarness(game, ...)` on every restart, none of which actually needs to
change. Rejected: `GameLoop.start()`/`stop()` being safe to re-invoke (ADR-0041) made
this tempting, but it isn't needed here — mutating `Game` in place means `loop` never
stops ticking, and gameplay simply resumes the instant `_gameResult` goes back to
`null`.

**Route the 'r' key through `KeyboardInputSystem`/`InputHandler`/`AllowedKeys`.** That
whitelist and the `addKey`/`removeKey` plumbing exist for continuously-held movement
keys, not one-shot UI actions, and `TouchInputSystem` (mobile) has no keyboard
equivalent. Rejected in favor of a dedicated `window.addEventListener('keydown', ...)`
in `main.js`, isolated to this one feature.

## Consequences

- Restarting is a single in-place state reset — no new `Game`/`GameLoop`/`MobileSystem`
  wiring, no page reload.
- Two code-review passes (during implementation) surfaced and fixed real defects in the
  first cut: `reset()` not clearing `_paused` (a round restarted while mobile-blocked
  stayed inert), `forceGameOverForE2E()` missing a re-entrancy guard and not freezing
  the timer, the restart controls not respecting `MobileSystem`'s blocked state, and the
  'r' shortcut colliding with the browser's Ctrl+R/Cmd+R reload — see
  `docs/plans/2026-07-10-restart-after-game-over.md` for the full list.
- `TimerSystem` gained one new public method (`forceExpire()`), used only by the E2E
  forcing path.
