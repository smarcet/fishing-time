'use strict';

const { DepthShading } = require('../index.js');
const { DEPTH_START, DEPTH_BG_MAX_ALPHA, DEPTH_FG_MAX_ALPHA } = require('../src/DepthShading');
const { TUNING, TUNING_DEFAULTS } = require('../src/constants');

afterEach(() => Object.assign(TUNING, TUNING_DEFAULTS));

function ctx() {
  const grad = { addColorStop: jest.fn() };
  return { grad, save: jest.fn(), restore: jest.fn(), fillRect: jest.fn(), createLinearGradient: jest.fn(() => grad), fillStyle: null };
}

describe('DepthShading (ADR-0061)', () => {
  test('surface and upper water stay untouched; darkness grows to the seabed', () => {
    const d = new DepthShading({ strength: 1 });
    expect(d.alphaAt(0, 720, DEPTH_BG_MAX_ALPHA)).toBe(0);
    expect(d.alphaAt(720 * DEPTH_START, 720, DEPTH_BG_MAX_ALPHA)).toBe(0);
    expect(d.alphaAt(720 * 0.75, 720, DEPTH_BG_MAX_ALPHA)).toBeCloseTo(DEPTH_BG_MAX_ALPHA / 2);
    expect(d.alphaAt(720, 720, DEPTH_BG_MAX_ALPHA)).toBeCloseTo(DEPTH_BG_MAX_ALPHA);
  });

  test('fish get a lighter pass than the background, so they keep contrast', () => {
    expect(DEPTH_FG_MAX_ALPHA).toBeLessThan(DEPTH_BG_MAX_ALPHA);
  });

  test('draws one gradient band from the middle of the screen down', () => {
    const d = new DepthShading({ strength: 1 });
    const c = ctx();
    d.drawBackground(c, 1280, 720);
    expect(c.createLinearGradient).toHaveBeenCalledWith(0, 360, 0, 720);
    expect(c.fillRect).toHaveBeenCalledWith(0, 360, 1280, 360);
    expect(c.grad.addColorStop).toHaveBeenLastCalledWith(1, expect.stringContaining(String(DEPTH_BG_MAX_ALPHA.toFixed(3))));
  });

  test('strength 0 (tuning) turns it off entirely', () => {
    const d = new DepthShading();
    TUNING.depthDarkness = 0;
    const c = ctx();
    d.drawBackground(c, 1280, 720);
    d.drawForeground(c, 1280, 720);
    expect(c.fillRect).not.toHaveBeenCalled();
  });

  test('gradients are cached per size and strength', () => {
    const d = new DepthShading({ strength: 1 });
    const c = ctx();
    d.drawBackground(c, 1280, 720);
    d.drawBackground(c, 1280, 720);
    expect(c.createLinearGradient).toHaveBeenCalledTimes(1);
  });
});

describe('Game draws the passes around the fish', () => {
  test('background after layers, foreground after fish, labels after that', () => {
    const { Game } = require('../src/Game');
    const order = [];
    const game = Object.create(Game.prototype);
    game._size = new Size(720, 1280);
    game._ctx = { clearRect() {}, save() {}, restore() {}, filter: '' };
    game._layers = [{ draw: () => order.push('layers') }];
    game._player = { draw: () => order.push('player'), getHook: () => null };
    game._enemies = [{ draw: () => order.push('fish') }];
    game._bubbles = [];
    game._depthShading = { drawBackground: () => order.push('depth-bg'), drawForeground: () => order.push('depth-fg') };
    game._fishValueLabels = { draw: () => order.push('labels') };
    game._scoreSystem = { draw() {} };
    game._reelPowerBar = { draw() {} };
    game._timerSystem = { draw() {} };
    game._gameResult = null;
    game._applyShakeTransform = () => {};
    game.isDebug = () => false;
    game.draw();
    expect(order).toEqual(['layers', 'depth-bg', 'player', 'fish', 'depth-fg', 'labels']);
  });
});
