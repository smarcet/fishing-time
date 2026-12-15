# ADR-0057: End-of-Round Summary

**Date:** 2026-12-14
**Status:** Accepted

## Context

A round ended with a pulsing "YOU WIN!" / "GAME OVER" and a Restart button. Nothing
told the player how they did beyond the score, so there was little pull to play
another round.

## Decision

- **`RoundStats`** (event-driven, rebuilt per round) listens to `EVENT_ENEMY_CAPTURED`,
  `EVENT_COMBO_CHANGED` (ADR-0054) and `EVENT_HELM_COMPLETED`, and keeps:
  - catches (positive values) and trash (negative values); the bottle and
    telescope (score 0) are ignored;
  - the **best catch** by base score, with a readable name ("Angler Fish",
    "Hammerhead", "Treasure Chest");
  - the **highest combo** reached and the **helms completed**;
  - a **new record** flag, judged against the best score *from before the round*,
    which `ScoreSystem.getStartingHighScore()` returns, because the live high score
    climbs during the round.
- **Result screen:** the title moves up to 20% of the height and scales with
  `hudScale` (minimum 0.5). Under it are "NEW RECORD!" in gold (only when it applies),
  the score, the best catch, catches and trash, and max combo and helms.
- The **Restart** button moves from the screen centre to 9% from the bottom, so it
  never covers the summary.
- `Game.getRoundSummary()` exposes the summary for future use (sharing, a stats page).

## Verification

A real Tuna capture, then the round end forced with `?e2e=1`. On desktop and mobile
(touch emulated), the summary was readable and the Restart button sat below it:
desktop text ends at ~400 px with the button at 603 px, and mobile has the same layout
scaled. No console errors.
