'use strict';

const { ImpactFeedback } = require('../index.js');
const { IMPACT_TIERS } = require('../src/constants');

const scoreMap = { Small: 25, Big: 300, Boss: 1200, Shoe: -5 };
const tiers = IMPACT_TIERS;
const make = (opts = {}) => new ImpactFeedback({ scoreMap, tiers, rng: () => 1, reducedMotion: false, ...opts });
const bossTier = tiers.find(t => t.minScore === 1000);
const bigTier = tiers.find(t => t.minScore === 300);

describe('ImpactFeedback tiers', () => {
  test('small fish and trash trigger nothing', () => {
    const fx = make();
    fx.trigger('Small');
    fx.trigger('Shoe');
    fx.trigger('Unknown');
    expect(fx.consumeHitStop()).toBe(false);
    fx.update();
    expect(fx.getShakeOffset()).toEqual({ x: 0, y: 0 });
  });

  test('picks the highest tier the base score reaches', () => {
    const fx = make();
    expect(fx.tierFor('Big')).toBe(bigTier);
    expect(fx.tierFor('Boss')).toBe(bossTier);
  });

  test('tiers are ordered highest first', () => {
    for (let i = 1; i < tiers.length; i++) {
      expect(tiers[i - 1].minScore).toBeGreaterThan(tiers[i].minScore);
    }
  });
});

describe('ImpactFeedback hit-stop', () => {
  test('freezes for exactly hitStopFrames frames', () => {
    const fx = make();
    fx.trigger('Big');
    let frozen = 0;
    while (fx.consumeHitStop()) frozen++;
    expect(frozen).toBe(bigTier.hitStopFrames);
  });

  test('a bigger impact extends a smaller one, never shortens it', () => {
    const fx = make();
    fx.trigger('Boss');
    fx.consumeHitStop();
    fx.trigger('Big');
    let frozen = 0;
    while (fx.consumeHitStop()) frozen++;
    expect(frozen).toBe(bossTier.hitStopFrames - 1);
  });
});

describe('ImpactFeedback shake', () => {
  test('offset starts at full amplitude and decays to zero', () => {
    const fx = make();
    fx.trigger('Big');
    fx.update();
    expect(fx.getShakeOffset().x).toBeCloseTo(bigTier.shakeAmplitude);
    for (let i = 0; i < bigTier.shakeFrames; i++) fx.update();
    expect(fx.getShakeOffset()).toEqual({ x: 0, y: 0 });
    expect(fx.getShakeAmplitude()).toBe(0);
  });

  test('offset never exceeds the tier amplitude', () => {
    const fx = make({ rng: Math.random });
    fx.trigger('Boss');
    for (let i = 0; i < bossTier.shakeFrames; i++) {
      fx.update();
      const { x, y } = fx.getShakeOffset();
      expect(Math.abs(x)).toBeLessThanOrEqual(bossTier.shakeAmplitude);
      expect(Math.abs(y)).toBeLessThanOrEqual(bossTier.shakeAmplitude);
    }
  });

  test('reduced motion keeps hit-stop but skips the shake', () => {
    const fx = make({ reducedMotion: true });
    fx.trigger('Boss');
    expect(fx.consumeHitStop()).toBe(true);
    fx.update();
    expect(fx.getShakeOffset()).toEqual({ x: 0, y: 0 });
    expect(fx.getShakeAmplitude()).toBe(0);
  });
});

describe('ImpactFeedback events', () => {
  test('reacts to EVENT_ENEMY_CAPTURED and stops after destroy()', () => {
    const savedDoc = global.document;
    const listeners = {};
    global.document = {
      addEventListener: jest.fn((type, fn) => { listeners[type] = fn; }),
      removeEventListener: jest.fn((type, fn) => { if (listeners[type] === fn) delete listeners[type]; }),
    };
    try {
      const fx = new ImpactFeedback({ reducedMotion: false });
      listeners[EVENT_ENEMY_CAPTURED]({ detail: { enemyType: 'Lobster' } });
      expect(fx.isHitStopped()).toBe(true);
      fx.destroy();
      expect(global.document.removeEventListener).toHaveBeenCalledWith(EVENT_ENEMY_CAPTURED, expect.any(Function));
      expect(listeners[EVENT_ENEMY_CAPTURED]).toBeUndefined();
    } finally {
      global.document = savedDoc;
    }
  });

  test('the Lobster gets the strongest tier with real config', () => {
    const fx = new ImpactFeedback({ reducedMotion: false });
    expect(fx.tierFor('Lobster')).toBe(IMPACT_TIERS[0]);
    fx.destroy();
  });
});

describe('Game integration (ADR-0045)', () => {
  const { Game } = require('../src/Game');

  function makeGame(fx) {
    const game = Object.create(Game.prototype);
    game._size = new Size(600, 800);
    game._paused = false;
    game._timerSystem = { update: jest.fn() };
    game._scoreSystem = { update: jest.fn() };
    game._gameResult = null;
    game._impactFeedback = fx;
    return game;
  }

  test('hit-stop frames skip the whole world update, timer included', () => {
    const fx = make();
    fx.trigger('Big');
    const game = makeGame(fx);
    for (let i = 0; i < bigTier.hitStopFrames; i++) game.update(16);
    expect(game._timerSystem.update).not.toHaveBeenCalled();
    expect(game._scoreSystem.update).not.toHaveBeenCalled();
  });

  test('shake transform overscans so edges never show', () => {
    const fx = make();
    fx.trigger('Boss');
    fx.update();
    const game = makeGame(fx);
    const calls = [];
    game._ctx = {
      translate: (x, y) => calls.push(['t', x, y]),
      scale: (x, y) => calls.push(['s', x, y]),
    };
    game._applyShakeTransform();
    const zoom = calls.find(c => c[0] === 's')[1];
    // Width 800, height 600: the scaled world must cover offset + edge on the short side.
    expect(zoom).toBeCloseTo(1 + (2 * bossTier.shakeAmplitude) / 600);
  });

  test('no transform when there is no shake', () => {
    const game = makeGame(make());
    game._ctx = { translate: jest.fn(), scale: jest.fn() };
    game._applyShakeTransform();
    expect(game._ctx.translate).not.toHaveBeenCalled();
  });
});
