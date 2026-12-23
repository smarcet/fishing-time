# ADR-0060: Attract Mode Behind the Title Screen

**Date:** 2026-12-23
**Status:** Accepted

## Context

Arcade cabinets (e.g. UNIS Treasure Cove) show their logo over a **live** sea
while waiting for a player: the fish swimming *are* the advertisement. Our "Tap to
play" screen (ADR-0052) covered the canvas with an opaque gradient, and the world
was frozen until the round started.

## Decision

- **`Game._attractUpdate(dt)`** runs while `waitForStart` is set. It updates the
  parallax layers, bubbles and fish, and spawns new traffic. It does **not** touch
  anything that belongs to the round: timer, score, player, hook, collisions, boss
  announcements, helm, telescope or coins. The portrait block (`_paused`) and the
  hidden-tab suspend still freeze everything. The bubble spawning logic is extracted
  into `_updateBubbles()` and shared with the round.
- **No head start for the boss:** `FishSpawner.update(…, { attract: true })` neither
  ticks nor spawns guaranteed species, so the Lobster's schedule starts with the real
  round. Any boss species that comes out of normal traffic during the demo is dropped.
- **See-through title:** once loaded, the title screen gets `.is-attract`, a navy
  gradient from 35% to 75% opacity, so the sea is visible behind "Fishing Time!" and
  the button. The pause screen uses the same style. While loading, the screen stays
  opaque (ADR-0051).
- Fish seen in the demo simply continue into the round, so starting is seamless.

## Verification

In Chromium, on desktop and on mobile (touch emulated): behind the title the fish
swam and new ones spawned over 5 s, the timer stayed at 120, and no boss was
announced. After Space or a tap, the timer ran (118 at +2.5 s). No console errors.

## Addendum: bosses in the demo
Lane traffic excludes bosses *before* creating them in attract mode, so a demo
lobster can't reset the round's guarantee timer or species cooldown; a boss
already in the pre-seeded queue stays queued for the real round.
