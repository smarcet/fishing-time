# ADR-0045: Hit-Stop and Screen Shake on Big Catches

**Date:** 2026-12-14
**Status:** Accepted

## Context

Landing a Lobster (+1200) looked and felt the same as landing a Clown Fish (+5):
the same poof and a bigger number. Arcade cabinets sell big catches with a short
freeze and a camera jolt. Those cues are cheap and tell the player "that one
mattered" without reading the score.

## Decision

New `ImpactFeedback` class, event-driven like `AudioSystem`: it listens for
`EVENT_ENEMY_CAPTURED` and picks the first entry of `IMPACT_TIERS` (in
`constants.js`, highest first) whose `minScore` the fish's **base** score reaches.

| Tier | Base score | Hit-stop | Shake |
|---|---|---|---|
| Boss | ≥ 1000 (Lobster) | 6 frames | 12 px, 24 frames |
| Big | ≥ 300 (Crab, Angler, Shark, Chest, Hammerhead) | 3 frames | 6 px, 16 frames |

Fish below 300 points and anything negative trigger nothing.

- **Hit-stop:** `Game.update()` returns early while `consumeHitStop()` is true, which
  freezes the whole world, timer included (at most 100 ms per catch).
- **Shake:** the offset decays linearly to 0. `Game.draw()` wraps only the world
  (layers, player, enemies, value labels, bubbles) in `save()`/`restore()`, so the
  HUD, reel bar and result overlay stay steady.
- **No visible edges:** while shaking, the world is scaled up by
  `1 + 2·amplitude / min(width, height)` around the center, so a full-amplitude offset
  never shows the blank canvas behind it.
- **Accessibility:** with `prefers-reduced-motion: reduce`, the shake is skipped and
  the hit-stop is kept.
- A bigger impact extends a smaller one in progress; a smaller one never cuts a
  bigger one short.

## Alternatives Considered

**Scale the tier by the combo-multiplied score (ADR-0044).** Rejected: a Crab at x3
would shake like a Lobster, which blurs the "boss" signal. The combo already has its
own HUD cue.

**Shake via CSS transform on the `<canvas>`.** Rejected: it would also move the HUD
and touch controls, and it shows the page behind the canvas at the edges.

## Consequences

- Big catches now read instantly, even on a small mobile screen.
- Tier values are first estimates and have not been playtested.
