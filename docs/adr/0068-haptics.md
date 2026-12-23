# ADR-0068: Vibration during the catch fight

## Status
Accepted

## Context
Arcade cabinets shake the rod when a fish fights. On phones we can do the same
with the Vibration API, so the fight is felt, not only seen on the tension
bar.

## Decision
`Haptics` (session-wide, event-driven) calls `navigator.vibrate`:
- **Hook:** a short 35 ms tap.
- **Fight:** a pulse every 700 ms when the fish is calm, down to every 150 ms
  when it is about to escape; pulse length 12→70 ms. Intensity = escape
  danger (from `EVENT_REEL_POWER_CHANGED`) plus up to 35% for strong fish
  (`strength` in the fish definitions), so the Lobster shakes harder than a
  Clownfish. `Game.update` drives it, so hit-stop, pause and the hidden tab
  stop the pulses too.
- **Catch:** patterns by prize (small / medium / big), a long royal pattern
  for the boss; trash and net extras don't buzz.
- **Escape:** one long 220 ms buzz. **Boss entrance:** a warning pattern.
- Silent when the game is muted, on devices without touch, and with
  `prefers-reduced-motion`. A running pattern is cancelled when the fight
  ends, the round ends or the tab is hidden.

## Consequences
- Works on Android browsers. iOS Safari has no Vibration API: it is a no-op
  there (no errors).
- Muting the game also turns vibration off (one "quiet" switch).
