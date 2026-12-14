# ADR-0050: Telescope Power-Up as an Aim Guide

**Date:** 2026-12-14
**Status:** Accepted

## Context

The repo had an unused `images/items/telescope.png`. The first idea was a
telescope that "reveals the deep fish", but every fish already shows its value
(ADR-0043), so revealing adds nothing. What players actually struggle with is
the cast itself: it is a timing mechanic on a swinging pendulum (README, "Hook
Pendulum and Casting"), and nothing shows where the hook will go.

## Decision

- **New pickup `Telescope`:** rare, surface lane, at most one at a time. It extends
  `Clock` for its floating motion. Its base score is 0, so it is neutral for score,
  combo, helm, coins and shake (same mechanism as ADR-0049). Its label reads **"AIM"**:
  `FISH_DEFINITIONS` entries can now carry a text `label`.
- **`Hook.getAimLine()`** returns where a cast fired *now* would travel. It starts at
  the **cast-pose** rod tip, because the rod tip moves when the fisherman switches to
  the cast animation and the idle tip would aim crooked. It follows the current swing
  angle down to `HOOK_MAX_DEPTH_FACTOR`, and it is `null` unless the hook is idle.
  `_pivot()` was split into `_pivotFor(casting)` to share the math.
- **`TelescopePowerUp`** (event-driven): catching a Telescope turns it on for
  `TELESCOPE_DURATION_FRAMES` (10 s). A second catch refreshes the timer instead of
  stacking. While it is on and the hook is idle:
  - it draws a marching-ants dashed gold line along the aim line, in the world layer;
  - the **first creature currently on the line** (sampled every 8 px from the rod
    down) gets a pulsing ring;
  - the HUD shows the telescope icon and the seconds left under the helm, and the
    guide fades out over its last second.
- **Honesty about the ring:** fish keep moving while the hook travels, so the ring
  marks what is on the line *now*, not a guaranteed catch.

## Verification

In Chromium, the guide was screenshotted and a real cast fired right after. The
actual rope, from frames 0.6 s to 1.8 s into the cast, lies on the guide line.

## Consequences

- `FISH_DEFINITIONS` has 24 entries.
- Duration and rarity are first estimates (TUNE).
