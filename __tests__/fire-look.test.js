'use strict';

const { FireLook } = require('../index.js');

const box = { x: 100, y: 200, w: 640, h: 304 };
const seq = () => { let i = 0; return () => ((i++ * 0.37) % 1); };

describe('FireLook (ADR-0066)', () => {
  test('embers spawn inside the creature and rise', () => {
    const f = new FireLook({ rng: seq() });
    for (let i = 0; i < 10; i++) f.update(box);
    const embers = f.getEmbers();
    expect(embers.length).toBeGreaterThan(8);
    const first = embers[0];
    expect(first.x).toBeGreaterThanOrEqual(box.x);
    expect(first.x).toBeLessThanOrEqual(box.x + box.w + 10);
    const y0 = first.y;
    f.update(box);
    expect(first.y).toBeLessThan(y0);
  });

  test('ember count is capped and old embers die', () => {
    const f = new FireLook({ rng: seq() });
    for (let i = 0; i < 400; i++) f.update(box);
    expect(f.getEmbers().length).toBeLessThanOrEqual(90);
    for (let i = 0; i < 200; i++) f.update(box, { spawn: false });
    expect(f.getEmbers().length).toBe(0);
  });

  test('embers are smaller on phones but never vanish', () => {
    const f = new FireLook({ rng: () => 0.5 });
    f.update({ x: 0, y: 0, w: 307, h: 146 });
    const small = f.getEmbers()[0].size;
    const g = new FireLook({ rng: () => 0.5 });
    g.update(box);
    expect(small).toBeLessThan(g.getEmbers()[0].size);
    expect(small).toBeGreaterThan(1.5);
  });

  test('without an offscreen canvas the sprite is still drawn, untinted', () => {
    const f = new FireLook();
    const ctx = { save: jest.fn(), restore: jest.fn(), translate: jest.fn() };
    const paint = jest.fn();
    f.drawTinted(ctx, box, paint);
    expect(paint).toHaveBeenCalledWith(ctx, box.w, box.h);
    expect(ctx.translate).toHaveBeenCalledWith(box.x, box.y);
  });

  test('tint uses source-atop so only the sprite pixels get coloured', () => {
    const ops = [];
    const b = {
      setTransform() {}, clearRect() {}, save() {}, restore() {}, fillRect() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      set globalCompositeOperation(v) { ops.push(v); }, set fillStyle(v) {},
    };
    const canvas = { width: 0, height: 0, getContext: () => b };
    global.OffscreenCanvas = function (w, h) { canvas.width = w; canvas.height = h; return canvas; };
    try {
      const f = new FireLook();
      const ctx = { drawImage: jest.fn() };
      f.drawTinted(ctx, box, () => {});
      expect(ops).toContain('source-atop');
      expect(ops[ops.length - 1]).toBe('source-over');
      expect(ctx.drawImage).toHaveBeenCalledWith(canvas, 0, 0, 640, 304, 100, 200, 640, 304);
    } finally {
      delete global.OffscreenCanvas;
    }
  });

  test('glow flickers instead of holding still', () => {
    const f = new FireLook();
    const vals = new Set();
    for (let i = 0; i < 30; i++) { f.update(null); vals.add(f._flicker().toFixed(3)); }
    expect(vals.size).toBeGreaterThan(10);
  });
});

describe('Lobster burns (ADR-0066)', () => {
  const { Lobster, Size, Point } = require('../index.js');
  const game = { getSize: () => new Size(720, 1280), isDebug: () => false };

  test('a lobster carries a fire look that spawns embers as it swims', () => {
    const l = new Lobster(game, {}, new Size(304, 640), new Point(100, 300), {}, 1, 1, 0, 0);
    expect(l._fire).toBeInstanceOf(FireLook);
    for (let i = 0; i < 5; i++) l.update();
    expect(l._fire.getEmbers().length).toBeGreaterThan(0);
  });

  test('keeps burning on the hook (embers follow the hook tip)', () => {
    const l = new Lobster(game, {}, new Size(304, 640), new Point(100, 300), {}, 1, 1, 0, 0);
    l._hook = { getEndpoint: () => new Point(900, 150) };
    l.updateCaptured();
    const e = l._fire.getEmbers()[0];
    expect(e.x).toBeGreaterThan(900 - 320 - 1);
    expect(e.x).toBeLessThan(900 + 320 + 1);
  });
});
