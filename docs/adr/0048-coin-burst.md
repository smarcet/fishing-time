# ADR-0048: Coin Burst on Valuable Catches

**Date:** 2026-12-14
**Status:** Accepted

## Context

A catch lands with an orange poof (ADR-0030) whether it is worth 5 or 1200 points.
The arcade cabinet celebrates value with a shower of coins, and the repo already
had an unused `images/items/coin.png`.

## Decision

New `CoinBurst`, event-driven like `ImpactFeedback`: on `EVENT_ENEMY_CAPTURED`
it spawns coins at the landing point (the event's `x`/`y`).

- **Count by base score:** `round(score / 50)` coins, capped at 24. Fish under
  100 points get none. The Lobster (1200) hits the cap, a Tuna gets 5 and an
  Octopus 2. Base score is used for the same reason as in ADR-0045: the combo has
  its own cue.
- **Motion:** each coin pops up in a ±70° cone, falls under gravity, spins (shown
  as a horizontal squash of the sprite) and fades out over its last 15 frames.
  Lifetimes are about 1 s.
- **Layering and scale:** coins are drawn in the world layer, so they shake with
  big catches. They are scaled by the profile's `spriteScale` (smaller on mobile).
- `update()` advances the coins and `draw()` is a pure render, as in the other
  particle classes.

## Consequences

- Value now reads at a glance on landing, consistently with the labels and the shake.
- One `drawImage` per coin, at most 24 per catch, so the cost is negligible.
