'use strict';

require('../index.js');
const { Haptics } = require('../src/Haptics');

function makeDoc() {
  const l = {};
  return {
    addEventListener: (t, f) => { (l[t] = l[t] || []).push(f); },
    removeEventListener: (t, f) => { l[t] = (l[t] || []).filter(x => x !== f); },
    fire: (t, detail) => (l[t] || []).forEach(f => f({ detail })),
    count: t => (l[t] || []).length,
  };
}

const defs = [
  { id: 'clown_fish', className: 'ClownFish', strength: 5 },
  { id: 'tuna', className: 'Tuna', strength: 30 },
  { id: 'lobster', className: 'Lobster', strength: 50 },
];
const scoreMap = { ClownFish: 5, Tuna: 250, Lobster: 1200, Octopus: 100, Shoe: -5 };

function setup({ touch = 1, muted = false, reduced = false, vibrate = true } = {}) {
  const doc = makeDoc();
  global.document = doc;
  const nav = { maxTouchPoints: touch, vibrate: vibrate ? jest.fn(() => true) : undefined };
  const win = { matchMedia: () => ({ matches: reduced }) };
  const h = new Haptics({ navigator: nav, window: win, isMuted: () => muted, definitions: defs, scoreMap, bossClasses: ['Lobster'] });
  return { h, nav, doc };
}

afterEach(() => { delete global.document; });

describe('Haptics during the catch fight (ADR-0068)', () => {
  test('short buzz on hook, then the fight starts', () => {
    const { h, nav, doc } = setup();
    doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'Tuna' });
    expect(nav.vibrate).toHaveBeenLastCalledWith([35]);
    expect(h.isFighting()).toBe(true);
  });

  test('pulses get faster and longer as the fish nears escape', () => {
    const { h, doc } = setup();
    doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'ClownFish' });
    doc.fire(EVENT_REEL_POWER_CHANGED, { power: 1 });
    const calmInterval = h.getInterval(), calmPulse = h.getPulse();
    doc.fire(EVENT_REEL_POWER_CHANGED, { power: 0.1 });
    expect(h.getInterval()).toBeLessThan(calmInterval);
    expect(h.getPulse()).toBeGreaterThan(calmPulse);
  });

  test('a strong fish shakes harder than a weak one at the same danger', () => {
    const a = setup(); a.doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'ClownFish' }); a.doc.fire(EVENT_REEL_POWER_CHANGED, { power: 0.5 });
    const b = setup(); b.doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'Lobster' }); b.doc.fire(EVENT_REEL_POWER_CHANGED, { power: 0.5 });
    expect(b.h.getIntensity()).toBeGreaterThan(a.h.getIntensity());
  });

  test('update() fires a pulse once the interval has passed', () => {
    const { h, nav, doc } = setup();
    doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'Tuna' });
    nav.vibrate.mockClear();
    h.update(100);
    expect(nav.vibrate).not.toHaveBeenCalled();
    h.update(h.getInterval());
    expect(nav.vibrate).toHaveBeenCalledWith(h.getPulse());
  });

  test('catch patterns scale with the prize; the boss gets the biggest', () => {
    const { nav, doc } = setup();
    doc.fire(EVENT_ENEMY_CAPTURED, { enemyType: 'ClownFish' });
    const small = nav.vibrate.mock.calls.at(-1)[0];
    doc.fire(EVENT_ENEMY_CAPTURED, { enemyType: 'Tuna' });
    const big = nav.vibrate.mock.calls.at(-1)[0];
    doc.fire(EVENT_ENEMY_CAPTURED, { enemyType: 'Lobster' });
    const boss = nav.vibrate.mock.calls.at(-1)[0];
    const total = p => p.reduce((a, b) => a + b, 0);
    expect(total(big)).toBeGreaterThan(total(small));
    expect(total(boss)).toBeGreaterThan(total(big));
  });

  test('trash and net extras do not buzz', () => {
    const { nav, doc } = setup();
    doc.fire(EVENT_ENEMY_CAPTURED, { enemyType: 'Shoe' });
    doc.fire(EVENT_ENEMY_CAPTURED, { enemyType: 'Tuna', netted: true });
    expect(nav.vibrate).not.toHaveBeenCalled();
  });

  test('escape: long buzz and the fight ends (vibration cancelled)', () => {
    const { h, nav, doc } = setup();
    doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'Tuna' });
    doc.fire(EVENT_ENEMY_ESCAPED, { enemyType: 'Tuna' });
    expect(nav.vibrate).toHaveBeenCalledWith(0);
    expect(nav.vibrate).toHaveBeenLastCalledWith([220]);
    expect(h.isFighting()).toBe(false);
  });

  test('boss entrance buzzes', () => {
    const { nav, doc } = setup();
    doc.fire(EVENT_BOSS_APPEARED, { enemyType: 'Lobster' });
    expect(nav.vibrate).toHaveBeenCalledWith([80, 70, 80, 70, 220]);
  });

  test.each([
    ['muted', { muted: true }],
    ['desktop (no touch)', { touch: 0 }],
    ['reduced motion', { reduced: true }],
  ])('silent when %s', (_, opts) => {
    const { h, nav, doc } = setup(opts);
    doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'Tuna' });
    h.update(5000);
    expect(nav.vibrate).not.toHaveBeenCalled();
  });

  test('no Vibration API (iPhone Safari): harmless no-op', () => {
    const { h, doc } = setup({ vibrate: false });
    expect(h.isSupported()).toBe(false);
    expect(() => { doc.fire(EVENT_ENEMY_HOOKED, { enemyType: 'Tuna' }); h.update(5000); h.stop(); }).not.toThrow();
  });

  test('destroy removes every listener', () => {
    const { h, doc } = setup();
    h.destroy();
    [EVENT_ENEMY_HOOKED, EVENT_REEL_POWER_CHANGED, EVENT_HOOK_IDLE, EVENT_ENEMY_CAPTURED, EVENT_ENEMY_ESCAPED, EVENT_BOSS_APPEARED]
      .forEach(t => expect(doc.count(t)).toBe(0));
  });
});
