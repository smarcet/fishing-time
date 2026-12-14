'use strict';

const { CoinBurst } = require('../index.js');

const scoreMap = { Small: 25, Edge: 100, Tuna: 250, Boss: 1200, Huge: 99999, Shoe: -5 };
const make = (opts = {}) => new CoinBurst({ scoreMap, image: {}, rng: () => 0.5, ...opts });

function mockCtx() {
  return { save: jest.fn(), restore: jest.fn(), drawImage: jest.fn(), globalAlpha: 1 };
}

describe('CoinBurst counts', () => {
  test('no coins for small fish, trash or unknown types', () => {
    const cb = make();
    expect(cb.coinsFor('Small')).toBe(0);
    expect(cb.coinsFor('Shoe')).toBe(0);
    expect(cb.coinsFor('Nope')).toBe(0);
  });

  test('more coins for more valuable fish, capped', () => {
    const cb = make();
    expect(cb.coinsFor('Edge')).toBe(2);
    expect(cb.coinsFor('Tuna')).toBe(5);
    expect(cb.coinsFor('Boss')).toBe(24);
    expect(cb.coinsFor('Huge')).toBe(24);
  });

  test('with the real score map the Lobster rains the most coins', () => {
    const cb = new CoinBurst({ image: {} });
    expect(cb.coinsFor('Lobster')).toBeGreaterThan(cb.coinsFor('Shark'));
    expect(cb.coinsFor('ClownFish')).toBe(0);
    cb.destroy();
  });
});

describe('CoinBurst motion', () => {
  test('coins start at the landing point and fly upward first', () => {
    const cb = make();
    cb.burst('Tuna', 300, 200);
    expect(cb.getCount()).toBe(5);
    const c = cb._coins[0];
    expect(c.x).toBe(300);
    expect(c.y).toBe(200);
    expect(c.vy).toBeLessThan(0);
  });

  test('gravity pulls them down and they expire', () => {
    const cb = make();
    cb.burst('Tuna', 300, 200);
    const vy0 = cb._coins[0].vy;
    cb.update();
    expect(cb._coins[0].vy).toBeGreaterThan(vy0);
    for (let i = 0; i < 200; i++) cb.update();
    expect(cb.getCount()).toBe(0);
  });
});

describe('CoinBurst drawing', () => {
  test('draws one sprite per coin', () => {
    const cb = make();
    cb.burst('Tuna', 300, 200);
    const ctx = mockCtx();
    cb.draw(ctx);
    expect(ctx.drawImage).toHaveBeenCalledTimes(5);
  });

  test('draws nothing without coins or without the sprite', () => {
    const ctx = mockCtx();
    make().draw(ctx);
    const noImg = make({ image: null });
    noImg.burst('Tuna', 0, 0);
    noImg.draw(ctx);
    expect(ctx.drawImage).not.toHaveBeenCalled();
  });
});

describe('CoinBurst events', () => {
  test('bursts on EVENT_ENEMY_CAPTURED at the event position, stops after destroy()', () => {
    const saved = global.document;
    const listeners = {};
    global.document = {
      addEventListener: jest.fn((t, f) => { listeners[t] = f; }),
      removeEventListener: jest.fn((t, f) => { if (listeners[t] === f) delete listeners[t]; }),
      getElementById: jest.fn(() => ({})),
    };
    try {
      const cb = new CoinBurst({ scoreMap, rng: () => 0.5 });
      listeners[EVENT_ENEMY_CAPTURED]({ detail: { enemyType: 'Tuna', x: 10, y: 20 } });
      expect(cb.getCount()).toBe(5);
      expect(cb._coins[0].x).toBe(10);
      cb.destroy();
      expect(listeners[EVENT_ENEMY_CAPTURED]).toBeUndefined();
    } finally {
      global.document = saved;
    }
  });
});
