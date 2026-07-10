# Restart After Game Over Implementation Plan

Created: 2026-07-10
Author: smarcet@gmail.com
Agent: Claude Code
Status: VERIFIED
Approved: Yes
Iterations: 0
Worktree: No
Type: Feature

## Summary

**Goal:** After a round ends (win or game over), the player can restart immediately —
via a visible "Restart" button or the 'R' key — without reloading the page.

## Approach

**Chosen:** Add `Game.reset()` that mutates the existing `Game` instance in place
(destroys and recreates listener-bound subsystems, reinitializes round state), wired
to a DOM restart button + 'R' key in `main.js`.
**Why:** `_gameResult` is the single source of truth for round-over state (`Game.js:56`,
set only in `_handleTimeUp`, `Game.js:58-64`), and `GameLoop`/`MobileSystem`/
`E2ETestHarness`/`InputHandler` all hold a reference to the *same* `game` object
constructed once in `main.js`. Mutating that instance via `reset()` means the loop
never stops — it just keeps ticking `game.update()`/`game.draw()` the whole time, and
gameplay resumes the moment `_gameResult` goes back to `null`. This is simpler than
tearing down and reconstructing `Game`+`GameLoop` (which was considered — rejected
because it would force re-wiring `MobileSystem.attach()`, `E2ETestHarness`, and
`InputHandler` around a new `game` reference, none of which changed with this plan).

## Context for Implementer

`Game`'s constructor builds several listener-bound subsystems that each register
`document.addEventListener` in their own constructor and expose `destroy()` to remove
those listeners: `_scoreSystem` (`ScoreSystem.js`), `_timerSystem` (`TimerSystem.js`),
`_reelPowerBar` (`ReelPowerBar.js`), and `_player.getHook()` (`Hook.js`). `reset()` must
destroy the OLD instances of these four before constructing new ones — otherwise old
listeners leak and double-fire. `_fishSpawner` and `_player` itself have no listeners
(safe to just replace). `_layers`, `_enemyFactory`, `_inputHandler`/`_inputSystem`,
`_audioSystem`, and the long-lived `EVENT_TIMER_TIMEUP` listener (`_handleTimeUp`,
added once in the constructor) are NOT round state — `reset()` must not touch them.
`_handleTimeUp` reads `this._scoreSystem`/`this._gameResult` dynamically each call, so
it keeps working correctly after `reset()` replaces `_scoreSystem` with a new instance.

Existing test file `__tests__/game-traffic.test.js` already builds fake `Game`
instances via `Object.create(Game.prototype)` with a `global.document` stub
(`{ dispatchEvent: jest.fn(), getElementById: jest.fn(() => ({})) }`, see lines 72-78)
— this is the established, DOM-free pattern for exercising real subsystem
constructors (`ScoreSystem`, `TimerSystem`, `Player`, `Hook`, `FishSpawner` all guard
`document` access with `typeof document !== 'undefined'`) in Jest. Reuse it.

The restart trigger (button + 'R' key) is wired entirely in `src/main.js`, listening
for the *existing* `EVENT_TIMER_TIMEUP` event (`constants.js`) — it already fires at
the exact moment a round ends, for BOTH win and lose (see `_handleTimeUp`). No new
event constant is needed.

## Deviations From Plan (discovered during implementation)

- **`forceGameOverForE2E` must dispatch `EVENT_TIMER_TIMEUP`.** The initial
  implementation only set `_gameResult` directly, bypassing the event the restart
  button listens for — E2E testing (TS-001) caught the button never appearing. Fixed
  by having `forceGameOverForE2E` dispatch `EVENT_TIMER_TIMEUP` after setting
  `_gameResult` (the `_handleTimeUp` listener's `if (this._gameResult !== null) return;`
  guard prevents it from overwriting the forced result), making the E2E hook a
  faithful simulation of the real timer-expiry path. Covered by a new unit test.
- **Script-tag cache-busting query params (`?v=N`) needed bumping.** `index.html`
  versions every `<script>`/`<link>` tag; changes to `src/Game.js`, `src/main.js`,
  `src/E2ETestHarness.js`, and `main.css` require bumping their `?v=` to bust the
  browser cache. Missed initially, caught during E2E verification (stale
  `E2ETestHarness.js` was still being served). Bumped: `Game.js` v10→v12,
  `main.js` v6→v8, `E2ETestHarness.js` v1→v2, `main.css` v4→v6.
- **Code review (xhigh) found 6 real defects, all fixed:**
  1. `reset()` never cleared `_paused` — a round restarted while paused (e.g. mobile
     blocked/rotate state) stayed permanently inert. Fixed: `reset()` now sets
     `this._paused = false`.
  2. `forceGameOverForE2E()` had no re-entrancy guard (unlike its sibling
     `_handleTimeUp`) — a second call could silently overwrite an already-decided
     result. Fixed: added `if (this._gameResult !== null) return;`.
  3. The restart button's `z-index: 21` sat above `#rotate-overlay`'s `z-index: 20`,
     so it could render clickable on top of the mobile "rotate your phone" lock.
     Fixed: lowered to `z-index: 15` (below the overlay).
  4. The 'r'/'R' keyboard shortcut bypassed `InputSystem`'s enabled/blocked gate
     entirely. Fixed: `handleRestart` (called by both the click and key paths) now
     also checks `game.isPaused()` before proceeding, reusing the existing public
     `Game.isPaused()` getter.
  5. The `reset()` unit test didn't assert `_player`/`_fishSpawner` were
     reinitialized, so a regression dropping them from `_initRoundState()` would
     have passed unnoticed. Fixed: test now asserts both are new instances.
  6. `reset()` and `destroy()` duplicated the same four-subsystem teardown block.
     Fixed: extracted a shared `_destroyRoundSubsystems()` private method.
- **Scoped re-review (xhigh) on the fixes found 4 more real defects, all fixed:**
  1. `forceGameOverForE2E()` set `_gameResult` and dispatched `EVENT_TIMER_TIMEUP`
     without stopping the still-live `TimerSystem` — the on-screen clock kept
     ticking under the "GAME OVER" overlay and could later fire a second,
     redundant `EVENT_TIMER_TIMEUP`. Fixed: added `TimerSystem.forceExpire()`
     (zeroes `_timeMs`, sets `_fired`) and call it from `forceGameOverForE2E`.
  2. The restart button could become visible-but-covered behind
     `#rotate-overlay` when `forceGameOverForE2E` fired while the game was
     mobile-blocked (paused) — an E2E-only edge case, since the natural timer
     path can never fire while paused. Fixed: `forceGameOverForE2E` now
     no-ops when `this._paused` is true, mirroring the natural path's
     invariant.
  3. `forceGameOverForE2E('Win')`/`('WIN')` silently coerced to `'lose'` on any
     case mismatch, with no warning. Fixed: case-insensitive match
     (`result.toLowerCase() === 'win'`).
  4. The 'r'/'R' restart shortcut fired on the browser's native Ctrl+R/Cmd+R
     reload shortcut too (`event.key` is `'r'` regardless of modifiers).
     Fixed: `handleRestartKey` now ignores the event when `ctrlKey`/`metaKey`/
     `altKey` is held.
  - Also fixed (should_fix): three near-identical `global.document`/
    `CustomEvent` test stubs consolidated into one `makeDocumentStub()` helper
    in `__tests__/game-traffic.test.js`.
  - Declined (PLAUSIBLE, not reachable through the shipped call path): a
    null-check on `getElementById('restart-button')` (every other DOM lookup
    in `main.js` — canvas, overlay, touchLeft, touchRight — is equally
    unguarded; singling out the new one would be inconsistent), and having
    `reset()` re-derive `_paused` from `MobileSystem` instead of forcing it to
    `false` (mitigated by the `forceGameOverForE2E` paused-guard above plus
    `main.js`'s existing `game.isPaused()` guard — `reset()` is never actually
    invoked while paused through the shipped call path).

## E2E Test Scenarios

### TS-001: Restart via button after a forced game-over
**Priority:** Critical
**Preconditions:** Dev server running, page loaded with `?e2e=1`
**Mapped Tasks:** Task 1, Task 2

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to `http://localhost:8081/index.html?e2e=1` | Canvas renders normally |
| 2 | Run `window.__fishingTimeE2E.forceGameOver('lose')` via JS | "GAME OVER" overlay appears; restart button becomes visible |
| 3 | Click the restart button | Overlay disappears; button hides again; `getRuntimeStats()` shows traffic/bubbles resuming; score is 0 |
| 4 | Read browser console | No errors |

### TS-002: Restart via 'R' key after a forced win
**Priority:** High
**Preconditions:** Dev server running, page loaded with `?e2e=1`
**Mapped Tasks:** Task 1, Task 2

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to `http://localhost:8081/index.html?e2e=1` | Canvas renders normally |
| 2 | Run `window.__fishingTimeE2E.forceGameOver('win')` via JS | "YOU WIN!" overlay appears; restart button becomes visible |
| 3 | Press the 'r' key | Overlay disappears; button hides again; gameplay resumes |
| 4 | Read browser console | No errors |

## E2E Results

| Scenario | Priority | Result | Fix Attempts | Notes |
|----------|----------|--------|--------------|-------|
| TS-001   | Critical | PASS   | 1            | Verified via Claude Code Chrome: forceGameOver('lose') showed "GAME OVER" + button, timer frozen at 0 (post forceExpire() fix); click hid the button, cleared the overlay, timer restarted at a fresh countdown (103), traffic resumed. Fix attempts: `forceGameOverForE2E` needed to dispatch `EVENT_TIMER_TIMEUP` (round 1), then needed `TimerSystem.forceExpire()` to actually freeze the clock (round 2 — see Deviations). |
| TS-002   | High     | PASS   | 0            | forceGameOver('win') and forceGameOver('WIN') (case-insensitive, round 2 fix) both showed "YOU WIN!" + button, timer frozen at 0; pressing 'r' hid the button, cleared the overlay, gameplay resumed. Also verified pressing 'r' while the button is hidden (normal gameplay) is a no-op. Zero console errors across both review rounds' verification sessions. |

## Progress Tracking

- [x] Task 1: Add Game.reset() and an E2E game-over forcing hook
- [x] Task 2: Add restart button + 'R' key, wired in main.js

## Implementation Tasks

### Task 1: Add Game.reset() and an E2E game-over forcing hook

**Objective:** Extract the round-state portion of `Game`'s constructor into a private
`_initRoundState()` method, add a public `reset()` that destroys the four
listener-bound subsystems and calls `_initRoundState()` again, and add
`forceGameOverForE2E(result)` so E2E tests can reach the game-over state instantly
instead of waiting out the real 120s timer. Expose the forcing hook through
`E2ETestHarness`. Verified by TS-001, TS-002.

**Files:**

- Modify: `src/Game.js`
- Modify: `src/E2ETestHarness.js`
- Test: `__tests__/game-traffic.test.js`

**Key Decisions / Notes:**

- `_initRoundState()` contains exactly the round-state lines currently in the
  constructor (`Game.js:39-44`, `:53-57`): `_fishSpawner`, `_player`, `_enemies = []`,
  `_bubbles = []`, `_scoreSystem`, `_reelPowerBar`, `_timerSystem`, `_gameResult = null`,
  `_resultElapsed = 0`. Use `this._ctx` and `this._size` (already set by
  `GameObject`'s constructor via `super(ctx, size)`, `GameObject.js:3-8`) instead of
  the constructor's local `ctx`/`w`/`h` params, since `reset()` has no arguments.
- `reset()` order: destroy old listener-bound subsystems FIRST (mirror
  `Game.prototype.destroy()`, `Game.js:181-190`, but only the four in scope —
  do NOT call `this._inputSystem.destroy()` or `this._audioSystem.destroy()`):
  ```js
  reset() {
    if (this._player && this._player.getHook && this._player.getHook().destroy) {
      this._player.getHook().destroy();
    }
    if (this._scoreSystem && this._scoreSystem.destroy) this._scoreSystem.destroy();
    if (this._timerSystem && this._timerSystem.destroy) this._timerSystem.destroy();
    if (this._reelPowerBar && this._reelPowerBar.destroy) this._reelPowerBar.destroy();
    this._initRoundState();
    this._applyProfileScales();
  }
  ```
- Constructor becomes: keep everything up through `this._enemyFactory = ...`
  (`Game.js:39`), `this._debug`/`this._keys`/`this._inputHandler`/`this._inputSystem`
  unchanged, then call `this._initRoundState()` where the extracted lines were, keep
  the `_handleTimeUp` closure + `EVENT_TIMER_TIMEUP` listener registration
  (`Game.js:58-64`, added ONCE — never touched by `reset()`), keep `_audioSystem` and
  the trailing `this._applyProfileScales()` call.
- `forceGameOverForE2E(result = 'lose')`: `this._gameResult = result === 'win' ? 'win' : 'lose'; this._resultElapsed = 0;` — mirrors the existing `forceHookedFishForE2E`
  pattern (`Game.js:306-319`) of bypassing normal game flow for test determinism.
- `E2ETestHarness.js` `attach()` (`E2ETestHarness.js:15-19`): add
  `forceGameOver: (result) => this._game.forceGameOverForE2E(result),` to the
  `window.__fishingTimeE2E` object — inherits the existing `?e2e=1` gate automatically
  (`_isEnabledFromLocation()`, `E2ETestHarness.js:68-72`).
- Test (`__tests__/game-traffic.test.js`, extend the existing `describe` block, reuse
  the `global.document` stub pattern at lines 72-78): construct a fake `game` via
  `Object.create(Game.prototype)` with `_ctx`, `_size`, `_profile`, `_enemyFactory`
  set, plus fake `_player`/`_scoreSystem`/`_timerSystem`/`_reelPowerBar` each exposing
  a `jest.fn()` `destroy`. Call `game.reset()`. Assert: (a) all four fake `destroy()`
  spies were called once; (b) `game._gameResult === null` and `game._resultElapsed === 0`
  after reset; (c) `game._enemies` and `game._bubbles` are empty arrays; (d)
  `game._scoreSystem`/`game._timerSystem`/`game._reelPowerBar`/`game._player` are new
  instances (not the fakes — real constructors ran). Separately, unit-test
  `forceGameOverForE2E('win')` sets `_gameResult = 'win'` and `forceGameOverForE2E()`
  (no arg) defaults to `'lose'`. One test class only (extending the existing file) —
  no new functional test needed, this is pure state-transition logic already covered
  at the unit level.

**Definition of Done:**

- [x] `game.reset()` destroys the old score/timer/reelPowerBar/hook listeners and constructs fresh instances, with `_gameResult` back to `null`
- [x] `game.forceGameOverForE2E('win'|'lose')` sets `_gameResult` without waiting for the timer; defaults to `'lose'`
- [x] `window.__fishingTimeE2E.forceGameOver(result)` is reachable when `?e2e=1` is set
- [x] Verify: `npx jest __tests__/game-traffic.test.js`

### Task 2: Add restart button + 'R' key, wired in main.js

**Objective:** Add a `<button id="restart-button">` to `index.html` (hidden by
default, styled like the existing `.touch-nav` buttons but centered over the canvas),
and wire it in `main.js`: show it when `EVENT_TIMER_TIMEUP` fires, and on click OR
pressing 'r'/'R' hide it again and call `game.reset()`. Verified by TS-001, TS-002.

**Files:**

- Modify: `index.html`
- Modify: `main.css`
- Modify: `src/main.js`

**Key Decisions / Notes:**

- `index.html`: add
  `<button id="restart-button" class="restart-button" type="button" hidden>Restart</button>`
  next to the existing `#touch-left`/`#touch-right` buttons (`index.html:70-71`).
- `main.css`: new `.restart-button` rule, `position: fixed; left: 50%; top: 50%; transform: translate(-50%, 60px);` (canvas is itself centered via `#canvas1`'s
  `top:50%; left:50%; transform: translate(-50%,-50%)`, `main.css:13-17` — the game-over
  text is drawn at the canvas's vertical/horizontal center, `Game.js:172-173`, so
  `60px` below that center places the button just under the text) plus
  `z-index: 21` (above `#rotate-overlay`'s `z-index: 20`, `main.css:30`, so it's
  reachable even on the mobile rotate-prompt path), reusing the same font/border/
  background language as `.touch-nav` (`main.css:46-61`). Add
  `.restart-button[hidden] { display: none; }` matching `.touch-nav[hidden]`
  (`main.css:71-73`).
- `main.js`: after `const loop = new GameLoop(game, { window });` (`main.js:32`), add:
  ```js
  const restartButton = document.getElementById('restart-button');
  const showRestartButton = () => { restartButton.hidden = false; };
  const handleRestart = () => {
    restartButton.hidden = true;
    game.reset();
  };
  const handleRestartKey = (event) => {
    if (restartButton.hidden || (event.key !== 'r' && event.key !== 'R')) return;
    handleRestart();
  };
  document.addEventListener(EVENT_TIMER_TIMEUP, showRestartButton);
  restartButton.addEventListener('click', handleRestart);
  window.addEventListener('keydown', handleRestartKey);
  ```
  `restartButton.hidden` is the single gate for "is a restart currently actionable" —
  no new public getter needed on `Game`.
- `main.js`'s `beforeunload` handler (`main.js:38-45`) must remove these three
  listeners (`document.removeEventListener(EVENT_TIMER_TIMEUP, showRestartButton)`,
  `restartButton.removeEventListener('click', handleRestart)`,
  `window.removeEventListener('keydown', handleRestartKey)`) alongside the existing
  `resize`/`orientationchange` cleanup, before `loop.stop()`.
- Do NOT route the 'R' key through `KeyboardInputSystem`/`InputHandler`/`AllowedKeys`
  (`constants.js:6`) — that whitelist and the `addKey`/`removeKey` plumbing exist for
  continuously-held MOVEMENT keys, not one-shot UI actions, and touching it would
  affect `TouchInputSystem` parity concerns that don't apply here. A dedicated
  `window.addEventListener('keydown', ...)` in `main.js` (same file, same pattern as
  the `resize`/`orientationchange` listeners already there) is simpler and fully
  isolated to this feature.

**Definition of Done:**

- [x] Restart button is `hidden` on page load, becomes visible when `EVENT_TIMER_TIMEUP` fires
- [x] Clicking the button hides it again and calls `game.reset()`
- [x] Pressing 'r' or 'R' while the button is visible does the same; pressing it while hidden does nothing
- [x] TS-001 and TS-002 pass end-to-end in the browser
- [x] Verify: `npm test` (full suite green) + browser E2E per TS-001/TS-002
