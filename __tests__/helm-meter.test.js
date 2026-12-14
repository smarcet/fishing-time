'use strict';

const { HelmMeter, TimerSystem } = require('../index.js');
const { HELM_SLOTS, HELM_MIN_SCORE, HELM_BONUS_SECONDS, EVENT_HELM_COMPLETED, EVENT_TIME_BONUS } = require('../src/constants');

const scoreMap = { Small: 25, Edge: 100, Big: 300, Shoe: -5 };

function withDocument(fn) {
  const saved = global.document;
  const listeners = {};
  const dispatched = [];
  global.document = {
    addEventListener: jest.fn((t, f) => { (listeners[t] = listeners[t] || []).push(f); }),
    removeEventListener: jest.fn((t, f) => { listeners[t] = (listeners[t] || []).filter(x => x !== f); }),
    dispatchEvent: jest.fn(e => { dispatched.push(e); (listeners[e.type] || []).forEach(f => f(e)); }),
    getElementById: jest.fn(() => null),
  };
  try { return fn({ listeners, dispatched }); } finally { global.document = saved; }
}

function mockCtx() {
  return {
    save: jest.fn(), restore: jest.fn(), translate: jest.fn(), rotate: jest.fn(),
    drawImage: jest.fn(), beginPath: jest.fn(), arc: jest.fn(), fill: jest.fn(), stroke: jest.fn(),
    fillStyle: '', strokeStyle: '', lineWidth: 0, shadowBlur: 0, shadowColor: '',
  };
}

describe('HelmMeter config', () => {
  test('sane defaults', () => {
    expect(HELM_SLOTS).toBeGreaterThan(1);
    expect(HELM_MIN_SCORE).toBeGreaterThan(0);
    expect(HELM_BONUS_SECONDS).toBeGreaterThan(0);
  });

  test('octopus (100) counts, puffer fish (25) does not', () => {
    const m = new HelmMeter({ image: null });
    expect(m.counts('Octopus')).toBe(true);
    expect(m.counts('PufferFish')).toBe(false);
    m.destroy();
  });
});

describe('HelmMeter progress', () => {
  test('only catches at or above the threshold light a slot', () => {
    withDocument(() => {
      const m = new HelmMeter({ scoreMap, minScore: 100, slots: 4, image: null });
      m.onCapture('Small');
      m.onCapture('Shoe');
      m.onCapture('Unknown');
      expect(m.getFilled()).toBe(0);
      m.onCapture('Edge');
      m.onCapture('Big');
      expect(m.getFilled()).toBe(2);
    });
  });

  test('filling the last slot fires EVENT_HELM_COMPLETED once and empties the meter', () => {
    withDocument(({ dispatched }) => {
      const m = new HelmMeter({ scoreMap, minScore: 100, slots: 3, bonusSeconds: 15, image: null });
      m.onCapture('Big');
      m.onCapture('Big');
      expect(dispatched.filter(e => e.type === EVENT_HELM_COMPLETED)).toHaveLength(0);
      m.onCapture('Big');
      const done = dispatched.filter(e => e.type === EVENT_HELM_COMPLETED);
      expect(done).toHaveLength(1);
      expect(done[0].detail.seconds).toBe(15);
      expect(m.getFilled()).toBe(0);
      expect(m.getCompletions()).toBe(1);
    });
  });

  test('keeps counting into the next cycle', () => {
    withDocument(() => {
      const m = new HelmMeter({ scoreMap, minScore: 100, slots: 2, image: null });
      ['Big', 'Big', 'Big'].forEach(t => m.onCapture(t));
      expect(m.getCompletions()).toBe(1);
      expect(m.getFilled()).toBe(1);
    });
  });

  test('listens to real capture events and stops after destroy()', () => {
    withDocument(({ listeners }) => {
      const m = new HelmMeter({ scoreMap, minScore: 100, slots: 4, image: null });
      listeners[EVENT_ENEMY_CAPTURED].forEach(f => f({ detail: { enemyType: 'Big' } }));
      expect(m.getFilled()).toBe(1);
      m.destroy();
      expect(listeners[EVENT_ENEMY_CAPTURED]).toHaveLength(0);
    });
  });
});

describe('HelmMeter drawing', () => {
  test('slots sit on a circle, first one at the top', () => {
    const m = new HelmMeter({ slots: 4, image: null });
    const p = m.getSlotPositions(0, 0, 100);
    expect(p).toHaveLength(4);
    expect(p[0].x).toBeCloseTo(0);
    expect(p[0].y).toBeLessThan(0);
    p.forEach(q => expect(Math.hypot(q.x, q.y)).toBeCloseTo(98));
  });

  test('draws the wheel sprite and one arc per slot, no rotation when idle', () => {
    const img = {};
    const m = new HelmMeter({ slots: 4, image: img });
    const ctx = mockCtx();
    m.draw(ctx, 1280);
    expect(ctx.drawImage).toHaveBeenCalledWith(img, expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number));
    expect(ctx.arc).toHaveBeenCalledTimes(4);
    expect(ctx.rotate).toHaveBeenCalledWith(0);
  });

  test('spins after completion and stops after the spin frames', () => {
    withDocument(() => {
      const m = new HelmMeter({ scoreMap, minScore: 100, slots: 1, image: null });
      m.onCapture('Big');
      m.update();
      const ctx = mockCtx();
      m.draw(ctx, 1280);
      expect(ctx.rotate.mock.calls[0][0]).toBeGreaterThan(0);
      for (let i = 0; i < 100; i++) m.update();
      const ctx2 = mockCtx();
      m.draw(ctx2, 1280);
      expect(ctx2.rotate).toHaveBeenCalledWith(0);
    });
  });
});

describe('TimerSystem helm bonus', () => {
  test('EVENT_HELM_COMPLETED adds time (capped) and announces EVENT_TIME_BONUS', () => {
    withDocument(({ listeners, dispatched }) => {
      const ts = new TimerSystem({}, new Size(720, 1280), 120);
      ts.update(30000);
      listeners[EVENT_HELM_COMPLETED].forEach(f => f({ detail: { seconds: 15, x: 5, y: 6 } }));
      expect(ts._timeMs).toBe(105000);
      const bonus = dispatched.find(e => e.type === EVENT_TIME_BONUS);
      expect(bonus.detail).toEqual({ seconds: 15, x: 5, y: 6 });
      dispatched.length = 0;
      listeners[EVENT_HELM_COMPLETED].forEach(f => f({ detail: { seconds: 60 } }));
      expect(ts._timeMs).toBe(120000);
      // Only the 15 s of headroom were gained, and that is what the popup says.
      expect(dispatched.find(e => e.type === EVENT_TIME_BONUS).detail.seconds).toBe(15);
      dispatched.length = 0;
      listeners[EVENT_HELM_COMPLETED].forEach(f => f({ detail: { seconds: 15 } }));
      expect(dispatched.find(e => e.type === EVENT_TIME_BONUS)).toBeUndefined();
      ts.destroy();
    });
  });
});

describe('HelmMeter placement', () => {
  test('sits in the top-left corner regardless of canvas width', () => {
    const m = new HelmMeter({ slots: 4, image: null });
    const a = mockCtx();
    m.draw(a, 1280);
    const b = mockCtx();
    m.draw(b, 640);
    const [x, y] = a.translate.mock.calls[0];
    expect(b.translate.mock.calls[0]).toEqual([x, y]);
    expect(x).toBeLessThan(120);
    expect(y).toBeLessThan(120);
  });
});

describe('HelmMeter minimum size', () => {
  test('never draws smaller than the readable minimum on tiny HUD scales', () => {
    const img = {};
    const m = new HelmMeter({ slots: 4, image: img });
    m.setScale(0.2);
    const ctx = mockCtx();
    m.draw(ctx, 844);
    const size = ctx.drawImage.mock.calls[0][3];      // drawn width = 2.5 r
    expect(size / 2.5).toBeGreaterThanOrEqual(26 - 1e-9);
  });
});

describe('HelmMeter fades when the boat is close', () => {
  const settle = (m) => { for (let i = 0; i < 120; i++) m.update(); };

  test('fully opaque with the boat far away', () => {
    const m = new HelmMeter({ image: null });
    m.setOccluder({ x: 600, y: -10, w: 404, h: 315 });
    settle(m);
    expect(m.getAlpha()).toBe(1);
  });

  test('the starting boat position (x=100) does not trigger the fade', () => {
    const m = new HelmMeter({ image: null });
    m.setOccluder({ x: 100, y: -10, w: 404.75, h: 315.6 });
    settle(m);
    expect(m.getAlpha()).toBe(1);
  });

  test('fades to semi-transparent when the boat reaches the corner, and back', () => {
    const m = new HelmMeter({ image: null });
    m.setOccluder({ x: 0, y: -10, w: 404, h: 315 });
    m.update();
    expect(m.getAlpha()).toBeLessThan(1);
    expect(m.getAlpha()).toBeGreaterThan(0.35);   // eases, no pop
    settle(m);
    expect(m.getAlpha()).toBeCloseTo(0.35);
    m.setOccluder({ x: 700, y: -10, w: 404, h: 315 });
    settle(m);
    expect(m.getAlpha()).toBe(1);
  });

  test('the faded alpha is applied when drawing', () => {
    const m = new HelmMeter({ image: {} });
    m.setOccluder({ x: 0, y: -10, w: 404, h: 315 });
    settle(m);
    const ctx = mockCtx();
    m.draw(ctx, 1280);
    expect(ctx.globalAlpha).toBeCloseTo(0.35);
  });

  test('Game feeds the player box to the meter every frame', () => {
    const { Game } = require('../src/Game');
    const game = Object.create(Game.prototype);
    game._size = new Size(720, 1280);
    game._paused = false;
    game._gameResult = null;
    game._timerSystem = { update: jest.fn() };
    game._scoreSystem = { update: jest.fn() };
    game._reelPowerBar = { update: jest.fn() };
    game._layers = [];
    game._bubbles = [{ isLive: () => true, update: jest.fn(), getPosition: () => new Point(0, 600), startDying: jest.fn() }];
    game._enemies = [];
    game._fishSpawner = { update: jest.fn(() => []) };
    game._helmMeter = { setOccluder: jest.fn(), update: jest.fn() };
    game._player = {
      update: jest.fn(),
      getPosition: () => new Point(10, -10),
      getSize: () => new Size(315, 404),
      getHook: () => ({ isCasting: () => false }),
    };
    game.update(16);
    expect(game._helmMeter.setOccluder).toHaveBeenCalledWith({ x: 10, y: -10, w: 404, h: 315 });
    expect(game._helmMeter.update).toHaveBeenCalled();
  });
});
