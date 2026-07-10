# Extract GameLoop Class Implementation Plan

Created: 2026-07-10
Author: smarcet@gmail.com
Agent: Claude Code
Status: VERIFIED
Approved: Yes
Iterations: 0
Worktree: No
Type: Feature

## Summary

**Goal:** Extract the requestAnimationFrame driving loop (deltaTime computation +
`game.update`/`game.draw` calls) out of `src/main.js` into a dedicated `GameLoop`
class, so the loop lifecycle is encapsulated and `Game` remains a pure subsystem
orchestrator with no responsibility for driving frames.

## Approach

**Chosen:** New `src/GameLoop.js` class that receives the `game` object and an
injectable `window` (mirroring `E2ETestHarness`'s constructor pattern), exposing
`start()` / `stop()`. `main.js` instantiates it and calls `start()`; `beforeunload`
calls `loop.stop()` before `game.destroy()`.
**Why:** Matches the existing dependency-injection convention (`E2ETestHarness`
takes `game` + `options.window`), keeps `Game` untouched (it already exposes
`update(dt)`/`draw()`), and adds proper loop teardown that today's fire-and-forget
`requestAnimationFrame` lacks — at the cost of one new file + registration in the
globals/exports plumbing.

## Context for Implementer

The project runs on browser globals (no ES modules): every class file ends with a
`module.exports` guard, and every class is registered in `index.js` (require +
`global.*` assignment + export-list entry) so Jest tests can `require('../index.js')`.
`GameLoop` must follow this exact convention or its test import fails. The canonical
analog for BOTH the class shape (injectable `window`) and the test shape (fake `game`
with `jest.fn()`, injected `window`) is `src/E2ETestHarness.js` +
`__tests__/e2e-test-harness.test.js` — follow them.

Current loop to extract, `src/main.js:49-56` + `:69`:

```js
let lastTime = 0
function animationLoop(timestamp){
  const deltaTime = timestamp - lastTime;
  lastTime = timestamp;
  game.update(deltaTime);
  game.draw();
  requestAnimationFrame(animationLoop);
}
...
animationLoop(0);
```

Behavior to preserve exactly: first frame is `animationLoop(0)` → `deltaTime = 0` on
frame 1; `update` is called before `draw`; the loop re-arms every frame.

`src/main.js:42-47` assigns `window.requestAnimFrame` (a polyfill with a 5000ms
setTimeout fallback) that is **never read anywhere** (grep of `src/` + `index.html`
confirms only the two assignments, no usages) — it is pre-existing dead code sitting
inside the block being replaced. It is removed as part of this extraction (see Task 2
Key Decisions); `GameLoop` carries its own raf fallback internally.

## Assumptions

- `Game` needs no changes — it already exposes `update(dt)`, `draw()`, `destroy()`,
  and `setPaused()`; pause is handled inside `Game.update` (`Game.js:81`), not in the
  loop. Tasks 1–2 depend on this.

## E2E Test Scenarios

### TS-001: Game renders and animates after loop extraction
**Priority:** Critical
**Preconditions:** Dev server running (`python3 -m http.server 8081`), fresh page load of `http://localhost:8081/index.html`
**Mapped Tasks:** Task 1, Task 2

| Step | Action | Expected Result |
|------|--------|-----------------|
| 1 | Navigate to `http://localhost:8081/index.html` | Canvas renders; fisherman/boat + parallax background visible |
| 2 | Observe for ~3 seconds without input | Fish/objects drift across the water, bubbles rise, countdown timer decreases — the frame loop is driving updates |
| 3 | Read browser console | No errors (in particular no `game.update is not a function` / `requestAnimationFrame` reference errors) |

## E2E Results

| Scenario | Priority | Result | Fix Attempts | Notes |
|----------|----------|--------|--------------|-------|
| TS-001   | Critical | PASS   | 0            | Verified via Claude Code Chrome: canvas renders (boat/fisherman/parallax layers), countdown timer decreases (83→66 across ~3s), fish/bubbles animate and drift, hook renders on cast, zero console errors across the session. |

## Progress Tracking

- [x] Task 1: Create GameLoop class + register in index.js + unit test
- [x] Task 2: Wire GameLoop into index.html and refactor main.js
- [x] Task 3: ADR-0041 documenting the GameLoop extraction

## Implementation Tasks

### Task 1: Create GameLoop class, register it, and unit-test it

**Objective:** Create `src/GameLoop.js` encapsulating the animation loop: constructor
takes `(game, options)` with an injectable `options.window`; `start()` resets
`lastTime` and drives the first tick with timestamp 0; `stop()` halts the loop and
cancels any pending frame; the internal tick computes `deltaTime`, calls
`game.update(deltaTime)` then `game.draw()`, and re-arms. `start()` is called exactly
once from `main.js` (mirrors current `animationLoop(0)` usage) — no idempotency
guard against a double `start()` call; that is speculative scope not exercised by any
caller. Register in `index.js` and cover it with a unit test. Verified by TS-001.

**Files:**

- Create: `src/GameLoop.js`
- Modify: `index.js`
- Test: `__tests__/game-loop.test.js`

**Key Decisions / Notes:**

- Mirror `src/E2ETestHarness.js:4-8` for the constructor/window-injection shape:
  `this._window = options.window || (typeof window !== 'undefined' ? window : null)`.
- raf fallback (for injected windows without `requestAnimationFrame`): use
  `win.requestAnimationFrame.bind(win)` when present, else
  `(cb) => win.setTimeout(() => cb(...), 16)` — same fallback idea already in
  `E2ETestHarness.js:33-35`. Store the frame handle so `stop()` can call
  `win.cancelAnimationFrame(handle)` when available.
- Preserve exact ordering: `update(dt)` BEFORE `draw()`, re-arm AFTER. `start()` must
  invoke the internal tick **synchronously** with timestamp `0` (matching
  `animationLoop(0)` in current code) — do NOT schedule the first tick through the
  injected raf, whose first callback timestamp would not be `0`. Only the RE-ARM
  after frame 1 goes through the injected `requestAnimationFrame`.
- `GameLoop` binds to the *injected window's* `requestAnimationFrame`
  (`win.requestAnimationFrame.bind(win)`), not the bare global. In the browser these
  are the same function, so behavior is unchanged from today's loop (which called the
  bare global `requestAnimationFrame` at `main.js:55`) — this only matters for
  test-injected windows, where the `setTimeout` fallback applies instead.
- End file with the standard `if (typeof module !== 'undefined' && module.exports) { module.exports = { GameLoop }; }` guard.
- `index.js`: add `const { GameLoop } = require('./src/GameLoop'); global.GameLoop = GameLoop;` near the `E2ETestHarness` line (`index.js:13`) and add `GameLoop` to the `module.exports` list (`index.js:52`).
- Test (`require('../index.js')`, fake `game = { update: jest.fn(), draw: jest.fn() }`,
  fake window with a manually-driven `requestAnimationFrame` queue): assert (a)
  calling `start()` calls `update` with `0` then `draw` SYNCHRONOUSLY (before the raf
  queue is drained); (b) draining one queued frame at timestamp 16 passes the correct
  `deltaTime` (16) to `update`; (c) `update` is called before `draw` each frame; (d)
  after `stop()`, draining the queue triggers no further `update`/`draw`. One unit
  test class only — no functional test (pure logic, fully driveable via the injected
  window).

**Definition of Done:**

- [ ] `new GameLoop(game, { window }).start()` synchronously drives `game.update(0)` then `game.draw()`, then re-arms via the injected window's raf for subsequent frames
- [ ] `stop()` prevents any further `update`/`draw` when the raf queue is drained
- [ ] `GameLoop` is importable via `require('../index.js')`
- [ ] Verify: `npx jest __tests__/game-loop.test.js`

### Task 2: Wire GameLoop into the browser and refactor main.js

**Objective:** Load `GameLoop.js` in `index.html` and replace the inline
`animationLoop` in `main.js` with a `GameLoop` instance: construct it after the game
is created, call `start()` in place of `animationLoop(0)`, and call `loop.stop()` in
the `beforeunload` handler before `game.destroy()`. Remove the now-superseded dead
`window.requestAnimFrame` code. Verified by TS-001.

**Files:**

- Modify: `index.html`
- Modify: `src/main.js`

**Key Decisions / Notes:**

- `index.html`: add `<script src="src/GameLoop.js?v=1"></script>` BEFORE `main.js`
  (`index.html:63`) and after `Game.js` (`index.html:62`) — script load order matters
  for browser globals.
- `main.js`: replace the loop block (`main.js:49-56`) and the `animationLoop(0)` call
  (`main.js:69`) with `const loop = new GameLoop(game, { window });` and `loop.start();`.
- Remove the dead `window.requestAnimFrame` assignment (`main.js:42-47`) and the
  commented-out duplicate (`main.js:24-32`) — both are pre-existing dead code in the
  replaced block, confirmed unreferenced anywhere in `src/`/`index.html`. `GameLoop`'s
  internal fallback replaces any need for it.
- Add `loop.stop();` inside the existing `beforeunload` listener (`main.js:62-68`),
  before `game.destroy()`.
- Do NOT touch `disableAntiAliasing`, the resize/orientation listeners, `MobileSystem`,
  or `E2ETestHarness` wiring — out of scope.
- Before wiring, confirm `Game` exposes `update(dt)`, `draw()`, and `destroy()` with
  those exact names (`src/Game.js:79`, `:139`, `:177`) — the extracted loop calls them
  unconditionally, same as today's `main.js`.

**Definition of Done:**

- [ ] `main.js` contains no inline `animationLoop`/`lastTime` and no `requestAnimFrame` code; it constructs a `GameLoop` and calls `start()`
- [ ] `beforeunload` calls `loop.stop()` before `game.destroy()`
- [ ] TS-001 passes: page loads at `http://localhost:8081/index.html`, game animates, console error-free
- [ ] Verify: `npm test` (full suite green) + browser E2E per TS-001

### Task 3: ADR-0041 documenting the GameLoop extraction

**Objective:** Record the architectural decision to split the driving loop out of
`main.js` into a `GameLoop` class, following the project's ADR convention.

**Files:**

- Create: `docs/adr/0041-gameloop-class-extraction.md`

**Key Decisions / Notes:**

- Next sequential number is 0041 (highest existing is `0040-squid-fast-weak-catchable-fish.md`).
- Follow the structure of a recent ADR (e.g. `docs/adr/0037-lightweight-fish-school-spawning.md`): context (loop was inline in `main.js`, `Game` conflated orchestration with driving), decision (dedicated `GameLoop` with `start`/`stop`, injectable window), alternatives considered (minimal start-only extraction; generic update/draw callbacks — rejected as YAGNI), consequences (testable loop, proper teardown, one extra file + registration).
- `Trivial:` docs-only change, no production code, no test needed.

**Definition of Done:**

- [ ] `docs/adr/0041-gameloop-class-extraction.md` exists and documents context, decision, alternatives, and consequences
- [ ] Verify: file present and internally consistent with the implemented `GameLoop` API
