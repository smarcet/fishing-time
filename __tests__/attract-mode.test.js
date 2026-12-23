'use strict';

require('../index.js');
const { Game } = require('../src/Game');
const { FishSpawner } = require('../src/FishSpawner');
const { LoadingScreen } = require('../src/LoadingScreen');
const { ENEMY_TYPE_LOBSTER, ENEMY_TYPE_TUNA } = require('../src/constants');

function makeWaitingGame() {
  const game = Object.create(Game.prototype);
  game._size = new Size(720, 1280);
  game._paused = false;
  game._suspended = false;
  game._waitingToStart = true;
  game._gameResult = null;
  game._profile = {};
  game._timerSystem = { update: jest.fn() };
  game._scoreSystem = { update: jest.fn() };
  game._reelPowerBar = { update: jest.fn() };
  game._layers = [{ update: jest.fn() }];
  game._bubbles = [{ isLive: () => true, update: jest.fn(), getPosition: () => new Point(0, 600), startDying: jest.fn() }];
  const fish = { update: jest.fn(), isCaptured: () => false, isOffScreen: () => false, _trafficType: ENEMY_TYPE_TUNA };
  game._enemies = [fish];
  const lobster = { update: jest.fn(), isCaptured: () => false, isOffScreen: () => false, _trafficType: ENEMY_TYPE_LOBSTER };
  const tuna2 = { update: jest.fn(), isCaptured: () => false, isOffScreen: () => false, _trafficType: ENEMY_TYPE_TUNA };
  game._fishSpawner = { update: jest.fn(() => [lobster, tuna2]) };
  game._player = { update: jest.fn(), getHook: () => ({ isCasting: () => false }) };
  game.checkCollision = jest.fn(() => true);
  return { game, fish, lobster, tuna2 };
}

describe('attract mode (ADR-0060)', () => {
  test('the sea moves behind the title: layers, bubbles and fish update', () => {
    const { game, fish } = makeWaitingGame();
    game.update(16);
    expect(game._layers[0].update).toHaveBeenCalled();
    expect(game._bubbles[0].update).toHaveBeenCalled();
    expect(fish.update).toHaveBeenCalled();
  });

  test('nothing that belongs to the round runs: timer, score, player, hook collisions', () => {
    const { game } = makeWaitingGame();
    game.update(16);
    expect(game._timerSystem.update).not.toHaveBeenCalled();
    expect(game._scoreSystem.update).not.toHaveBeenCalled();
    expect(game._player.update).not.toHaveBeenCalled();
    expect(game.checkCollision).not.toHaveBeenCalled();
  });

  test('spawns in attract mode, never the boss', () => {
    const { game, lobster, tuna2 } = makeWaitingGame();
    game.update(16);
    expect(game._fishSpawner.update).toHaveBeenCalledWith(expect.any(Array), 16, { attract: true });
    expect(game._enemies).toContain(tuna2);
    expect(game._enemies).not.toContain(lobster);
  });

  test('portrait pause and tab suspend still freeze everything', () => {
    const { game, fish } = makeWaitingGame();
    game._paused = true;
    game.update(16);
    game._paused = false;
    game._suspended = true;
    game.update(16);
    expect(fish.update).not.toHaveBeenCalled();
  });
});

describe('FishSpawner attract option', () => {
  test('guaranteed species timers do not advance in attract mode', () => {
    const game = { getSize: () => new Size(720, 1280) };
    const factory = { createEnemy: jest.fn(() => null) };
    const profile = { maxActiveTraffic: 0, guaranteedSpeciesIntervals: { lobster: 3600 }, guaranteedSpeciesInitialOffsets: { lobster: 1800 } };
    const spawner = new FishSpawner(game, {}, factory, { profile, preseedPerLane: 0 });
    const before = spawner._guaranteeTimers.lobster;
    for (let i = 0; i < 100; i++) spawner.update([], 16, { attract: true });
    expect(spawner._guaranteeTimers.lobster).toBe(before);
    spawner.update([], 16);
    expect(spawner._guaranteeTimers.lobster).toBeLessThan(before);
  });

  // CodeRabbit on #20: a demo lobster must not reset the round's guarantee.
  test('lane traffic never creates a boss in attract mode (guarantee + cooldown untouched)', () => {
    const game = { getSize: () => new Size(720, 1280) };
    const created = [];
    const factory = { createEnemy: jest.fn((id) => { created.push(id); return null; }) };
    const profile = { maxActiveTraffic: 99, guaranteedSpeciesIntervals: { lobster: 3600 }, guaranteedSpeciesInitialOffsets: { lobster: 1800 } };
    const spawner = new FishSpawner(game, {}, factory, { profile, preseedPerLane: 0, rng: () => 0.999 });
    spawner._weightedRandom = (cands) => cands.find(c => c.id === 'lobster') || cands[0];
    const before = spawner._guaranteeTimers.lobster;
    for (let i = 0; i < 2000; i++) spawner.update([], 16, { attract: true });
    expect(created).not.toContain('lobster');
    expect(spawner._guaranteeTimers.lobster).toBe(before);
    expect(spawner._speciesCooldowns.lobster || 0).toBeLessThanOrEqual(0);
  });

  test('a pre-seeded boss waits in the queue for the real round', () => {
    const game = { getSize: () => new Size(720, 1280) };
    const factory = { createEnemy: jest.fn(() => null) };
    const profile = { maxActiveTraffic: 0, guaranteedSpeciesIntervals: {}, guaranteedSpeciesInitialOffsets: {} };
    const spawner = new FishSpawner(game, {}, factory, { profile, preseedPerLane: 0 });
    const boss = { _trafficType: 'lobster' }, fish = { _trafficType: 'clown_fish' };
    spawner._pending = [boss, fish];
    expect(spawner.update([], 16, { attract: true })).toEqual([fish]);
    expect(spawner.update([], 16)).toEqual([boss]);
  });
});

describe('title screen lets the sea show through', () => {
  test('ready() adds the see-through class', () => {
    const cls = new Set();
    const root = { classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) }, addEventListener: jest.fn(), removeEventListener: jest.fn(), hidden: false };
    const doc = { getElementById: id => (id === 'loading-screen' ? root : null), querySelector: () => null };
    const ls = new LoadingScreen({ document: doc, images: [], window: { addEventListener: jest.fn(), removeEventListener: jest.fn() } });
    ls.ready(null, jest.fn());
    expect(cls.has('is-attract')).toBe(true);
  });
});
