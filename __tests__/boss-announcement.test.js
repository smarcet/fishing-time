'use strict';

const { BossAnnouncement, Lobster, Tuna } = require('../index.js');
const {
  BOSS_ENEMY_TYPES, BOSS_ANNOUNCE_FRAMES, BOSS_ANNOUNCE_FADE_IN, BOSS_ANNOUNCE_FADE_OUT,
  ENEMY_TYPE_LOBSTER, ENEMY_TYPE_TUNA, EVENT_BOSS_APPEARED,
} = require('../src/constants');

function fakeEnemy(Cls, { x = 100, y = 500, w = 188, h = 89, trafficType } = {}) {
  const e = Object.create(Cls.prototype);
  e._position = new Point(x, y);
  e._size = new Size(h, w);
  e._trafficType = trafficType;
  return e;
}

function mockCtx() {
  const grad = { addColorStop: jest.fn() };
  return {
    grad,
    save: jest.fn(), restore: jest.fn(),
    fillRect: jest.fn(), fillText: jest.fn(), strokeText: jest.fn(),
    createRadialGradient: jest.fn(() => grad),
    measureText: jest.fn(t => ({ width: t.length * 10 })),
    font: '', textAlign: '', textBaseline: '', lineWidth: 0,
    strokeStyle: '', fillStyle: '', globalAlpha: 1, shadowBlur: 0, shadowColor: '',
  };
}

const BOSS_BANNER_DEFAULT_PX = 48;
const run = (a, frames) => { for (let i = 0; i < frames; i++) a.update(); };

describe('BossAnnouncement timeline', () => {
  test('the lobster is the configured boss', () => {
    expect(BOSS_ENEMY_TYPES).toEqual([ENEMY_TYPE_LOBSTER]);
  });

  test('inactive until started', () => {
    const a = new BossAnnouncement();
    expect(a.isActive()).toBe(false);
    expect(a.getIntensity()).toBe(0);
  });

  test('fades in, holds at 1, fades out, then ends', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster));
    expect(a.getIntensity()).toBe(0);
    run(a, BOSS_ANNOUNCE_FADE_IN);
    expect(a.getIntensity()).toBe(1);
    run(a, BOSS_ANNOUNCE_FRAMES - BOSS_ANNOUNCE_FADE_IN - BOSS_ANNOUNCE_FADE_OUT);
    expect(a.getIntensity()).toBe(1);
    run(a, BOSS_ANNOUNCE_FADE_OUT / 2);
    expect(a.getIntensity()).toBeCloseTo(0.5);
    run(a, BOSS_ANNOUNCE_FADE_OUT / 2);
    expect(a.isActive()).toBe(false);
    expect(a.getIntensity()).toBe(0);
  });

  test('a second boss restarts the timeline', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster));
    run(a, BOSS_ANNOUNCE_FRAMES - 5);
    a.start(fakeEnemy(Lobster));
    run(a, 10);
    expect(a.isActive()).toBe(true);
  });

  test('subtitle shows the boss value from FISH_SCORE_MAP', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster));
    expect(a._subtitle).toContain(`+${FISH_SCORE_MAP.Lobster}`);
  });
});

describe('BossAnnouncement spotlight', () => {
  test('follows the boss centre', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster, { x: 300, y: 500, w: 200, h: 100 }));
    const s = a.getSpotlight(1280, 720);
    expect(s.x).toBe(400);
    expect(s.y).toBe(550);
    expect(s.r).toBeGreaterThan(200);
  });

  test('is clamped to the canvas while the boss is still off-screen', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster, { x: -500, y: 500 }));
    expect(a.getSpotlight(1280, 720).x).toBe(0);
    a.start(fakeEnemy(Lobster, { x: 2000, y: 500 }));
    expect(a.getSpotlight(1280, 720).x).toBe(1280);
  });

  test('draws nothing when inactive', () => {
    const a = new BossAnnouncement();
    const ctx = mockCtx();
    a.drawWorldOverlay(ctx, 1280, 720);
    a.drawBanner(ctx, 1280, 720);
    expect(ctx.fillRect).not.toHaveBeenCalled();
    expect(ctx.fillText).not.toHaveBeenCalled();
  });

  test('dims the whole canvas with a clear centre over the boss', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster));
    run(a, BOSS_ANNOUNCE_FADE_IN);
    const ctx = mockCtx();
    a.drawWorldOverlay(ctx, 1280, 720);
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 1280, 720);
    expect(ctx.grad.addColorStop).toHaveBeenCalledWith(0, expect.stringMatching(/,0\)$/));
  });
});

describe('BossAnnouncement banner', () => {
  test('shows title and subtitle', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster));
    run(a, BOSS_ANNOUNCE_FADE_IN);
    const ctx = mockCtx();
    a.drawBanner(ctx, 1280, 720);
    const texts = ctx.fillText.mock.calls.map(c => c[0]);
    expect(texts[0]).toBe(BOSS_ANNOUNCE_TITLE);
    expect(texts[1]).toContain(`+${FISH_SCORE_MAP.Lobster}`);
  });

  test('shrinks the title to fit narrow screens', () => {
    const a = new BossAnnouncement();
    a.start(fakeEnemy(Lobster));
    run(a, BOSS_ANNOUNCE_FADE_IN);
    const ctx = mockCtx();
    a.drawBanner(ctx, 200, 400);
    // The last font set is the subtitle's, capped at 60% of the shrunk title,
    // so it must be well under the 48px default title size.
    expect(ctx.fillText).toHaveBeenCalled();
    expect(parseInt(String(ctx.font).match(/(\d+)px/)[1], 10)).toBeLessThan(BOSS_BANNER_DEFAULT_PX);
  });
});

describe('Game boss detection', () => {
  const { Game } = require('../src/Game');

  test('dispatches EVENT_BOSS_APPEARED only for boss species', () => {
    const savedDoc = global.document;
    global.document = { dispatchEvent: jest.fn() };
    try {
      const game = Object.create(Game.prototype);
      const lobster = fakeEnemy(Lobster, { trafficType: ENEMY_TYPE_LOBSTER });
      const tuna = fakeEnemy(Tuna, { trafficType: ENEMY_TYPE_TUNA });
      game._announceBosses([tuna, lobster]);
      expect(global.document.dispatchEvent).toHaveBeenCalledTimes(1);
      const evt = global.document.dispatchEvent.mock.calls[0][0];
      expect(evt.type).toBe(EVENT_BOSS_APPEARED);
      expect(evt.detail.enemy).toBe(lobster);
    } finally {
      global.document = savedDoc;
    }
  });
});
