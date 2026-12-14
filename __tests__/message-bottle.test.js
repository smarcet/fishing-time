'use strict';

const { MessageBottle, MessageBottleReward, Clock, ScoreSystem, TimerSystem, FishValueLabels } = require('../index.js');
const { EnemyFactory } = require('../src/EnemyFactory');
const {
  FISH_DEFINITIONS, FISH_SCORE_MAP, MESSAGE_BOTTLE_PRIZES, ENEMY_TYPE_MESSAGE_BOTTLE,
  EVENT_BONUS_POINTS, EVENT_BONUS_TIME, EVENT_TIME_BONUS, COMBO_CATCHES_PER_LEVEL,
} = require('../src/constants');

const def = FISH_DEFINITIONS.find(d => d.id === ENEMY_TYPE_MESSAGE_BOTTLE);

function withDocument(fn) {
  const saved = global.document;
  const listeners = {};
  const dispatched = [];
  global.document = {
    addEventListener: jest.fn((t, f) => { (listeners[t] = listeners[t] || []).push(f); }),
    removeEventListener: jest.fn((t, f) => { listeners[t] = (listeners[t] || []).filter(x => x !== f); }),
    dispatchEvent: jest.fn(e => { dispatched.push(e); (listeners[e.type] || []).forEach(f => f(e)); }),
    getElementById: jest.fn(() => ({})),
  };
  try { return fn({ listeners, dispatched }); } finally { global.document = saved; }
}

describe('MessageBottle definition', () => {
  test('is a 0-point mystery pickup with a single active copy', () => {
    expect(def).toBeDefined();
    expect(def.className).toBe('MessageBottle');
    expect(def.score).toBe(0);
    expect(def.mystery).toBe(true);
    expect(def.maxActive).toBe(1);
    expect(FISH_SCORE_MAP.MessageBottle).toBe(0);
  });

  test('floats like the Clock and is built by the factory', () => {
    expect(MessageBottle.prototype instanceof Clock).toBe(true);
    const game = { getSize: () => new Size(720, 1280) };
    const e = new EnemyFactory().createEnemy(ENEMY_TYPE_MESSAGE_BOTTLE, game, {});
    expect(e).toBeInstanceOf(MessageBottle);
    expect(e.constructor.name).toBe('MessageBottle');
  });
});

describe('MessageBottleReward', () => {
  const prizes = [
    { kind: 'points', amount: 300, weight: 2 },
    { kind: 'time', amount: 10, weight: 1 },
  ];

  test('picks prizes by weight', () => {
    expect(new MessageBottleReward({ prizes, rng: () => 0 }).pick().kind).toBe('points');
    expect(new MessageBottleReward({ prizes, rng: () => 0.66 }).pick().kind).toBe('points');
    expect(new MessageBottleReward({ prizes, rng: () => 0.67 }).pick().kind).toBe('time');
    expect(new MessageBottleReward({ prizes, rng: () => 0.9999 }).pick().kind).toBe('time');
  });

  test('real prize table is all positive', () => {
    expect(MESSAGE_BOTTLE_PRIZES.length).toBeGreaterThan(0);
    MESSAGE_BOTTLE_PRIZES.forEach(p => {
      expect(p.amount).toBeGreaterThan(0);
      expect(p.weight).toBeGreaterThan(0);
    });
  });

  test('only opens for message bottles, and dispatches the right event', () => {
    withDocument(({ listeners, dispatched }) => {
      const r = new MessageBottleReward({ prizes, rng: () => 0 });
      listeners[EVENT_ENEMY_CAPTURED].forEach(f => f({ detail: { enemyType: 'Tuna' } }));
      expect(dispatched).toHaveLength(0);
      listeners[EVENT_ENEMY_CAPTURED].forEach(f => f({ detail: { enemyType: 'MessageBottle', x: 5, y: 6 } }));
      expect(dispatched[0].type).toBe(EVENT_BONUS_POINTS);
      expect(dispatched[0].detail).toEqual({ points: 300, x: 5, y: 6, label: 'BOTTLE' });
      r.destroy();
      const t = new MessageBottleReward({ prizes, rng: () => 0.9 });
      t.open(1, 2);
      expect(dispatched[1].type).toBe(EVENT_BONUS_TIME);
      expect(dispatched[1].detail).toEqual({ seconds: 10, x: 1, y: 2 });
      t.destroy();
    });
  });
});

describe('ScoreSystem with the bottle', () => {
  const tuna = (ss) => ss._handleCapture({ detail: { enemyType: 'Tuna', x: 0, y: 0 } });

  test('catching the bottle is neutral: no points, no popup, combo untouched', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL; i++) tuna(ss);
    const score = ss.getScore();
    const popups = ss._animations.length;
    ss._handleCapture({ detail: { enemyType: 'MessageBottle', x: 0, y: 0 } });
    expect(ss.getScore()).toBe(score);
    expect(ss._animations.length).toBe(popups);
    expect(ss.getStreak()).toBe(COMBO_CATCHES_PER_LEVEL);
  });

  test('bonus points are flat (never multiplied) and keep the streak', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL * 3; i++) tuna(ss);
    const score = ss.getScore();
    ss._handleBonusPoints({ detail: { points: 300, x: 1, y: 2, label: 'BOTTLE' } });
    expect(ss.getScore()).toBe(score + 300);
    expect(ss.getStreak()).toBe(COMBO_CATCHES_PER_LEVEL * 3);
    expect(ss._animations[ss._animations.length - 1].text).toBe('BOTTLE +300');
  });
});

describe('TimerSystem with the bottle', () => {
  test('EVENT_BONUS_TIME adds time and announces it', () => {
    withDocument(({ listeners, dispatched }) => {
      const ts = new TimerSystem({}, new Size(720, 1280), 120);
      ts.update(40000);
      listeners[EVENT_BONUS_TIME].forEach(f => f({ detail: { seconds: 10, x: 3, y: 4 } }));
      expect(ts._timeMs).toBe(90000);
      expect(dispatched.find(e => e.type === EVENT_TIME_BONUS).detail).toEqual({ seconds: 10, x: 3, y: 4 });
      ts.destroy();
    });
  });
});

describe('FishValueLabels with the bottle', () => {
  test('shows "?" over the bottle', () => {
    const labels = new FishValueLabels();
    const e = Object.create(MessageBottle.prototype);
    e.isCaptured = () => false;
    expect(labels.labelFor(e)).toBe('?');
  });
});
