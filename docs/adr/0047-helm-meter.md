# ADR-0047: Helm Meter for Big Catches

**Date:** 2026-12-14
**Status:** Accepted

## Context

The combo (ADR-0044) rewards short streaks and is lost on any mistake. Nothing
rewarded going after big fish over the whole round. Arcade cabinets use a
collection meter for that: a ship's wheel with slots that fill as you land big
catches. The repo already had an unused `images/items/helm.png`.

## Decision

New `HelmMeter`, event-driven like the other HUD systems:

- It listens for `EVENT_ENEMY_CAPTURED`. A catch whose **base** score is at least
  `HELM_MIN_SCORE` (100: Octopus and up) lights the next of `HELM_SLOTS` (4) slots.
- When the last slot lights, it dispatches `EVENT_HELM_COMPLETED`
  (`{ seconds: HELM_BONUS_SECONDS, x, y }`), empties the meter and plays a 45-frame
  spin with a gold glow. Catches during the spin already count toward the next cycle.
- **Progress is never lost during a round**: no reset on trash or escapes. That is
  the difference from the combo. `Game.reset()` rebuilds the meter per round.
- `TimerSystem` turns `EVENT_HELM_COMPLETED` into time through a new
  `addBonus(seconds, x, y)`, which the Clock pickup now shares. The time is still
  capped at the round length.
- **Honest popup:** `addBonus` announces the seconds *actually gained* in
  `EVENT_TIME_BONUS`, so near a full clock the popup no longer claims "+15s" when the
  cap allowed less. If nothing was gained, no popup appears. This also applies to the
  Clock pickup; its existing tests already assumed headroom.
- Drawn in the **top-left corner** of the HUD, mirroring Score / Best / Combo on the
  right, and scaled with `hudScale`. A first version stacked it under the score, which
  crowded the right side. Newly lit slots pop in, and the `+15s` popup appears to the
  right of the wheel.
- **Fades near the boat:** the corner is shared with the boat. `Game` passes the
  player's box to `HelmMeter.setOccluder()` every frame. When the boat comes within
  12 px of the wheel, the wheel eases to 35% opacity, and it eases back once the boat
  leaves. The player sprite box has ~12% transparent padding per side, which is inset
  before the test, so the starting position (x = 100) does not trigger the fade.

## Alternatives Considered

**Reward points instead of time.** Rejected: points already scale through the combo,
and time is the resource that ends the round. Extra seconds give a full meter a
clearly different payoff.

**Reset the meter on escapes, like the combo.** Rejected: two systems punishing the
same mistake would overlap. The meter is the forgiving, long-term goal.

## Consequences

- Each round now has three layers of goals: each catch (value labels), streaks
  (combo) and the whole round (helm).
- The slot count, threshold and bonus are first estimates (TUNE).
