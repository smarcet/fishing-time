# ADR-0066: Fire look for the King Lobster

## Status
Accepted

## Context
Arcade cabinets make the boss read as special at a glance (Treasure Cove's
lobster is on fire). We want the same energy for our King Lobster without
copying anyone's art: everything must be our sprite plus code.

## Decision
`FireLook` (procedural, reusable) gives the Lobster:
- a flickering orange/red glow behind it, drawn additively (`lighter`) so it
  lights up the dark sea floor (replaces the generic premium glint);
- a hot tint on the shell: the sprite frame is drawn to an offscreen canvas and
  a yellow-to-red gradient is applied with `source-atop`, so only the
  lobster's own pixels are coloured (falls back to the plain sprite where no
  offscreen canvas exists);
- embers that rise off its back, wobble and cool from white-yellow to red
  (max 90, 2.2 per frame, size scaled for phones with a floor).
It keeps burning on the hook: embers follow the hook tip during the fight.

## Consequences
- One extra offscreen draw per frame while a lobster is on screen (cheap at
  640×304).
- `FireLook` can be reused for future bosses.
