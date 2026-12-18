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

describe('label placement fixes (ADR-0059)', () => {
  function fakeDocumentWithAlpha(firstOpaqueRow, rows = 10, cols = 4, counter = { n: 0 }) {
    return {
      counter,
      createElement: () => ({
        width: 0, height: 0,
        getContext: () => ({
          drawImage: () => { counter.n++; },
          getImageData: (x, y, w, h) => {
            const data = new Uint8ClampedArray(w * h * 4);
            for (let r = firstOpaqueRow; r < h; r++) for (let c = 0; c < w; c++) data[(r * w + c) * 4 + 3] = 255;
            return { data };
          },
        }),
      }),
    };
  }
  const readyImage = { complete: true, naturalWidth: 400, naturalHeight: 100 };

  function withDoc(doc, fn) {
    const saved = global.document;
    global.document = doc;
    try { return fn(); } finally { global.document = saved; }
  }

  test('measures the transparent top of the sprite once per species', () => {
    const counter = { n: 0 };
    withDoc(fakeDocumentWithAlpha(25, 100, 4, counter), () => {
      const labels = new FishValueLabels();
      const a = fakeEnemy(Tuna); a._image = readyImage;
      const b = fakeEnemy(Tuna); b._image = readyImage;
      expect(labels.insetFor(a)).toBeCloseTo(0.25, 1);
      expect(labels.insetFor(b)).toBeCloseTo(0.25, 1);
      expect(counter.n).toBe(1);
    });
  });

  test('image not loaded yet: no inset now, measured later', () => {
    withDoc(fakeDocumentWithAlpha(50, 100), () => {
      const labels = new FishValueLabels();
      const e = fakeEnemy(Tuna);
      e._image = { complete: false, naturalWidth: 0 };
      expect(labels.insetFor(e)).toBe(0);
      e._image = readyImage;
      expect(labels.insetFor(e)).toBeCloseTo(0.5, 1);
    });
  });

  test('unreadable pixels (tainted canvas) keep the old placement', () => {
    const doc = { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData() { throw new Error('tainted'); } }) }) };
    withDoc(doc, () => {
      const labels = new FishValueLabels();
      const e = fakeEnemy(Tuna); e._image = readyImage;
      expect(labels.insetFor(e)).toBe(0);
    });
  });

  test('the label sits on the drawn sprite, not on its box', () => {
    withDoc(fakeDocumentWithAlpha(25, 100), () => {
      const labels = new FishValueLabels();
      const e = fakeEnemy(Tuna, { x: 100, y: 200, w: 80, h: 40 });
      e._image = readyImage;
      const ctx = mockCtx();
      labels.draw(ctx, [e]);
      const [, x, y] = ctx.fillText.mock.calls[0];
      expect(x).toBe(140);
      expect(y).toBeCloseTo(200 + 0.25 * 40 - 6, 0);
    });
  });

  test('overlapping labels: the more valuable one wins, the other moves up a row', () => {
    const labels = new FishValueLabels();
    const tuna = fakeEnemy(Tuna, { x: 100, y: 200, w: 80 });
    const shoe = fakeEnemy(Shoe, { x: 105, y: 202, w: 70 });
    const ctx = mockCtx();
    labels.draw(ctx, [shoe, tuna]);
    const calls = ctx.fillText.mock.calls;
    expect(calls[0][0]).toBe(String(FISH_SCORE_MAP.Tuna));   // drawn first, in place
    expect(calls[0][2]).toBe(194);
    expect(calls[1][0]).toBe(String(FISH_SCORE_MAP.Shoe));
    expect(calls[1][2]).toBeLessThan(194 - 15);              // nudged one row up
  });

  test('a third label with no room left is dropped instead of drawn on top', () => {
    const labels = new FishValueLabels();
    const ctx = mockCtx();
    const stack = [Tuna, Tuna, Tuna].map(C => fakeEnemy(C, { x: 100, y: 200, w: 80 }));
    labels.draw(ctx, stack);
    expect(ctx.fillText).toHaveBeenCalledTimes(2);
  });

  test('far-apart labels are untouched', () => {
    const labels = new FishValueLabels();
    const ctx = mockCtx();
    labels.draw(ctx, [fakeEnemy(Tuna, { x: 0, y: 200 }), fakeEnemy(Shoe, { x: 600, y: 200 })]);
    expect(ctx.fillText.mock.calls.map(c => c[2])).toEqual([194, 194]);
  });

  test('priority: text pickups first, then by absolute value', () => {
    expect(FishValueLabels.priority('?')).toBe(Infinity);
    expect(FishValueLabels.priority(-100)).toBeGreaterThan(FishValueLabels.priority(25));
  });
});
