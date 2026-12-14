# ADR-0044: Combo Multiplier for Consecutive Catches

**Date:** 2026-12-14
**Status:** Accepted

## Context

After the rebalance (ADR-0043) a round needs several good catches to reach 2000
points, but each catch is scored independently: nothing rewards fishing cleanly, and
hooking trash only costs 5 points. The game had no reason to avoid the junk lanes
and no sense of momentum.

## Decision

`ScoreSystem` tracks a streak of consecutive positive catches:

- The multiplier applied to a catch is `min(COMBO_MAX_MULTIPLIER, 1 + floor((streak - 1) / COMBO_CATCHES_PER_LEVEL))`.
  With the defaults (3 per level, max x3), catches 1–3 score x1, 4–6 x2, and 7+ x3.
- Catching anything with a negative value (trash, jellyfish, barracuda) and any
  escape reset the streak to 0. That includes a hooked trap fish (barracuda,
  jellyfish) breaking free: hooking it was the mistake, so letting it go costs the
  streak but no points.
- Negative values and escape penalties are **never** multiplied. The combo raises
  rewards; it does not make mistakes more punishing.
- The capture popup shows the multiplier (`+500 x2`), and the HUD shows `Combo xN`
  under `Best` with the multiplier the **next** catch will get, only when it is > 1.
- Both values live in `constants.js` as `COMBO_CATCHES_PER_LEVEL` and
  `COMBO_MAX_MULTIPLIER` (TUNE).

The streak lives inside `ScoreSystem`, which already listens to capture and escape
events, so no new events or classes were needed. `Game.reset()` rebuilds
`ScoreSystem`, so the streak resets with the round.

## Alternatives Considered

**A time-window combo (catches within N seconds).** Rejected: reeling a big fish in
already takes several seconds, so a time window would punish going after the most
valuable fish.

**Multiplying penalties too.** Rejected: a single shoe at x3 costing 15 points on top
of losing the streak felt like double punishment.

## Consequences

- Avoiding trash now matters: one shoe costs a whole streak.
- A Lobster at x3 is worth 3600, more than the 2000 goal. That is intentional: it can
  only happen after six clean catches in a row. The ADR-0043 invariant ("no single
  catch wins") still holds for base values.
- The values are first estimates and have not been playtested.
