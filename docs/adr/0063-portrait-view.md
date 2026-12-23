# ADR-0063: Portrait view

## Status
Accepted

## Context
Phones were forced to landscape: `MobileSystem` paused the game behind a
"Rotate your phone to play" overlay, `TouchInputSystem` tried to lock the
screen to landscape, and the PWA manifest asked for landscape. Arcade fishing
cabinets are tall, and most people hold their phone upright. Fish lanes,
hook depth and the water surface were already fractions of the canvas height,
so a tall canvas mostly worked; what broke was the boat (floating in the sky)
and the HUD (tension bar on top of the clock).

## Decision
- Portrait is playable. `MobileSystem` never blocks; on a touch device held
  upright it picks `GAMEPLAY_PROFILE_MOBILE_PORTRAIT` (same tuning as landscape
  mobile, plus layout fields). The orientation lock asks for `any`; the
  manifest says `"orientation": "any"`.
- `playerWaterlineFactor: 0.30` puts the boat hull at 30% of the screen
  height (`Game._resolvePlayerYOffset`, hull = 0.89 of the boat sprite).
- `reelBarTop` / `reelBarScale` move the tension bar under the top HUD row and
  shrink it (`ReelPowerBar.setLayout`).
- Background layers keep the art's 16:9 proportions (`Layer.fitTo`): they
  fill the canvas height and, when the canvas is narrower than the art, the
  sides are cropped around the centre instead of squeezing the picture.
  Canvases wider than the art still stretch to fill, so desktop and landscape
  phones look the same as before.
- Bubbles pop at the higher waterline (`bubbleDieThresholdFactor: 0.30`) and
  up to 9 fish swim at once to fill the extra depth.
- The round clock fades to 35% when the boat sails under it, with the same
  rule as the helm (`TimerSystem.setOccluder`); the boat box is inset at the
  sides and at the top, where the sprite is empty sky.

## Consequences
- Rotating mid-round resizes and re-seeds traffic, as before, instead of
  pausing.
- The rotate overlay markup stays but is never shown; it can be removed later.
