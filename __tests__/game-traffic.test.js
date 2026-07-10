'use strict';

require('../index.js');
const { Game } = require('../src/Game');
const { EnemyFactory } = require('../src/EnemyFactory');
const { Point, Size } = require('../index.js');
const {
  BUBBLE_SIZE_MAX, EVENT_ENEMY_EVADED, GAMEPLAY_PROFILE_MOBILE,
  ENEMY_TYPE_OCTOPUS, ENEMY_TYPE_TUNA, ENEMY_TYPE_SHARK,
  HOOK_STATUS_IDLE, EVENT_TIMER_TIMEUP,
} = require('../src/constants');

function makeEvent(type, init = {}) {
  this.type = type;
  this.detail = init.detail;
}

function makeDocumentStub() {
  return {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
    getElementById: jest.fn(() => ({})),
  };
}

function makeGameForUpdate(enemies) {
  const game = Object.create(Game.prototype);
  game._size = new Size(600, 800);
  game._timerSystem = { update: jest.fn() };
  game._scoreSystem = { update: jest.fn() };
  game._gameResult = null;
  game._resultElapsed = 0;
  game._reelPowerBar = { update: jest.fn() };
  game._layers = [{ update: jest.fn() }];
  game._bubbles = [{
    isLive: () => true,
    update: jest.fn(),
    getPosition: () => new Point(0, 600),
    startDying: jest.fn(),
  }];
  game._enemies = enemies;
  game._fishSpawner = { update: jest.fn(() => []) };
  game._player = {
    update: jest.fn(),
    getPosition: () => new Point(100, -44),
    getHook: () => ({
      isCasting: () => false,
      getPosition: () => new Point(0, 0),
      getSize: () => new Size(0, 0),
      getStatus: () => HOOK_STATUS_IDLE,
      getCaptureTrailCount: () => 0,
    }),
  };
  return game;
}

function makeOffscreenEnemy(name, hasEscaped) {
  return {
    _hasEscaped: hasEscaped,
    constructor: { name },
    isOffScreen: () => true,
    isCaptured: () => false,
    update: jest.fn(),
  };
}

function makeLiveBubbleAt(y) {
  return {
    isLive: () => true,
    update: jest.fn(),
    getPosition: () => new Point(0, y),
    startDying: jest.fn(),
  };
}

describe('Game traffic exit handling', () => {
  let savedDocument;
  let savedCustomEvent;

  beforeEach(() => {
    savedDocument = global.document;
    savedCustomEvent = global.CustomEvent;
    global.document = makeDocumentStub();
    global.CustomEvent = makeEvent;
  });

  afterEach(() => {
    global.document = savedDocument;
    global.CustomEvent = savedCustomEvent;
  });

  test('dispatches evade penalty only for escaped fish, not normal traffic exits', () => {
    const normalTraffic = makeOffscreenEnemy('ClownFish', false);
    const escapedFish = makeOffscreenEnemy('Crab', true);
    const game = makeGameForUpdate([normalTraffic, escapedFish]);

    game.update(16);

    expect(global.document.dispatchEvent).toHaveBeenCalledTimes(1);
    expect(global.document.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({
      type: EVENT_ENEMY_EVADED,
      detail: { enemyType: 'Crab' },
    }));
    expect(game._fishSpawner.update).toHaveBeenCalledWith([], 16);
  });

  test('paused game update does not advance traffic, player, bubbles, score, or timer', () => {
    const escapedFish = makeOffscreenEnemy('Crab', true);
    const game = makeGameForUpdate([escapedFish]);
    game.setPaused(true);

    game.update(16);

    expect(game._timerSystem.update).not.toHaveBeenCalled();
    expect(game._scoreSystem.update).not.toHaveBeenCalled();
    expect(game._fishSpawner.update).not.toHaveBeenCalled();
    expect(game._player.update).not.toHaveBeenCalled();
    expect(escapedFish.update).not.toHaveBeenCalled();
  });

  test('resize with resetTraffic flushes non-hooked traffic and bubbles', () => {
    const traffic = { isCaptured: () => false };
    const hooked = { isCaptured: () => true };
    const profile = { name: 'mobile', playerScale: 0.62, hudScale: 0.42, playerYOffset: -44 };
    const game = Object.create(Game.prototype);
    game._size = new Size(600, 800);
    game._layers = [{ width: 800, height: 600 }];
    game._timerSystem = { resize: jest.fn(), setScale: jest.fn() };
    game._scoreSystem = { setScale: jest.fn() };
    game._fishSpawner = { setProfile: jest.fn() };
    game._enemyFactory = { setProfile: jest.fn() };
    game._player = {
      _position: new Point(900, 0),
      getSize: () => new Size(100, 100),
      setDisplayScale: jest.fn(),
      setProfileYOffset: jest.fn(),
    };
    game._enemies = [traffic, hooked];
    game._bubbles = [{}];

    game.resize(new Size(430, 900), profile, { resetTraffic: true });

    expect(game._size.getWidth()).toBe(900);
    expect(game._layers[0].width).toBe(900);
    expect(game._layers[0].height).toBe(430);
    expect(game._player.setDisplayScale).toHaveBeenCalledWith(0.62);
    expect(game._player.setProfileYOffset).toHaveBeenCalledWith(-44);
    expect(game._timerSystem.setScale).toHaveBeenCalledWith(0.42);
    expect(game._scoreSystem.setScale).toHaveBeenCalledWith(0.42);
    expect(game._enemies).toEqual([hooked]);
    expect(game._bubbles).toEqual([]);
    expect(game._player._position.getX()).toBe(800);
  });

  test('iPad-sized mobile resize lowers the boat with a short-edge responsive offset', () => {
    const game = Object.create(Game.prototype);
    game._size = new Size(390, 844);
    game._layers = [{ width: 844, height: 390 }];
    game._timerSystem = { resize: jest.fn(), setScale: jest.fn() };
    game._scoreSystem = { setScale: jest.fn() };
    game._fishSpawner = { setProfile: jest.fn() };
    game._enemyFactory = { setProfile: jest.fn() };
    game._player = {
      _position: new Point(100, 0),
      getSize: () => new Size(100, 100),
      setDisplayScale: jest.fn(),
      setProfileYOffset: jest.fn(),
    };
    game._enemies = [];
    game._bubbles = [];

    game.resize(new Size(390, 844), GAMEPLAY_PROFILE_MOBILE, { resetTraffic: true });
    expect(game._player.setProfileYOffset).toHaveBeenLastCalledWith(-44);

    game.resize(new Size(820, 1180), GAMEPLAY_PROFILE_MOBILE, { resetTraffic: true });
    expect(game._player.setProfileYOffset).toHaveBeenLastCalledWith(59);

    game.resize(new Size(1024, 1366), GAMEPLAY_PROFILE_MOBILE, { resetTraffic: true });
    expect(game._player.setProfileYOffset).toHaveBeenLastCalledWith(108);
  });

  test('getRuntimeStats reports profile, pause state, and active entity counts', () => {
    const game = makeGameForUpdate([]);
    game._profile = { name: 'mobile', maxActiveTraffic: 8, maxActiveLargeFish: 1, playerScale: 0.62, hudScale: 0.42, playerYOffset: -44, spriteScale: 0.48 };
    game._paused = true;
    game._enemies = [{ _trafficType: 'shark' }, { _trafficType: 'clown_fish' }];
    game._bubbles = [{}, {}, {}];

    const stats = game.getRuntimeStats();

    expect(stats).toEqual(expect.objectContaining({
      profileName: 'mobile',
      paused: true,
      activeTraffic: 2,
      bubbles: 3,
      playerX: 100,
      playerY: -44,
      maxActiveTraffic: 8,
      maxActiveLargeFish: 1,
      playerScale: 0.62,
      hudScale: 0.42,
      playerYOffset: -44,
      spriteScale: 0.48,
    }));
  });

  test('getRuntimeStats.activeLargeFish uses rarity tiers (RARE/EPIC/LEGENDARY), not a hardcoded list', () => {
    const game = makeGameForUpdate([]);
    game._profile = { name: 'desktop', maxActiveTraffic: Infinity, maxActiveLargeFish: Infinity };
    // Octopus = RARE -> large; Tuna = UNCOMMON -> not large; Shark = EPIC -> large
    game._enemies = [
      { _trafficType: ENEMY_TYPE_OCTOPUS },
      { _trafficType: ENEMY_TYPE_TUNA },
      { _trafficType: ENEMY_TYPE_SHARK },
    ];

    const { activeLargeFish } = game.getRuntimeStats();

    expect(activeLargeFish).toBe(2); // Octopus + Shark; Tuna excluded
  });

  test('getRuntimeStats includes hookStatus and captureTrailParticles', () => {
    const game = makeGameForUpdate([]);
    game._profile = { name: 'desktop', maxActiveTraffic: Infinity, maxActiveLargeFish: Infinity };

    const stats = game.getRuntimeStats();

    expect(stats).toHaveProperty('hookStatus');
    expect(stats).toHaveProperty('captureTrailParticles');
    expect(typeof stats.hookStatus).toBe('string');
    expect(typeof stats.captureTrailParticles).toBe('number');
  });

  test('mobile profile scales newly spawned bubble sizes', () => {
    const game = makeGameForUpdate([]);
    game._bubbles = [];
    game._profile = {
      name: 'mobile',
      bubbleBatchSize: 1,
      bubbleSizeScale: 0.45,
      maxActiveTraffic: 8,
      maxActiveLargeFish: 1,
    };

    game.update(16);

    expect(game._bubbles).toHaveLength(1);
    expect(game._bubbles[0].getSize().getWidth()).toBeLessThanOrEqual(BUBBLE_SIZE_MAX * 0.45);
    expect(game._bubbles[0].getSize().getHeight()).toBeLessThanOrEqual(BUBBLE_SIZE_MAX * 0.45);
  });

  test('mobile bubble death threshold is relative to viewport height', () => {
    const bottomBubble = makeLiveBubbleAt(360);
    const surfaceBubble = makeLiveBubbleAt(150);
    const game = makeGameForUpdate([]);
    game._size = new Size(390, 844);
    game._profile = { name: 'mobile', bubbleDieThresholdFactor: 0.42 };

    game._bubbles = [bottomBubble];
    game.update(16);
    expect(bottomBubble.startDying).not.toHaveBeenCalled();

    game._bubbles = [surfaceBubble];
    game.update(16);
    expect(surfaceBubble.startDying).toHaveBeenCalled();
  });
});

describe('Game.reset()', () => {
  let savedDocument;
  let savedCustomEvent;

  beforeEach(() => {
    savedDocument = global.document;
    savedCustomEvent = global.CustomEvent;
    global.document = makeDocumentStub();
    global.CustomEvent = makeEvent;
  });

  afterEach(() => {
    global.document = savedDocument;
    global.CustomEvent = savedCustomEvent;
  });

  function makeGameForReset() {
    const game = Object.create(Game.prototype);
    game._ctx = {};
    game._size = new Size(600, 800);
    game._profile = { name: 'desktop' };
    game._enemyFactory = new EnemyFactory(game._profile);
    game._enemies = [{}];
    game._bubbles = [{}];
    game._gameResult = 'lose';
    game._resultElapsed = 500;
    game._paused = true;
    const hookDestroy = jest.fn();
    const oldPlayer = { getHook: () => ({ destroy: hookDestroy }) };
    const oldFishSpawner = {};
    game._player = oldPlayer;
    game._fishSpawner = oldFishSpawner;
    game._scoreSystem = { destroy: jest.fn() };
    game._timerSystem = { destroy: jest.fn() };
    game._reelPowerBar = { destroy: jest.fn() };
    return { game, hookDestroy, oldPlayer, oldFishSpawner };
  }

  test('destroys listener-bound subsystems and reinitializes round state', () => {
    const { game, hookDestroy, oldPlayer, oldFishSpawner } = makeGameForReset();
    const oldScoreSystem = game._scoreSystem;
    const oldTimerSystem = game._timerSystem;
    const oldReelPowerBar = game._reelPowerBar;

    game.reset();

    expect(hookDestroy).toHaveBeenCalledTimes(1);
    expect(oldScoreSystem.destroy).toHaveBeenCalledTimes(1);
    expect(oldTimerSystem.destroy).toHaveBeenCalledTimes(1);
    expect(oldReelPowerBar.destroy).toHaveBeenCalledTimes(1);
    expect(game._gameResult).toBeNull();
    expect(game._resultElapsed).toBe(0);
    expect(game._paused).toBe(false);
    expect(game._enemies).toEqual([]);
    expect(game._bubbles).toEqual([]);
    expect(game._scoreSystem).not.toBe(oldScoreSystem);
    expect(game._timerSystem).not.toBe(oldTimerSystem);
    expect(game._reelPowerBar).not.toBe(oldReelPowerBar);
    expect(game._player).not.toBe(oldPlayer);
    expect(game._fishSpawner).not.toBe(oldFishSpawner);
  });
});

describe('Game.forceGameOverForE2E()', () => {
  let savedDocument;
  let savedCustomEvent;

  beforeEach(() => {
    savedDocument = global.document;
    savedCustomEvent = global.CustomEvent;
    global.document = makeDocumentStub();
    global.CustomEvent = makeEvent;
  });

  afterEach(() => {
    global.document = savedDocument;
    global.CustomEvent = savedCustomEvent;
  });

  function makeGameForForceGameOver() {
    const game = Object.create(Game.prototype);
    game._gameResult = null;
    game._resultElapsed = 500;
    game._paused = false;
    game._timerSystem = { forceExpire: jest.fn() };
    return game;
  }

  test('defaults to "lose" and resets resultElapsed', () => {
    const game = makeGameForForceGameOver();

    game.forceGameOverForE2E();

    expect(game._gameResult).toBe('lose');
    expect(game._resultElapsed).toBe(0);
  });

  test('accepts "win"', () => {
    const game = makeGameForForceGameOver();

    game.forceGameOverForE2E('win');

    expect(game._gameResult).toBe('win');
  });

  test('dispatches EVENT_TIMER_TIMEUP so listeners reacting to round-end (e.g. a restart button) fire', () => {
    const game = makeGameForForceGameOver();

    game.forceGameOverForE2E('win');

    expect(global.document.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({
      type: EVENT_TIMER_TIMEUP,
    }));
  });

  test('does not overwrite an already-decided result', () => {
    const game = makeGameForForceGameOver();
    game._gameResult = 'lose';
    game._resultElapsed = 250;

    game.forceGameOverForE2E('win');

    expect(game._gameResult).toBe('lose');
    expect(game._resultElapsed).toBe(250);
    expect(global.document.dispatchEvent).not.toHaveBeenCalled();
  });

  test('freezes the timer via forceExpire() so it cannot keep counting down after a forced result', () => {
    const game = makeGameForForceGameOver();

    game.forceGameOverForE2E('lose');

    expect(game._timerSystem.forceExpire).toHaveBeenCalledTimes(1);
  });

  test('is a no-op while the game is paused (mirrors the natural path, which cannot fire while paused)', () => {
    const game = makeGameForForceGameOver();
    game._paused = true;

    game.forceGameOverForE2E('win');

    expect(game._gameResult).toBeNull();
    expect(game._timerSystem.forceExpire).not.toHaveBeenCalled();
    expect(global.document.dispatchEvent).not.toHaveBeenCalled();
  });

  test('matches "win" case-insensitively', () => {
    const game = makeGameForForceGameOver();

    game.forceGameOverForE2E('WIN');

    expect(game._gameResult).toBe('win');
  });
});
