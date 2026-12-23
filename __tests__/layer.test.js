'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadLayer() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'Layer.js'), 'utf8');
  return vm.runInNewContext(`${source}\nLayer`, { PARALLAX_GAME_SPEED: 5 });
}

describe('Layer parallax tiling', () => {
  test('draw overlaps wrapped image copies to avoid transparent seams', () => {
    const Layer = loadLayer();
    const layer = new Layer({ id: 'ocean' }, 320, 180, 0.2);
    const ctx = { drawImage: jest.fn() };
    layer.x = -120.5;

    layer.draw(ctx);

    const firstDraw = ctx.drawImage.mock.calls[0];
    const secondDraw = ctx.drawImage.mock.calls[1];
    const firstRightEdge = firstDraw[1] + firstDraw[3];

    expect(secondDraw[1]).toBeLessThan(firstRightEdge);
  });
});

describe('Layer keeps the art proportions (ADR-0063)', () => {
  const img = { naturalWidth: 1920, naturalHeight: 1080 };

  test('landscape 16:9 canvas: same as stretching, no offset', () => {
    const Layer = loadLayer();
    const layer = new Layer(img, 1280, 720, 0);
    expect(layer.width).toBe(1280);
    expect(layer.height).toBe(720);
    expect(layer.offsetX).toBe(0);
  });

  test('wider than the art: still fills the width', () => {
    const Layer = loadLayer();
    const layer = new Layer(img, 2560, 1080, 0);
    expect(layer.width).toBe(2560);
    expect(layer.offsetX).toBe(0);
  });

  test('upright phone: full height, art keeps 16:9 and is centred', () => {
    const Layer = loadLayer();
    const layer = new Layer(img, 390, 844, 0);
    expect(layer.height).toBe(844);
    expect(layer.width).toBe(Math.round(844 * 16 / 9));
    expect(layer.offsetX).toBe(Math.round((390 - layer.width) / 2));
    const ctx = { drawImage: jest.fn() };
    layer.draw(ctx);
    const [, x, , w] = ctx.drawImage.mock.calls[0];
    expect(x).toBeLessThan(0);
    expect(x + w).toBeGreaterThan(390);
  });

  test('refits on resize (rotate the phone)', () => {
    const Layer = loadLayer();
    const layer = new Layer(img, 390, 844, 0);
    layer.fitTo(844, 390);
    expect(layer.width).toBe(844);
    expect(layer.height).toBe(390);
    expect(layer.offsetX).toBe(0);
  });
});
