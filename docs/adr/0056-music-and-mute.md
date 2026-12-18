# ADR-0056: Round Music and a Global Mute

**Date:** 2026-12-14
**Status:** Accepted

## Context

`sfx/Bug_Catching.mp3` is a ~125 s music track, about one round long (ADR-0054). The
game had no music and no way to silence anything, which matters on phones and in
shared spaces.

## Decision

- **`AudioSettings`:** a single mute switch for **every** sound: music, mp3 effects
  (`AudioSystem._play`) and synthesised effects (`SoundFx._tone`). It is persisted in
  `localStorage` (`fishingTime_muted`), and changes are announced with
  `EVENT_MUTE_CHANGED { muted }`.
- **`MusicSystem`** plays `Bug_Catching.mp3` in a loop at 0.28 volume, under the
  effects. It is session-wide, and `Game` drives it:
  - `start()`, from the "Tap to play" gesture (ADR-0052) or on restart, plays the
    track from the top;
  - suspending on a hidden tab pauses it, and resuming resumes it, but not after the
    round has ended;
  - when time is up, it fades out over 1.5 s and then pauses;
  - on mute it pauses at once, and on unmute it plays again only if a round is running.
- **Controls:** a round 🔊/🔇 button at the bottom-left (`aria-pressed`, "Mute sound
  (M)") and the **M** key, which is ignored while typing in an input such as the
  tuning panel. On phones the button sits above the left touch arrow. The button
  blurs after a click, so a later Space can't toggle it.

## Verification

In Chromium, on desktop (M key) and on mobile (tap): there was no music before the
tap, the music played after it, muting paused it and set `aria-pressed=true`, and the
mute survived a reload. On mobile the button's bottom edge (286 px) is above the
arrow's top edge (300 px). No console errors.

## Consequences

- Music volume and fade are first estimates (TUNE).
