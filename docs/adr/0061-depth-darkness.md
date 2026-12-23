# ADR-0061: Depth Darkness

**Date:** 2026-12-23
**Status:** Accepted

## Context

In Treasure Cove the deep water is dark: the valuable fish near the bottom (40–75
points) read almost as silhouettes, and only their numbers stand out. It adds
atmosphere and a sense that the good stuff is deep and hard to see. Our sea was lit
evenly from the surface to the seabed.

## Decision

- **`DepthShading`** draws a vertical navy gradient from **half the screen height**
  (the middle lane) down to the seabed, in **two passes**:
  - **background**, after the parallax layers: up to 60% at the seabed;
  - **foreground**, after the fish: up to 30%, so deep fish become dim silhouettes
    but keep contrast against the darker background.
- **Value labels, bubbles, coins and the HUD** are drawn after both passes, so the
  numbers stay bright, as in the cabinet. Both passes are inside the shaken world
  layer (ADR-0045).
- **Tunable:** strength is `DEPTH_DARKNESS` (1), exposed as `TUNING.depthDarkness` and
  a "Depth darkness (0–1)" field in the `?tune=1` panel. At 0 nothing is drawn.
- Gradients are cached per canvas height and strength.

## Verification

The previous and new builds ran side by side in Chromium with a seeded
`Math.random`. The seabed and the lower half were visibly darker, the Octopus at the
bottom became a dimmer silhouette, the value labels stayed bright, and the upper half
was unchanged. No console errors.
