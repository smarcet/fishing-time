'use strict';

const { LobsterCrown, Lobster, Size, Point } = require('../index.js');
const { CROWN_EYE_BY_FRAME } = require('../src/LobsterCrown');

function recCtx() {
  const ops = [];
  const r = n => (...a) => ops.push([n, ...a]);
  return {
    ops,
    save: r('save'), restore: r('restore'), translate: r('translate'), rotate: r('rotate'), scale: r('scale'),
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, fill: r('fill'), stroke() {},
    drawImage: r('drawImage'),
    createLinearGradient: () => ({ addColorStop() {} }),
    set fillStyle(v) {}, set strokeStyle(v) {}, set lineWidth(v) {},
  };
}

describe('Lobster crown (ADR-0067)', () => {
  test('one head position per animation frame (6x6)', () => {
    expect(CROWN_EYE_BY_FRAME).toHaveLength(36);
  });

  test('anchor sits above the eye and follows the frame', () => {
    const a0 = LobsterCrown.anchor(0, 0);
    const [ex, ey] = CROWN_EYE_BY_FRAME[0];
    expect(a0.y).toBeLessThan(ey);
    expect(Math.abs(a0.x - ex)).toBeLessThan(0.05);
    const a7 = LobsterCrown.anchor(1, 1);
    expect(a7.y).not.toBe(a0.y);
  });

  test('out-of-range frames are clamped, never undefined', () => {
    expect(LobsterCrown.anchor(99, 99)).toEqual(expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }));
  });

  test('draw is balanced and paints the crown', () => {
    const ctx = recCtx();
    LobsterCrown.draw(ctx, 10, 20, 640, 5);
    const saves = ctx.ops.filter(o => o[0] === 'save').length;
    const restores = ctx.ops.filter(o => o[0] === 'restore').length;
    expect(saves).toBe(restores);
    expect(ctx.ops.filter(o => o[0] === 'fill').length).toBeGreaterThan(5);
  });

  test('the swimming lobster wears it, mirrored when facing left', () => {
    const game = { getSize: () => new Size(720, 1280), isDebug: () => false };
    const l = new Lobster(game, recCtx(), new Size(304, 640), new Point(100, 300), {}, 6, 6, 0, 0, new Size(384, 808));
    const spy = jest.spyOn(LobsterCrown, 'draw');
    l._direction = -1;
    l.draw();
    expect(spy).toHaveBeenCalled();
    expect(l._ctx.ops.some(o => o[0] === 'scale' && o[1] === -1)).toBe(true);
    spy.mockRestore();
  });
});

describe('crown.svg (ADR-0067)', () => {
  test('uses the crown image when it has loaded', () => {
    const ctx = recCtx();
    const img = { naturalWidth: 240, naturalHeight: 200, complete: true };
    LobsterCrown.draw(ctx, 0, 0, 640, 50, img);
    const draw = ctx.ops.find(o => o[0] === 'drawImage');
    expect(draw[1]).toBe(img);
    expect(draw[4]).toBeCloseTo(640 * 0.17);          // width
    expect(draw[5]).toBeCloseTo(640 * 0.17 * 200 / 240); // keeps the aspect ratio
  });

  test('falls back to the code-drawn crown without the image', () => {
    const ctx = recCtx();
    LobsterCrown.draw(ctx, 0, 0, 640, 50, null);
    expect(ctx.ops.some(o => o[0] === 'drawImage')).toBe(false);
    expect(ctx.ops.filter(o => o[0] === 'fill').length).toBeGreaterThan(5);
  });
});
