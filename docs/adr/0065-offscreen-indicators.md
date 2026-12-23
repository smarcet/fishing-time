# ADR-0065: Off-screen indicators

## Status
Accepted

## Context
With the portrait camera window (ADR-0064) part of the sea is off screen. A
boss (the King Lobster) can arrive out of view: its banner announces it, but
the player can't tell where to go. Power-ups in bubbles can also float by
unseen.

## Decision
`OffscreenIndicators` draws an arrow on the screen edge for every uncaptured
boss (`BOSS_ENEMY_TYPES`) or bubbled pickup (`bubble: true`) that is entirely
outside the window, on the side it is on and at its depth (clamped between the
top HUD row and the touch/mute buttons). Bosses get a large pulsing gold
arrow; pickups a smaller light-blue one. It only draws when the world is wider
than the view, so desktop and landscape phones never show it. `compute()` is
pure and unit-tested.

## Consequences
Players holding the phone upright can steer toward the lobster or a power-up
they can't see yet.
