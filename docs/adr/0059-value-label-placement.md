# ADR-0059: Value Label Placement — Sprite Insets and No Overlaps

**Date:** 2026-12-14
**Status:** Accepted
**Amends:** ADR-0043

## Context

Value labels (ADR-0043) sit a fixed 6 px above each sprite's **box**. Many sprites
have transparent rows at the top of their frame, measured from the actual PNGs:

| Species | Transparent top |
|---|---|
| Hammerhead | 38 px |
| Clown Fish | 35 px |
| Octopus | 23 px |
| Puffer Fish | 22 px |

So their labels floated visibly above the fish, sometimes closer to a neighbour.
In dense schools, labels were also drawn on top of each other.

## Decision

- **Measured insets:** the first time a species is labelled, `FishValueLabels`
  measures the transparent rows at the top of its first frame. It draws the frame
  into a small offscreen canvas (at most 96 px tall) and scans the alpha. The ratio
  is cached per class, and the label then sits on the drawn sprite. Frames come from
  `frameW`/`frameH` in `FISH_DEFINITIONS`, or from the image split by `maxFrames`.
  - If the image isn't loaded yet, nothing is cached, so it is retried on a later frame.
  - If the pixels can't be read (a tainted canvas, e.g. `file://`), the inset is 0,
    which keeps the old placement.
  - New sprites need no manual offsets.
- **No overlapping labels (greedy placement):**
  - Labels are placed in order of importance: text pickups ("?", "AIM") first,
    then by absolute value, so a −100 Barracuda outranks a +25 Puffer.
  - A label that collides gets one second chance, with its baseline just above the
    highest label it hits. A plain "one row up" wasn't enough when two fish sat at
    slightly different heights; a test caught it.
  - If the second position also collides, that less important label is skipped for
    this frame rather than drawn on top.

## Verification

The previous and new builds were run side by side in Chromium with the same seeded
`Math.random`, so they spawned the same fish. Clown Fish labels moved from ~35 px
above the fish onto it, and the Octopus "100" now rests on its head. Overlap handling
is covered by unit tests, because the sample scene had no colliding labels. No
console errors.

## Consequences

- When the fish themselves overlap (a stacked school), a label can still fall on a
  neighbour's body. Only label-on-label collisions are avoided.
- The measurement costs one tiny `getImageData` per species per session.
