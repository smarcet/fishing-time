'use strict';

const { Telescope, TelescopePowerUp, Clock, ScoreSystem, FishValueLabels, Hook } = require('../index.js');
const { EnemyFactory } = require('../src/EnemyFactory');
const {
  FISH_DEFINITIONS, FISH_SCORE_MAP, ENEMY_TYPE_TELESCOPE, TELESCOPE_DURATION_FRAMES,
  HOOK_STATUS_IDLE, HOOK_STATUS_CAST, HOOK_MAX_DEPTH_FACTOR, PLAYER_STATE_IDLE,
} = require('../src/constants');

const def = FISH_DEFINITIONS.find(d => d.id === ENEMY_TYPE_TELESCOPE);

function box(x, y, w, h, captured = false) {
  return { getPosition: () => new Point(x, y), getSize: () => new Size(h, w), isCaptured: () => captured };
}

function line(x1, y1, x2, y2) {
  return { start: new Point(x1, y1), end: new Point(x2, y2), angle: 0 };
}

describe('Telescope pickup', () => {
  test('neutral 0-point pickup labelled "AIM", built by the factory', () => {
    expect(def.score).toBe(0);
    expect(def.label).toBe('AIM');
    expect(FISH_SCORE_MAP.Telescope).toBe(0);
    expect(Telescope.prototype instanceof Clock).toBe(true);
    const e = new EnemyFactory().createEnemy(ENEMY_TYPE_TELESCOPE, { getSize: () => new Size(720, 1280) }, {});
    expect(e.constructor.name).toBe('Telescope');
    const t = Object.create(Telescope.prototype);
    t.isCaptured = () => false;
    expect(new FishValueLabels().labelFor(t)).toBe('AIM');
  });

  test('catching it does not touch score or combo', () => {
    const ss = new ScoreSystem();
    ss._handleCapture({ detail: { enemyType: 'Tuna' } });
    ss._handleCapture({ detail: { enemyType: 'Telescope' } });
    expect(ss.getScore()).toBe(FISH_SCORE_MAP.Tuna);
    expect(ss.getStreak()).toBe(1);
  });
});

describe('TelescopePowerUp timer', () => {
  test('activates on a Telescope capture only, lasts the configured frames', () => {
    const t = new TelescopePowerUp({ image: null });
    t._handleCapture({ detail: { enemyType: 'Tuna' } });
    expect(t.isActive()).toBe(false);
    t._handleCapture({ detail: { enemyType: 'Telescope' } });
    expect(t.isActive()).toBe(true);
    expect(t.getSecondsLeft()).toBe(Math.ceil(TELESCOPE_DURATION_FRAMES / 60));
    for (let i = 0; i < TELESCOPE_DURATION_FRAMES; i++) t.update();
    expect(t.isActive()).toBe(false);
  });

  test('a second telescope refreshes instead of stacking', () => {
    const t = new TelescopePowerUp({ duration: 100, image: null });
    t.activate();
    for (let i = 0; i < 60; i++) t.update();
    t.activate();
    expect(t._frames).toBe(100);
  });
});

describe('TelescopePowerUp target', () => {
  const t = new TelescopePowerUp({ image: null });

  test('returns the first creature along the line, from the rod down', () => {
    const near = box(90, 200, 40, 40);
    const far = box(90, 500, 40, 40);
    expect(t.findTarget(line(100, 0, 100, 700), [far, near])).toBe(near);
  });

  test('ignores creatures off the line and hooked ones', () => {
    const off = box(400, 200, 40, 40);
    const hooked = box(90, 200, 40, 40, true);
    expect(t.findTarget(line(100, 0, 100, 700), [off, hooked])).toBeNull();
  });

  test('follows a slanted line', () => {
    const onDiag = box(280, 280, 40, 40);
    expect(t.findTarget(line(0, 0, 600, 600), [onDiag])).toBe(onDiag);
  });
});

describe('TelescopePowerUp drawing', () => {
  function ctx() {
    return {
      save: jest.fn(), restore: jest.fn(), beginPath: jest.fn(), moveTo: jest.fn(), lineTo: jest.fn(),
      stroke: jest.fn(), arc: jest.fn(), setLineDash: jest.fn(), drawImage: jest.fn(),
      fillText: jest.fn(), strokeText: jest.fn(),
    };
  }
  const hook = (l) => ({ getAimLine: () => l });

  test('draws nothing while inactive or while the hook is busy', () => {
    const t = new TelescopePowerUp({ image: null });
    const c = ctx();
    t.drawGuide(c, hook(line(0, 0, 0, 100)), []);
    t.activate();
    t.drawGuide(c, hook(null), []);
    t.drawHud(c);
    expect(c.stroke).not.toHaveBeenCalled();
    expect(c.fillText).toHaveBeenCalledTimes(1);   // only the HUD countdown
  });

  test('draws the line and a ring around the target', () => {
    const t = new TelescopePowerUp({ image: null });
    t.activate();
    const c = ctx();
    t.drawGuide(c, hook(line(100, 0, 100, 700)), [box(90, 200, 40, 40)]);
    expect(c.moveTo).toHaveBeenCalledWith(100, 0);
    expect(c.lineTo).toHaveBeenCalledWith(100, 700);
    expect(c.arc).toHaveBeenCalledTimes(1);
  });
});

describe('Hook.getAimLine', () => {
  function makeHook(status, angle) {
    const hook = Object.create(Hook.prototype);
    hook._status = status;
    hook._angle = angle;
    hook._player = {
      _state: PLAYER_STATE_IDLE,
      _game: { getSize: () => new Size(720, 1280) },
      getPosition: () => new Point(100, -10),
      getSize: () => new Size(315, 404),
      getDisplayScale: () => 1,
    };
    return hook;
  }

  test('null unless idle', () => {
    expect(makeHook(HOOK_STATUS_CAST, 0).getAimLine()).toBeNull();
  });

  test('starts at the cast-pose rod tip and ends at the depth limit', () => {
    const l = makeHook(HOOK_STATUS_IDLE, 0).getAimLine();
    const castPivot = makeHook(HOOK_STATUS_IDLE, 0)._pivotFor(true);
    expect(l.start.getX()).toBeCloseTo(castPivot.getX());
    expect(l.start.getY()).toBeCloseTo(castPivot.getY());
    expect(l.end.getX()).toBeCloseTo(castPivot.getX());
    expect(l.end.getY()).toBeCloseTo(720 * HOOK_MAX_DEPTH_FACTOR);
  });

  test('follows the swing angle', () => {
    const l = makeHook(HOOK_STATUS_IDLE, 0.4).getAimLine();
    expect(l.end.getX()).toBeGreaterThan(l.start.getX());
    expect(l.end.getY()).toBeCloseTo(720 * HOOK_MAX_DEPTH_FACTOR);
  });
});
