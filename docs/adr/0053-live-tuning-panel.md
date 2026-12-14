# ADR-0053: Live Tuning Panel (`?tune=1`)

**Date:** 2026-12-14
**Status:** Accepted

## Context

ADR-0043 to ADR-0050 introduced many balance values marked TUNE that were never
playtested: the goal score, combo levels, helm slots and bonus, the telescope
duration. They are `const` globals, so trying a new value meant editing code,
opening a PR and waiting for a preview. That loop is too slow for balancing by feel.

## Decision

- **`TUNING`** (in `constants.js`) is a plain mutable object initialised from a frozen
  `TUNING_DEFAULTS`, and its defaults mirror the existing constants, so nothing
  changes for players. The gameplay code that owns each value reads it **at use
  time**: `Game` (goal), `TimerSystem` construction (round length), `ScoreSystem`
  (combo), `HelmMeter` construction (slots, threshold, bonus), `Hook` (reel power
  per tap) and `TelescopePowerUp.activate()` (duration).
  - **Live:** goal, combo, reel power, telescope.
  - **Next round** (marked `*` in the panel): round length and helm, because those
    objects are built per round.
- **`TuningPanel`**, only built with `?tune=1`, is a collapsible "Tune" panel with one
  number field per value, each clamped to a range and a step. It has three buttons:
  - **Restart round** calls `game.reset()` and hides the restart button.
  - **Copy as code** produces only the changed constants, grouped by file and ready
    to paste back into the repo. The telescope value is converted back to frames.
    If the clipboard API isn't available, the code is shown in the panel to copy
    by hand.
  - **Defaults** restores the defaults and forgets the saved values.
- **Persistence:** with `?tune=1`, values are saved to `localStorage` and restored
  before the round is built. Without `?tune=1` they are never read, so normal
  players can't be affected by a past tuning session on the same browser.
- Key events inside the panel stop propagating, so typing arrows or Space in a field
  doesn't steer the boat or cast.

## Review follow-ups (CodeRabbit on #12)

- **One source for the round length:** `ROUND_DURATION_SECONDS` in `constants.js`.
  `TimerSystem`'s default and `TUNING_DEFAULTS.roundSeconds` both read it, and
  "Copy as code" emits that constant. Before, it emitted `TS_INITIAL_SECONDS`, which
  `Game` bypassed, so pasting a tuned value did nothing.
- **Restart respects the portrait block:** the panel sits above the rotate overlay,
  and `Game.reset()` clears the pause. The panel now asks `canRestart()` (not paused)
  first, which is the same rule as the restart button.
- **No stuck keys:** a key released while focus is in the panel never reaches
  `KeyboardInputSystem`. On `focusin` the panel calls `inputSystem.releaseAll()`,
  which drops held arrows and ends a held reel with `EVENT_REEL_STOP`. Reproduced in
  Chromium: without the fix the boat drifted 98 px after releasing →; with it, 0 px.

## Verification

In Chromium: with the round length set to 60 and "Restart round", the timer started
at 59 s. Typing arrows and Space in a field caused 0 casts. "Copy as code" returned
`const TS_INITIAL_SECONDS = 60;` under `src/TimerSystem.js`. Without `?tune=1` there
was no panel and the round was 120 s despite the saved values.

## Consequences

- Fish scores are not in the panel. `FISH_SCORE_MAP` is frozen and read in many
  places, and it can be added later if needed.
- A test keeps `TUNING_DEFAULTS` equal to the constants and every field's range
  around its default.
