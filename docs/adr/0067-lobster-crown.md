# ADR-0067: Crown for the King Lobster

## Status
Accepted

## Context
The boss is announced as "THE KING LOBSTER" but looked like any lobster on
fire. A crown makes the title read at a glance.

## Decision
`LobsterCrown` draws a gold crown in code: five points with pearls, a band
with ruby/sapphire gems, a light-to-dark gold gradient, an outline, and a
twinkle on the top point every ~2 s. It is pinned to the head per animation
frame using a measured table of the eye position in each of the sprite's 36
frames (`CROWN_EYE_BY_FRAME`), leans back slightly, mirrors with the sprite,
is drawn after the fire tint (so it stays gold), and is worn on the hook too.
No `shadowBlur`, to keep the boss draw cheap.

## Consequences
If the lobster sprite sheet changes, the eye table must be re-measured.
