# ADR-0054: Sound Effects for the New Mechanics

**Date:** 2026-12-14
**Status:** Accepted

## Context

The combo, helm, coins, message bottle and telescope (ADR-0044 to ADR-0050) were
silent. The repo had three unused audio files:

- `trash.mp3` (0.27 s) and `bzzt.mp3` (0.74 s), short effects;
- `Bug_Catching.mp3` (125 s), which is a **music track**, not an effect.

There was no budget for new audio assets, and downloading packs from this
environment isn't possible.

## Decision

- **Synthesised effects with Web Audio (`SoundFx`).** No files and no licences.
  Each effect is one or more short oscillator notes with a quick attack and an
  exponential decay, under a master gain of 0.22 so they sit below the mp3s:
  - **Coins:** a jingle of high square-wave blips, 1–6 of them, using the same
    count as `CoinBurst` compressed to a short burst. Only for catches worth 100+.
  - **Combo up:** a rising triangle arpeggio, longer for higher multipliers.
    **Combo broken:** a falling sawtooth drop.
  - **Helm complete:** a three-note square fanfare.
  - **Bottle prize** (points or time): a sine glissando.
  - **Telescope:** a sine "zoom" sweep up.
- **New event `EVENT_COMBO_CHANGED`** `{ multiplier, previous }`. `ScoreSystem` fires
  it only when the multiplier the next catch would get changes (level up or broken),
  not on every catch.
- **mp3 routing in `AudioSystem`:** negative-value catches (trash) play
  `trash.mp3`, and the Jellyfish and Barracuda play `bzzt.mp3`. Everything else keeps
  `fish.mp3`.
- **Unlocking:** the `AudioContext` is created in `SoundFx.unlock()`, called from
  `Game.start()` and from resuming after a pause, so it is born inside the "Tap to play"
  gesture (ADR-0052). A context created earlier would stay suspended. Before
  unlocking, or without Web Audio support, every effect is a silent no-op.
- `SoundFx` lives for the whole session, like `AudioSystem`, not per round.

## Verification

Chromium (`--autoplay-policy=user-gesture-required`), with `AudioContext` and
`Audio` spied: no context existed before the tap, and one `running` context after it.
3 Tuna catches scheduled 10 notes (coins plus combo up), a Shoe scheduled 1 note
(combo broken) and requested `trash.mp3`, Octopus ×3 plus Shark scheduled 14 notes
(coins plus helm fanfare), and the Telescope scheduled 2. No console errors. The
sounds themselves were not listened to from this environment.

## Consequences

- `Bug_Catching.mp3` is still unused. Its length (~2 min) matches a round, which
  makes it a candidate for round music behind a mute toggle, in a separate change.
- Synth timbres and volumes are first estimates (TUNE).
