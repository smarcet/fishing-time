# ADR-0058: Level Progression

**Date:** 2026-12-14
**Status:** Accepted

## Context

Every round had the same 2000-point goal. Once a player could reach it, nothing
asked more of them. The HUD also never showed the goal, so the player couldn't tell
how far they were from winning.

## Decision

- **`Progression`** (session-wide, persisted in `localStorage` as `fishingTime_level`)
  holds the current level. The goal for level N is
  `TUNING.goalScore + (N − 1) × TUNING.goalStep`, so with the defaults it is 2000, 2500,
  3000 and so on. `GOAL_STEP_PER_LEVEL = 500` is a new constant and a new tuning-panel
  field.
- **Time up:** `Game._judgeRound()`, extracted from the time-up handler so it can be
  tested, compares the score with the **current level's** goal.
  - A **win** advances one level and saves it.
  - A **loss** retries the same level.
  - It runs once per round even if time-up fires twice.
- **HUD:** "Goal 2500 · Lv 2" appears under Best and turns green once the score reaches
  it. The Combo line moves down one row.
- **Summary** (ADR-0057): the last line says what comes next: "Next: Level 3 · Goal
  3000" in gold after a win, or "Retry Level 2 · Goal 2500" after a loss.
- **Persistence:** a corrupt or zero saved level falls back to 1. `resetToFirst()`
  exists for a future "start over" option.

## Verification

In Chromium with `?tune=1` (goal 200, step 300) and a real Tuna catch, on desktop and
on mobile: the HUD showed "Goal 200 · Lv 1", turned green on reaching it, the summary
read "Next: Level 2 · Goal 500", level 2 was saved, and after restarting with R the
HUD read "Goal 500 · Lv 2". No console errors.

## Consequences

- With no way to go back a level, a player stuck on a hard level keeps retrying it.
  If playtesting shows that's frustrating, add a "start over" option
  (`resetToFirst()`) or drop a level after several losses.
- The step size is a first estimate (TUNE).
