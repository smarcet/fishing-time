'use strict';

const { Net, NetPowerUp, PickupBubbles, Clock, ScoreSystem, FishValueLabels, SoundFx } = require('../index.js');
const { EnemyFactory } = require('../src/EnemyFactory');
const {
  FISH_DEFINITIONS, FISH_SCORE_MAP, ENEMY_TYPE_NET, NET_RADIUS, ENEMY_TYPE_LOBSTER, ENEMY_TYPE_TUNA,
} = require('../src/constants');

function fish(className, x, y, { w = 40, h = 20, traffic = ENEMY_TYPE_TUNA, captured = false } = {}) {
  const Cls = { [className]: class {} }[className];
  const e = Object.create(Cls.prototype);
  e._position = new Point(x, y);
  e._size = new Size(h, w);
  e._trafficType = traffic;
  e.isCaptured = () => captured;
  e.getPosition = () => e._position;
  e.getSize = () => e._size;
  return e;
}

function withDocument(fn) {
  const saved = global.document;
  const dispatched = [];
  global.document = {
    addEventListener: jest.fn(), removeEventListener: jest.fn(),
    dispatchEvent: e => dispatched.push(e), getElementById: () => null,
  };
  try { return fn(dispatched); } finally { global.document = saved; }
}

describe('Net pickup (ADR-0062)', () => {
  test('neutral pickup labelled NET, in a bubble, built by the factory', () => {
    const def = FISH_DEFINITIONS.find(d => d.id === ENEMY_TYPE_NET);
    expect(def).toMatchObject({ className: 'Net', score: 0, label: 'NET', bubble: true, maxActive: 1 });
    expect(Net.prototype instanceof Clock).toBe(true);
    const e = new EnemyFactory().createEnemy(ENEMY_TYPE_NET, { getSize: () => new Size(720, 1280) }, {});
    expect(e.constructor.name).toBe('Net');
    const n = Object.create(Net.prototype); n.isCaptured = () => false;
    expect(new FishValueLabels().labelFor(n)).toBe('NET');
  });

  test('bottle, telescope, clock and chest float in bubbles too', () => {
    const bubbled = FISH_DEFINITIONS.filter(d => d.bubble).map(d => d.className).sort();
    expect(bubbled).toEqual(['ChestWithJewels', 'Clock', 'MessageBottle', 'Net', 'Telescope']);
  });

  test('catching it does not touch score or combo', () => {
    const ss = new ScoreSystem();
    ss._handleCapture({ detail: { enemyType: 'Tuna' } });
    ss._handleCapture({ detail: { enemyType: 'Net' } });
    expect(ss.getScore()).toBe(FISH_SCORE_MAP.Tuna);
    expect(ss.getStreak()).toBe(1);
  });
});

describe('NetPowerUp', () => {
  test('arms on a Net capture only', () => {
    const net = new NetPowerUp({ image: null });
    net._handleCapture({ detail: { enemyType: 'Tuna' } });
    expect(net.isArmed()).toBe(false);
    net._handleCapture({ detail: { enemyType: 'Net' } });
    expect(net.isArmed()).toBe(true);
  });

  test('takes scoreable fish around the hook; skips the hooked one, trash, pickups, bosses, hooked and far fish', () => {
    const net = new NetPowerUp({ image: null });
    const hooked = fish('Tuna', 100, 100);
    const near1 = fish('Tuna', 150, 120);
    const near2 = fish('ClownFish', 60, 60);
    const shoe = fish('Shoe', 110, 110);
    const bottle = fish('MessageBottle', 90, 90);
    const lobster = fish('Lobster', 120, 120, { traffic: ENEMY_TYPE_LOBSTER });
    const alreadyHooked = fish('Shark', 130, 130, { captured: true });
    const far = fish('Tuna', 100 + NET_RADIUS * 3, 100);
    const picked = net.pick(hooked, [hooked, near1, near2, shoe, bottle, lobster, alreadyHooked, far], 120, 110);
    expect(picked).toEqual([near1, near2]);
  });

  test('cast() catches them through the normal capture event, once, then disarms', () => {
    withDocument((dispatched) => {
      const net = new NetPowerUp({ image: null });
      net.arm();
      const hooked = fish('Tuna', 100, 100);
      const a = fish('Tuna', 140, 100), b = fish('Octopus', 80, 120);
      const netted = net.cast(hooked, [hooked, a, b], 120, 110);
      expect(netted).toEqual([a, b]);
      expect(a._netted && b._netted).toBe(true);
      const caps = dispatched.filter(e => e.type === EVENT_ENEMY_CAPTURED);
      expect(caps.map(e => e.detail.enemyType)).toEqual(['Tuna', 'Octopus']);
      expect(caps[0].detail).toMatchObject({ x: 160, y: 110, netted: true });
      expect(net.isArmed()).toBe(false);
      expect(net.cast(hooked, [a, b], 120, 110)).toEqual([]);   // not armed any more
    });
  });

  test('radius scales with the sprite scale, with a floor on phones', () => {
    const net = new NetPowerUp({ image: null });
    net.setScale(1, 1);
    expect(net.getRadius()).toBe(NET_RADIUS);
    net.setScale(0.48, 0.42);
    expect(net.getRadius()).toBeCloseTo(NET_RADIUS * 0.7);
  });

  test('effect shows "NET xN" and fades; HUD icon only while armed', () => {
    const net = new NetPowerUp({ image: null });
    const ctx = { save() {}, restore() {}, beginPath() {}, arc() {}, stroke() {}, moveTo() {}, lineTo() {}, strokeText() {}, fillText: jest.fn(), drawImage: jest.fn() };
    net.drawHud(ctx);
    expect(ctx.fillText).not.toHaveBeenCalled();
    net.arm();
    net.drawHud(ctx);
    expect(ctx.fillText).toHaveBeenCalledWith('NET', expect.any(Number), expect.any(Number));
    withDocument(() => net.cast(fish('Tuna', 0, 0), [fish('Tuna', 10, 0)], 20, 10));
    ctx.fillText.mockClear();
    net.drawEffect(ctx);
    expect(ctx.fillText).toHaveBeenCalledWith('NET x1', expect.any(Number), expect.any(Number));
    for (let i = 0; i < 40; i++) net.update();
    ctx.fillText.mockClear();
    net.drawEffect(ctx);
    expect(ctx.fillText).not.toHaveBeenCalled();
  });
});

describe('Game uses the net on the armed hook', () => {
  test('hooking with an armed net scoops neighbours, and netted fish leave the sea', () => {
    const { Game } = require('../src/Game');
    const game = Object.create(Game.prototype);
    game._size = new Size(720, 1280);
    game._paused = false; game._waitingToStart = false; game._suspended = false; game._gameResult = null;
    game._profile = {};
    game._timerSystem = { update: jest.fn() };
    game._scoreSystem = { update: jest.fn() };
    game._reelPowerBar = { update: jest.fn() };
    game._layers = [];
    game._bubbles = [{ isLive: () => true, update: jest.fn(), getPosition: () => new Point(0, 600), startDying: jest.fn() }];
    game._fishSpawner = { update: jest.fn(() => []) };
    const hooked = fish('Tuna', 100, 100); hooked.update = jest.fn(); hooked.isOffScreen = () => false;
    const near = fish('Tuna', 140, 100); near.update = jest.fn(); near.isOffScreen = () => false;
    game._enemies = [hooked, near];
    const hook = { isCasting: () => true, setCatch: jest.fn(), getPosition: () => new Point(120, 110) };
    game._player = { update: jest.fn(), getHook: () => hook };
    game.checkCollision = (h, e) => e === hooked;
    game._net = new NetPowerUp({ image: null });
    game._net.arm();
    withDocument(() => game.update(16));
    expect(hook.setCatch).toHaveBeenCalledWith(hooked);
    expect(near._netted).toBe(true);
    game._fishSpawner.update = jest.fn(() => []);
    withDocument(() => game.update(16));
    expect(game._enemies).not.toContain(near);
  });
});

describe('PickupBubbles', () => {
  test('draws a bubble only around bubbled, uncaptured pickups', () => {
    const b = new PickupBubbles(['Net']);
    const arcs = [];
    const ctx = { save() {}, restore() {}, beginPath() {}, fill() {}, stroke() {}, arc: (...a) => arcs.push(a),
                  createRadialGradient: () => ({ addColorStop() {} }) };
    b.draw(ctx, [fish('Net', 100, 100, { w: 72, h: 72 }), fish('Tuna', 0, 0), fish('Net', 0, 0, { captured: true })]);
    const centres = arcs.filter(a => a[0] === 136 && a[1] === 136);
    expect(centres.length).toBeGreaterThan(0);
    expect(arcs.every(a => a[0] === 136)).toBe(true);
  });
});

describe('SoundFx', () => {
  test('the net pickup plays the prize chime', () => {
    const fx = new SoundFx({ createContext: () => null });
    fx.prize = jest.fn();
    fx._capture({ enemyType: 'Net' });
    expect(fx.prize).toHaveBeenCalled();
  });
});
