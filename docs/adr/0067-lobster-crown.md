# ADR-0067: Crown for the King Lobster

## Status
Accepted

## Context
The boss is announced as "THE KING LOBSTER" but looked like any lobster on
fire. A crown makes the title read at a glance.

## Decision
`LobsterCrown` draws `images/items/crown.svg`, an original vector crown (red
velvet cap, three gold arches with pearls, orb and cross, five fleur-like
points, a curved band with ruby, sapphires and emeralds, highlights), at 12%
of the lobster's width, with a twinkle on the cross every ~2 s. Until the
image has loaded it falls back to a simpler code-drawn crown (the first
version, which looked too flat to ship as the main look). It is pinned to the head per animation
frame using a measured table of the eye position in each of the sprite's 36
frames (`CROWN_EYE_BY_FRAME`), leans back slightly, mirrors with the sprite,
is drawn after the fire tint (so it stays gold), and is worn on the hook too.
No `shadowBlur`, to keep the boss draw cheap.

## Consequences
If the lobster sprite sheet changes, the eye table must be re-measured.
