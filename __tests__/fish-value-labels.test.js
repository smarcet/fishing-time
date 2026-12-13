'use strict';

const { FishValueLabels, Tuna, Shoe } = require('../index.js');

function fakeEnemy(Cls, { x = 100, y = 200, w = 80, h = 40, captured = false } = {}) {
  const e = Object.create(Cls.prototype);
  e._position = new Point(x, y);
  e._size = new Size(h, w);
  e.isCaptured = () => captured;
  return e;
}

function mockCtx() {
  return {
    save: jest.fn(), restore: jest.fn(),
    fillText: jest.fn(), strokeText: jest.fn(),
    font: '', textAlign: '', textBaseline: '', lineWidth: 0,
    strokeStyle: '', fillStyle: '', globalAlpha: 1,
  };
}

describe('FishValueLabels.labelFor', () => {
  const labels = new FishValueLabels();

  test('returns the configured score for a swimming fish', () => {
    expect(labels.labelFor(fakeEnemy(Tuna))).toBe(FISH_SCORE_MAP.Tuna);
  });

  test('returns negative values for trash', () => {
    expect(labels.labelFor(fakeEnemy(Shoe))).toBe(FISH_SCORE_MAP.Shoe);
  });

  test('returns null for a fish that is hooked/captured', () => {
    expect(labels.labelFor(fakeEnemy(Tuna, { captured: true }))).toBeNull();
  });

  test('returns null for classes with no score', () => {
    class Mystery {}
    const e = Object.create(Mystery.prototype);
    e.isCaptured = () => false;
    expect(labels.labelFor(e)).toBeNull();
  });
});

describe('FishValueLabels.draw', () => {
  test('draws the value centered above the sprite', () => {
    const labels = new FishValueLabels();
    const ctx = mockCtx();
    labels.draw(ctx, [fakeEnemy(Tuna, { x: 100, y: 200, w: 80 })]);
    expect(ctx.fillText).toHaveBeenCalledWith(String(FISH_SCORE_MAP.Tuna), 140, 194);
    expect(ctx.save).toHaveBeenCalled();
    expect(ctx.restore).toHaveBeenCalled();
  });

  test('skips captured fish', () => {
    const labels = new FishValueLabels();
    const ctx = mockCtx();
    labels.draw(ctx, [fakeEnemy(Tuna, { captured: true })]);
    expect(ctx.fillText).not.toHaveBeenCalled();
  });

  test('scales the vertical offset with the HUD scale', () => {
    const labels = new FishValueLabels();
    labels.setScale(0.5);
    const ctx = mockCtx();
    labels.draw(ctx, [fakeEnemy(Tuna, { x: 0, y: 100, w: 40 })]);
    expect(ctx.fillText).toHaveBeenCalledWith(String(FISH_SCORE_MAP.Tuna), 20, 97);
  });

  test('ignores invalid scale values', () => {
    const labels = new FishValueLabels();
    labels.setScale(-1);
    expect(labels._scale).toBe(1);
  });

  test('does nothing with an empty list', () => {
    const labels = new FishValueLabels();
    const ctx = mockCtx();
    labels.draw(ctx, []);
    expect(ctx.save).not.toHaveBeenCalled();
  });
});
