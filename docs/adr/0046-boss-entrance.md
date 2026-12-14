# ADR-0046: Boss Entrance for the Lobster

**Date:** 2026-12-14
**Status:** Accepted

## Context

The Lobster is the game's boss: highest value (ADR-0043), strongest impact on
capture (ADR-0045). But it entered the screen like any other fish, so the player
often didn't notice it until it was already gone. It spawns on a guaranteed timer
(first after 30 s, then every 60 s), which makes it a natural set piece.

## Decision

- **Detection:** `Game._announceBosses()` checks the enemies the spawner returns each
  frame and dispatches `EVENT_BOSS_APPEARED` (`{ enemyType, enemy }`) for species in
  `BOSS_ENEMY_TYPES` (today only the Lobster). Detection lives in `Game` rather
  than `FishSpawner` because the spawner returns enemies without dispatching anything,
  and `Game` already turns spawner output into events (`EVENT_ENEMY_EVADED`).
- **Presentation:** new `BossAnnouncement`, event-driven like `AudioSystem`, runs a
  3-second, frame-based timeline (fade in 20 frames, hold, fade out 40 frames):
  - The sea is dimmed with a radial gradient whose clear centre **follows the boss**.
    While the boss is still off-screen, the centre is clamped to the edge it is
    coming from. The overlay is drawn inside the world layer, so it shakes with it
    (ADR-0045).
  - A banner, "THE KING LOBSTER APPROACHES", slides in from the left with a
    pulsing glow, and a subtitle gives its value. It shrinks to fit narrow screens,
    scales with `hudScale`, sits below the timer and is hidden once the round ends.
- **Audio:** `AudioSystem` plays the until-now unused `sfx/rare-fish.mp3` on the
  same event.
- Gameplay never pauses: the player can start positioning while the banner is up.
- **Boss size:** the Lobster grows from 188×89 to 640×304 (×3.4), keeping the
  808×384 frame aspect ratio. That makes it the widest creature in the sea, just
  above the Hammerhead (600 px). A test enforces this. The arcade's "half the
  screen" proportion was rejected as an in-play size: at that scale the lobster
  covers the seabed and becomes impossible to miss. On mobile, `spriteScale` (0.48)
  brings it to about 307×146. Its fight is unchanged, because it is already the
  hardest in the game (strength 50 × escape rate 2.8 ≈ 7 taps/s to hold it), which
  offsets the bigger hitbox.
- **Sparkle cap:** premium sparkles scaled with sprite size, so the lobster got
  ~100 px stars. They are now capped at `PREMIUM_SPARKLE_MAX_RADIUS` (32 px), which
  only affects boss-sized sprites.

## Alternatives Considered

**Pause the game during the banner.** Rejected: the Lobster is the fastest fish
(5 px/tick) and has a 120 s round to fit into. Freezing 3 s every minute is too
much, and players would lose the chance to line up the cast.

**Spawn event from `FishSpawner`.** Rejected for now: it would give the spawner a
`document` dependency it doesn't have today. Easy to move later if more systems need
spawn events.

## Consequences

- Adding another boss means adding its id to `BOSS_ENEMY_TYPES`. The title is
  Lobster-specific today and would need to become per-species.
- The timeline length and dim alpha are first estimates (TUNE).
