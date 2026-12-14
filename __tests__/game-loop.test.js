'use strict';

const { GameLoop } = require('../index.js');

function makeWindow() {
  const queue = [];
  return {
    queue,
    requestAnimationFrame: (cb) => {
      queue.push(cb);
      return queue.length;
    },
    cancelAnimationFrame: (handle) => {
      queue[handle - 1] = null;
    },
  };
}

function drain(win, timestamp) {
  const callbacks = win.queue.splice(0, win.queue.length);
  callbacks.forEach((cb) => { if (cb) cb(timestamp); });
}

function makeFallbackWindow() {
  const timers = [];
  let nextId = 1;
  return {
    timers,
    setTimeout: (cb) => {
      const id = nextId++;
      timers.push({ id, cb });
      return id;
    },
    clearTimeout: (id) => {
      const index = timers.findIndex((timer) => timer.id === id);
      if (index !== -1) timers.splice(index, 1);
    },
  };
}

function drainTimers(win) {
  const pending = win.timers.splice(0, win.timers.length);
  pending.forEach((timer) => timer.cb());
}

describe('GameLoop', () => {
  test('start() synchronously drives update(0) then draw(), then re-arms via the injected window', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeWindow();
    const loop = new GameLoop(game, { window: win });

    loop.start();

    expect(game.update).toHaveBeenCalledTimes(1);
    expect(game.update).toHaveBeenCalledWith(0);
    expect(game.draw).toHaveBeenCalledTimes(1);
    expect(game.update.mock.invocationCallOrder[0]).toBeLessThan(game.draw.mock.invocationCallOrder[0]);
    expect(win.queue.length).toBe(1);
  });

  test('draining a queued frame passes the correct deltaTime and calls update before draw', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeWindow();
    const loop = new GameLoop(game, { window: win });
    loop.start();

    drain(win, 16);

    expect(game.update).toHaveBeenNthCalledWith(2, 16);
    expect(game.draw).toHaveBeenCalledTimes(2);
    expect(game.update.mock.invocationCallOrder[1]).toBeLessThan(game.draw.mock.invocationCallOrder[1]);
  });

  test('stop() prevents further update/draw once the raf queue is drained', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeWindow();
    const loop = new GameLoop(game, { window: win });
    loop.start();

    loop.stop();
    drain(win, 32);

    expect(game.update).toHaveBeenCalledTimes(1);
    expect(game.draw).toHaveBeenCalledTimes(1);
  });

  test('falls back to setTimeout with a relative deltaTime when requestAnimationFrame is unavailable', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeFallbackWindow();
    const loop = new GameLoop(game, { window: win });
    loop.start();

    drainTimers(win);

    expect(game.update).toHaveBeenNthCalledWith(2, 16);
    expect(game.draw).toHaveBeenCalledTimes(2);
  });

  test('stop() cancels a pending fallback setTimeout frame', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeFallbackWindow();
    const loop = new GameLoop(game, { window: win });
    loop.start();

    loop.stop();
    drainTimers(win);

    expect(game.update).toHaveBeenCalledTimes(1);
    expect(game.draw).toHaveBeenCalledTimes(1);
  });

  test('stop() called synchronously from within update() prevents the next frame from being scheduled', () => {
    const win = makeWindow();
    let loop;
    const game = {
      update: jest.fn((dt) => { if (dt > 0) loop.stop(); }),
      draw: jest.fn(),
    };
    loop = new GameLoop(game, { window: win });
    loop.start();

    drain(win, 16);
    drain(win, 32);

    expect(game.update).toHaveBeenCalledTimes(2);
    expect(game.draw).toHaveBeenCalledTimes(2);
  });

  test('a slow page load is not billed to the first frame (ADR-0051)', () => {
    const game = { update: jest.fn(), draw: jest.fn() };
    const win = makeWindow();
    win.performance = { now: () => 12000 };   // page took 12 s to load
    const loop = new GameLoop(game, { window: win });
    loop.start();

    drain(win, 12016);

    expect(game.update).toHaveBeenNthCalledWith(1, 0);
    expect(game.update).toHaveBeenNthCalledWith(2, 16);
  });
});
