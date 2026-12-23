'use strict';

const { OffscreenIndicators, Size, Point } = require('../index.js');

class Lobster { constructor(x, y) { this._trafficType = 'lobster'; this._p = new Point(x, y); } getPosition() { return this._p; } getSize() { return new Size(150, 300); } isCaptured() { return false; } }
class Net { constructor(x, y) { this._p = new Point(x, y); } getPosition() { return this._p; } getSize() { return new Size(35, 35); } isCaptured() { return false; } }
class ClownFish { constructor(x, y) { this._p = new Point(x, y); } getPosition() { return this._p; } getSize() { return new Size(30, 40); } isCaptured() { return false; } }

const makeInd = () => new OffscreenIndicators({ bossTypes: ['lobster'], pickupClasses: ['Net'] });

describe('Off-screen indicators (ADR-0065)', () => {
  test('a boss left of the window gets a left arrow at its depth', () => {
    const arrows = makeInd().compute([new Lobster(100, 500)], 600, 390, 844);
    expect(arrows).toEqual([{ kind: 'boss', side: 'left', y: 575 }]);
  });

  test('a pickup right of the window gets a right arrow', () => {
    const arrows = makeInd().compute([new Net(1200, 300)], 600, 390, 844);
    expect(arrows).toEqual([expect.objectContaining({ kind: 'pickup', side: 'right' })]);
  });

  test('nothing for things inside the window, ordinary fish, or caught ones', () => {
    const caught = new Lobster(100, 500); caught.isCaptured = () => true;
    const arrows = makeInd().compute([new Lobster(700, 400), new ClownFish(50, 400), caught], 600, 390, 844);
    expect(arrows).toEqual([]);
  });

  test('arrows stay between the top HUD and the touch buttons', () => {
    const ind = makeInd();
    const [high] = ind.compute([new Net(0, -200)], 600, 390, 844);
    const [low] = ind.compute([new Net(0, 2000)], 600, 390, 844);
    expect(high.y).toBe(150);
    expect(low.y).toBe(844 - 150);
  });

  test('draws nothing when the whole sea fits on screen (desktop, landscape)', () => {
    const ctx = { save: jest.fn(), restore: jest.fn(), beginPath: jest.fn(), fill: jest.fn() };
    makeInd().draw(ctx, [new Lobster(-400, 300)], 0, 1280, 720, 1280);
    expect(ctx.fill).not.toHaveBeenCalled();
  });

  test('draws an arrow when the world is wider than the view', () => {
    const ctx = { save() {}, restore() {}, beginPath() {}, moveTo: jest.fn(), lineTo() {}, closePath() {}, fill: jest.fn(), stroke() {} };
    makeInd().draw(ctx, [new Lobster(100, 500)], 600, 390, 844, 1500);
    expect(ctx.fill).toHaveBeenCalledTimes(1);
    expect(ctx.moveTo.mock.calls[0][0]).toBeLessThan(20);   // tip on the left edge
  });
});
