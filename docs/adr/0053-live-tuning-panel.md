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
