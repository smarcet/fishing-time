# ADR-0055: Make the Coin Burst Actually Visible

**Date:** 2026-12-14
**Status:** Accepted
**Amends:** ADR-0048

## Context

A player reported never noticing the coins from ADR-0048. A real capture in Chromium
(a hooked Tuna reeled in by tapping, not a synthetic event) confirmed they worked
but were easy to miss:

- 26 px coins, which the mobile `spriteScale` (0.48) shrank to about 12 px;
- only 5 coins for a Tuna;
- gone in under a second, launched at the same moment as the "+250" popup and the
  fish landing, which draw the eye away;
- from a boat near the top of the screen (y ≈ 72 px on a phone), part of the arc left
  the screen.

## Decision

- **Bigger:** 44 px at `spriteScale` 1, never below 28 px, so phones get 28 px
  instead of ~12 px. Coins get a gold glow.
- **More:** one coin per 25 base points instead of 50, at least 6 and at most 36.
  A Tuna now gets 10 and the Lobster 36.
- **Longer:** about 1.3–1.7 s instead of under 1 s, with lower gravity and a higher
  launch.
- **Motion floor:** motion scales with `max(0.7, spriteScale)`, so small screens still
  get a real arc.
- **Flash:** a golden radial flash marks the landing point for 14 frames.
- **Stays on screen:** each coin's upward speed is capped so its apex stays 24 px
  below the top. The cap uses the exact per-tick rise (`v²/2g + v/2`, which
  solves `v² + g·v − 2·g·room = 0`) rather than the continuous `v²/2g`, which
  overshot by a few pixels.
- The coin **sound** (ADR-0054) is unchanged.

## Verification

A real Tuna capture in Chromium, on desktop and on mobile (touch emulated). Ten large
glowing coins and the flash were visible around the boat 0.15 s after landing, and
coins were still visible 0.65 s and 1.15 s after landing, falling into the sea. None
left the top of the screen.
