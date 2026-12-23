'use strict';

const { Size, ScoreSystem } = require('../index.js');
const { Game } = require('../src/Game');
const { GAMEPLAY_PROFILE_MOBILE, GAMEPLAY_PROFILE_MOBILE_PORTRAIT, GAMEPLAY_PROFILE_DESKTOP } = global;

// Minimal Game: only what resize() and _updateCamera() touch.
function makeGame(playerX = 100, playerW = 250) {
  const g = Object.create(Game.prototype);
  g._layers = [];
  g._size = new Size(844, 390);
  g._player = {
    getPosition: () => ({ getX: () => playerX, getY: () => 0 }),
    getSize: () => ({ getWidth: () => playerW, getHeight: () => 200 }),
  };
  g._applyProfileScales = () => {};
  g._clampPlayerToBounds = () => {};
  g.setX = x => { playerX = x; };
  return g;
}

describe('Portrait camera window (ADR-0064)', () => {
  test('upright phone: sea is 16:9 wide, the screen is a window into it', () => {
    const g = makeGame();
    g.resize(new Size(844, 390), GAMEPLAY_PROFILE_MOBILE_PORTRAIT);
    expect(g.getViewSize().getWidth()).toBe(390);
    expect(g.getSize().getWidth()).toBe(Math.round(844 * 16 / 9));
    expect(g.getSize().getHeight()).toBe(844);
  });

  test('landscape and desktop: sea and screen are the same size, camera stays at 0', () => {
    for (const [profile, w, h] of [[GAMEPLAY_PROFILE_MOBILE, 844, 390], [GAMEPLAY_PROFILE_DESKTOP, 1280, 720]]) {
      const g = makeGame(600);
      g.resize(new Size(h, w), profile);
      expect(g.getSize()).toBe(g.getViewSize());
      expect(g.getCameraX()).toBe(0);
    }
  });

  test('camera centres the boat, clamped to the ends of the sea', () => {
    const g = makeGame(20);
    g.resize(new Size(844, 390), GAMEPLAY_PROFILE_MOBILE_PORTRAIT);
    expect(g.getCameraX()).toBe(0);                      // left end (boat centre 145 < 195)
    const worldW = g.getSize().getWidth();
    g.setX(700); g._updateCamera(true);
    expect(g.getCameraX()).toBe(700 + 125 - 195);        // boat centred
    g.setX(worldW - 250); g._updateCamera(true);
    expect(g.getCameraX()).toBe(worldW - 390);           // right end
  });

  test('camera eases toward the boat instead of jumping', () => {
    const g = makeGame(100);
    g.resize(new Size(844, 390), GAMEPLAY_PROFILE_MOBILE_PORTRAIT);
    g.setX(700);
    g._updateCamera();
    const first = g.getCameraX();
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(630);
    for (let i = 0; i < 200; i++) g._updateCamera();
    expect(g.getCameraX()).toBe(630);
  });

  test('score popups shift with the camera (they live in the sea)', () => {
    global.document = global.document || { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
    const s = new ScoreSystem();
    s._animations.push({ text: '+10', x: 700, y: 300, alpha: 1 });
    const texts = [];
    const ctx = {
      save() {}, restore() {}, strokeText() {}, fillText: (t, x) => texts.push([t, x]),
      set font(v) {}, set textAlign(v) {}, set lineWidth(v) {}, set strokeStyle(v) {}, set fillStyle(v) {},
      set globalAlpha(v) {}, set shadowBlur(v) {}, set shadowColor(v) {},
    };
    s.setCameraX(600);
    s.draw(ctx, 390);
    expect(texts.find(t => t[0] === '+10')[1]).toBe(100);
    s.destroy();
  });
});

test('restart in portrait keeps the clock on screen (sized to the view, not the sea)', () => {
  global.document = global.document || { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
  const { TimerSystem } = require('../index.js');
  const g = makeGame(700);
  g.resize(new Size(844, 390), GAMEPLAY_PROFILE_MOBILE_PORTRAIT);
  g._ctx = {};
  // the bit of _initRoundState that builds the clock
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'Game.js'), 'utf8');
  expect(src).toMatch(/new TimerSystem\(this\._ctx, this\._viewSize \|\| this\._size/);
  const t = new TimerSystem({}, g._viewSize || g._size, 120);
  const b = t.getBounds();
  expect(b.x + b.w).toBeLessThanOrEqual(390);
});
