# ADR-0062: Net power-up and pickup bubbles

## Status
Accepted

## Context
Arcade fishing cabinets (e.g. Treasure Cove) make power-ups easy to spot by
floating them inside bubbles, and give players a "big scoop" moment where one
catch pulls in a whole cluster of fish. Our pickups (Message Bottle, Telescope)
looked like any other sprite, and nothing let a single cast land several fish.

## Decision
- **Net pickup** (`Net`, rare, upper/middle lanes, max one on screen). Catching
  it arms `NetPowerUp`; a "NET" icon shows in the HUD while armed.
- When the next fish is hooked (`Game._hookEnemy`), the armed net is cast: every
  scoring, uncaptured, non-boss fish within `NET_RADIUS` (170 px × sprite
  scale, floored at 0.7 on phones so it stays useful) of the hook is marked
  `_netted`, removed from the sea and scored through the normal
  `EVENT_ENEMY_CAPTURED` path with `netted: true` (so combos, coins, labels and
  stats all apply). An expanding ring with a mesh and a "NET xN" label shows
  the scoop. Trash and negative fish are never netted.
- **Pickup bubbles** (`PickupBubbles`): any fish definition with `bubble: true`
  (Message Bottle, Telescope, Net, Clock, Chest With Jewels) is drawn inside a
  translucent, wobbling bubble until caught. The radius is 0.52 × the sprite
  diagonal, so wide items like the chest stay snug.
- The art (`images/items/net.svg`) is original.
- E2E: `__fishingTimeE2E.forceNetCast()` arms the net and hooks the fish with
  the most neighbours through the same `_hookEnemy` path.

## Consequences
- One lucky cast can now be worth several hundred points; tune via
  `NET_RADIUS` and the Net spawn frequency.
- The hook-collision path is a single method, which other "on hook" power-ups
  can reuse.
