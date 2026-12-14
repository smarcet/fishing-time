'use strict';

require('../index.js');
const { Game } = require('../src/Game');
const { GameLoop } = require('../src/GameLoop');

function makeGame({ waiting = false } = {}) {
  const game = Object.create(Game.prototype);
  game._size = new Size(720, 1280);
  game._paused = false;
  game._waitingToStart = waiting;
  game._suspended = false;
  game._gameResult = null;
  game._timerSystem = { update: jest.fn() };
  game._scoreSystem = { update: jest.fn() };
  game._reelPowerBar = { update: jest.fn() };
  game._layers = [];
  game._bubbles = [{ isLive: () => true, update: jest.fn(), getPosition: () => new Point(0, 600), startDying: jest.fn() }];
  game._enemies = [];
  game._fishSpawner = { update: jest.fn(() => []) };
  const hook = { _castRequested: false, _reelTapCount: 0, isCasting: () => false };
  game._player = { update: jest.fn(), getHook: () => hook, getPosition: () => new Point(0, 0), getSize: () => new Size(10, 10) };
  return { game, hook };
}

describe('title screen gate (ADR-0052)', () => {
  test('nothing advances (timer included) until start()', () => {
    const { game } = makeGame({ waiting: true });
    game.update(16);
    expect(game.isWaitingToStart()).toBe(true);
    expect(game._timerSystem.update).not.toHaveBeenCalled();
    expect(game._player.update).not.toHaveBeenCalled();
    game.start();
    game.update(16);
    expect(game._timerSystem.update).toHaveBeenCalledWith(16);
  });

  test('the Space that starts the game does not also cast', () => {
    const { game, hook } = makeGame({ waiting: true });
    hook._castRequested = true;   // KeyboardInputSystem saw the same Space
    hook._reelTapCount = 2;
    game.start();
    expect(hook._castRequested).toBe(false);
    expect(hook._reelTapCount).toBe(0);
    // The keyboard handler for that same Space runs after start(): still dropped.
    hook._castRequested = true;
    game.update(16);
    expect(hook._castRequested).toBe(false);
    // Later presses are real casts again.
    hook._castRequested = true;
    game.update(16);
    expect(hook._castRequested).toBe(true);
  });

  test('waitForStart defaults to off (tests, E2E)', () => {
    const { game } = makeGame();
    game.update(16);
    expect(game._timerSystem.update).toHaveBeenCalled();
  });

  test('the mobile orientation pause cannot start the round', () => {
    const { game } = makeGame({ waiting: true });
    game.setPaused(true);
    game.setPaused(false);   // phone rotated back to landscape
    game.update(16);
    expect(game._timerSystem.update).not.toHaveBeenCalled();
  });
});

describe('tab-hidden suspend (ADR-0052)', () => {
  test('suspended rounds do not advance; resuming clears stray input', () => {
    const { game, hook } = makeGame();
    game.setSuspended(true);
    game.update(16);
    expect(game.isSuspended()).toBe(true);
    expect(game._timerSystem.update).not.toHaveBeenCalled();
    hook._castRequested = true;
    game.setSuspended(false);
    expect(hook._castRequested).toBe(false);
    game.update(16);
    expect(game._timerSystem.update).toHaveBeenCalledTimes(1);
  });

  test('isRoundOver reflects the result', () => {
    const { game } = makeGame();
    expect(game.isRoundOver()).toBe(false);
    game._gameResult = 'win';
    expect(game.isRoundOver()).toBe(true);
  });
});

describe('GameLoop delta clamp (ADR-0052)', () => {
  function makeWindow() {
    const queue = [];
    return { queue, requestAnimationFrame: cb => { queue.push(cb); return queue.length; }, cancelAnimationFrame: () => {} };
  }
  const drain = (win, t) => win.queue.splice(0).forEach(cb => cb(t));

  test('a long gap (hidden tab) is clamped to one short step', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeWindow();
    const loop = new GameLoop(game, { window: win });
    loop.start();
    drain(win, 16);
    drain(win, 60000);   // came back after a minute
    expect(game.update).toHaveBeenNthCalledWith(3, 100);
  });

  test('normal frames are untouched and time never goes backwards', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeWindow();
    const loop = new GameLoop(game, { window: win });
    loop.start();
    drain(win, 16);
    drain(win, 10);
    expect(game.update).toHaveBeenNthCalledWith(2, 16);
    expect(game.update).toHaveBeenNthCalledWith(3, 0);
  });
});
