'use strict';

const { Size, ReelPowerBar } = require('../index.js');
const { Game } = require('../src/Game');
const { GAMEPLAY_PROFILE_MOBILE, GAMEPLAY_PROFILE_MOBILE_PORTRAIT } = global;

function makeCtx() {
  const calls = [];
  const rec = name => (...a) => calls.push([name, ...a]);
  return {
    calls,
    save: rec('save'), restore: rec('restore'), translate: rec('translate'), scale: rec('scale'),
    fillRect: rec('fillRect'), fillText: rec('fillText'),
    set fillStyle(v) {}, set font(v) {},
  };
}

describe('Portrait view (ADR-0063)', () => {
  test('portrait profile extends the landscape mobile one', () => {
    expect(GAMEPLAY_PROFILE_MOBILE_PORTRAIT).toMatchObject({
      name: 'mobile-portrait', isPortrait: true, isMobile: true,
      spriteScale: GAMEPLAY_PROFILE_MOBILE.spriteScale,
      hudScale: GAMEPLAY_PROFILE_MOBILE.hudScale,
    });
    expect(GAMEPLAY_PROFILE_MOBILE_PORTRAIT.playerWaterlineFactor).toBeGreaterThan(0.2);
    expect(GAMEPLAY_PROFILE_MOBILE.playerWaterlineFactor).toBeUndefined();
  });

  test('the boat hull lands on the waterline and follows the screen height', () => {
    const fake = { _profile: GAMEPLAY_PROFILE_MOBILE_PORTRAIT, _size: new Size(844, 390) };
    const tall = Game.prototype._resolvePlayerYOffset.call(fake);
    fake._size = new Size(932, 430);
    const taller = Game.prototype._resolvePlayerYOffset.call(fake);
    expect(Math.abs((taller - tall) - (932 - 844) * 0.30)).toBeLessThanOrEqual(1);
    // well below the landscape offset (which keeps the boat near the top)
    const land = Game.prototype._resolvePlayerYOffset.call({ _profile: GAMEPLAY_PROFILE_MOBILE, _size: new Size(390, 844) });
    expect(tall).toBeGreaterThan(land + 80);
  });

  test('tension bar keeps its default spot unless a layout is set', () => {
    const bar = new ReelPowerBar();
    bar._visible = true; bar._power = 0.5;
    const ctx = makeCtx();
    bar.draw(ctx);
    expect(ctx.calls.some(c => c[0] === 'translate' || c[0] === 'scale')).toBe(false);
    bar.destroy();
  });

  test('portrait layout moves the tension bar down and shrinks it', () => {
    const bar = new ReelPowerBar();
    bar.setLayout({ top: 84, scale: 0.8 });
    bar._visible = true; bar._power = 0.5;
    const ctx = makeCtx();
    bar.draw(ctx);
    const translates = ctx.calls.filter(c => c[0] === 'translate');
    expect(translates[0][2]).toBeGreaterThan(60);
    expect(ctx.calls.find(c => c[0] === 'scale')).toEqual(['scale', 0.8, 0.8]);
    bar.setLayout({});
    const ctx2 = makeCtx(); bar.draw(ctx2);
    expect(ctx2.calls.some(c => c[0] === 'translate')).toBe(false);
    bar.destroy();
  });
});

describe('Timer fades under the boat like the helm (ADR-0063)', () => {
  const { TimerSystem } = require('../index.js');
  function makeTimer(width = 1280) {
    global.document = global.document || { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
    return new TimerSystem({}, new Size(720, width), 120);
  }
  const step = (t, n = 40) => { for (let i = 0; i < n; i++) t.update(16); };

  test('stays opaque when the boat is away', () => {
    const t = makeTimer();
    t.setOccluder({ x: 0, y: 0, w: 200, h: 200 });
    step(t);
    expect(t.getAlpha()).toBe(1);
  });

  test('fades when the boat is under the clock and comes back after', () => {
    const t = makeTimer();
    const b = t.getBounds();
    t.setOccluder({ x: b.x - 50, y: b.y, w: 300, h: 200 });
    step(t);
    expect(t.getAlpha()).toBeCloseTo(0.35, 2);
    t.setOccluder({ x: 0, y: 0, w: 200, h: 200 });
    step(t);
    expect(t.getAlpha()).toBe(1);
  });

  test('ignores the transparent padding at the side of the boat sprite', () => {
    const t = makeTimer();
    const b = t.getBounds();
    // box ends just past the clock, but its last 12% is empty sprite padding
    t.setOccluder({ x: b.x - 12 - 300 + 30, y: b.y, w: 300, h: 200 });
    step(t);
    expect(t.getAlpha()).toBe(1);
  });
});

test('timer ignores the empty sky at the top of the boat sprite (portrait)', () => {
  const { TimerSystem } = require('../index.js');
  const t = new TimerSystem({}, new Size(844, 390), 120);
  t.setScale(0.42);
  const b = t.getBounds();
  // box top barely touches the clock; the hat starts a quarter of the box lower
  t.setOccluder({ x: 0, y: b.y + b.h - 5, w: 390, h: 200 });
  for (let i = 0; i < 40; i++) t.update(16);
  expect(t.getAlpha()).toBe(1);
});
