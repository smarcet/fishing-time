# ADR-0049: Message Bottle Mystery Pickup

**Date:** 2026-12-14
**Status:** Accepted

## Context

Every pickup in the sea shows its exact value (ADR-0043), so nothing is a
surprise. The repo had an unused `images/items/message_bottle.png`, and the
existing bottle (`DiscardedBottle`) is trash. A bottle with a message is the
natural rare, positive counterpart.

## Decision

- **New species `MessageBottle`:** rare, at most one at a time, it floats in the
  surface and upper lanes. It extends `Clock` because the motion (bob, tilt, drift)
  and the single-image drawing are identical; only the class name differs, which
  drives scoring and rewards.
- **Base score 0 and `mystery: true`** in `FISH_DEFINITIONS`. With score 0 every
  score-driven system ignores it on its own: combo, helm, coins, shake. The value
  label shows a gold **"?"** instead of a number.
- **Neutral catch:** `ScoreSystem` now treats 0-point captures as neutral. They give
  no points and no popup, and the combo neither grows nor breaks.
- **`MessageBottleReward`** (event-driven) opens the bottle on capture and picks a
  prize from `MESSAGE_BOTTLE_PRIZES` by weight:
  - **+300 points** (weight 2) through the new `EVENT_BONUS_POINTS`, handled by
    `ScoreSystem` with a gold popup, `BOTTLE +300`. The points are flat: the combo
    never multiplies them, and the streak is untouched.
  - **+10 seconds** (weight 1) through the new `EVENT_BONUS_TIME`, handled by
    `TimerSystem.addBonus` (ADR-0047). It is capped at the round length and the
    popup shows the seconds actually gained.
- Both events are generic, so future pickups can reuse them.

## Alternatives Considered

**Negative prizes (a "dud" or trap).** Rejected for now: the sea already has
plenty of traps (trash, jellyfish, barracuda), and a mystery item that can hurt
you is one players learn to skip.

**Give the bottle a fixed score.** Rejected: it would show a number, which
defeats the mystery, and it would feed the combo, helm and coins as if it were a fish.

## Consequences

- `FISH_DEFINITIONS` has 23 entries (a test counts them).
- The prize table is a first estimate (TUNE).
