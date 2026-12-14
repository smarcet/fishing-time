# ADR-0043: Score Economy Rebalance and On-Fish Value Labels

**Date:** 2026-12-13
**Status:** Accepted

## Context

The win condition was `GAME_NEEDED_SCORE = 500` over a 120 s round, but several
species had grown far past that threshold as they were added one ADR at a time:
Crab +1000, Angler Fish +1000 (guaranteed every 30 s), Chest With Jewels +10000,
Lobster +25000. A single catch of any of them won the round outright, making the
timer and every other species irrelevant. Because escapes cost half the fish's value
(`ESCAPE_PENALTY_DIVISOR = 2`), losing a hooked Lobster cost 12 500 points — more than
twenty times the goal. Squid, designed as "fast and weak" (ADR-0040), was worth the
same as a Tuna.

Separately, the player had no way to read risk/reward before casting: values only
appeared as a popup *after* a catch. Arcade fishing cabinets (e.g. Tecway's
Underwater World) print each fish's value above it, which turns every cast into a
visible decision.

## Decision

**Rebalance** (all values stay in `FISH_DEFINITIONS`):

| Species | Before | After |
|---|---|---|
| Squid | 250 | 50 |
| Crab | 1000 | 300 |
| Angler Fish | 1000 | 400 |
| Chest With Jewels | 10000 | 600 |
| Lobster | 25000 | 1200 |
| `GAME_NEEDED_SCORE` | 500 | 2000 |

Everything else is unchanged. Lobster stays the single most valuable catch (the
"boss"), but no single catch can win a round. The high-score localStorage key moves
to `fishingTime_highScore_v2` because old bests are on a different scale and would
otherwise be unbeatable.

Three invariant tests in `score-system.test.js` guard the economy: no species reaches
the goal by itself, the Lobster is the maximum, and its escape penalty stays below
half the goal.

**Labels:** new `FishValueLabels` render-only class, drawn by `Game.draw()` right
after the enemies. It reads values from `FISH_SCORE_MAP` by class name (same lookup
the capture event uses), centers the number above each sprite's box, gold for
positive and red for negative, and skips hooked fish. Font and offset scale with the
profile's `hudScale`.

## Alternatives Considered

**Draw the label inside each enemy class.** Rejected: about 15 classes override
`draw()` (premium fish, trash, tuna, etc.), so the label would need to be added in
every one of them or pushed into a base-class hook that each override must call.
One central pass over `_enemies` is a single change.

**Keep current values and raise the goal to ~30 000.** Rejected: common fish
(5–25 points) would become meaningless and the Lobster would still dominate.

## Consequences

- Rounds now need several good catches; the timer matters again.
- `GAME_NEEDED_SCORE` and the new values are first estimates — they have not been
  playtested and are marked TUNE.
- Labels use the bounding box, so species whose sprite has empty space on top
  (e.g. Octopus) show the number a little high, and dense schools can overlap labels.
