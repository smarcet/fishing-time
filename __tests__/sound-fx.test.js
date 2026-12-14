'use strict';

const { SoundFx, AudioSystem, ScoreSystem } = require('../index.js');
const { EVENT_COMBO_CHANGED, COMBO_CATCHES_PER_LEVEL } = require('../src/constants');

function fakeAudioContext() {
  const tones = [];
  const param = () => ({ value: 0, setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() });
  const ctx = {
    tones,
    state: 'suspended',
    currentTime: 0,
    destination: {},
    resume: jest.fn(function () { this.state = 'running'; }),
    createGain: () => ({ gain: param(), connect: jest.fn() }),
    createOscillator: () => {
      const osc = { type: '', frequency: param(), connect: jest.fn(), start: jest.fn(), stop: jest.fn() };
      tones.push(osc);
      return osc;
    },
  };
  return ctx;
}

function make(scoreMap) {
  const ctx = fakeAudioContext();
  const fx = new SoundFx({ createContext: () => ctx, rng: () => 0.5, scoreMap });
  return { fx, ctx };
}

describe('SoundFx unlock (ADR-0054)', () => {
  test('silent no-op until unlocked by a gesture', () => {
    const { fx, ctx } = make();
    fx.helm();
    expect(ctx.tones).toHaveLength(0);
    expect(fx.isReady()).toBe(false);
  });

  test('unlock creates the context once and resumes it', () => {
    let created = 0;
    const ctx = fakeAudioContext();
    const fx = new SoundFx({ createContext: () => { created++; return ctx; } });
    expect(fx.unlock()).toBe(true);
    fx.unlock();
    expect(created).toBe(1);
    expect(ctx.resume).toHaveBeenCalled();
    expect(fx.isReady()).toBe(true);
  });

  test('no Web Audio support: unlock fails quietly and sounds stay silent', () => {
    const fx = new SoundFx({ createContext: () => null });
    expect(fx.unlock()).toBe(false);
    expect(() => fx.helm()).not.toThrow();
  });
});

describe('SoundFx sounds', () => {
  test('each effect schedules notes', () => {
    const { fx, ctx } = make();
    fx.unlock();
    fx.helm(); expect(ctx.tones.length).toBe(4);
    fx.prize(); expect(ctx.tones.length).toBe(7);
    fx.telescope(); expect(ctx.tones.length).toBe(9);
  });

  test('combo: longer arpeggio for higher levels, a drop when broken, nothing if unchanged', () => {
    const { fx, ctx } = make();
    fx.unlock();
    fx.combo({ multiplier: 2, previous: 1 });
    const x2 = ctx.tones.length;
    fx.combo({ multiplier: 3, previous: 2 });
    expect(ctx.tones.length - x2).toBeGreaterThan(x2);
    const before = ctx.tones.length;
    fx.combo({ multiplier: 1, previous: 3 });
    expect(ctx.tones.length - before).toBe(1);
    fx.combo({ multiplier: 2, previous: 2 });
    expect(ctx.tones.length - before).toBe(1);
  });

  test('capture: coin jingle only for valuable catches, more for bigger fish, telescope sweep', () => {
    const { fx, ctx } = make({ Small: 25, Tuna: 250, Boss: 1200 });
    fx.unlock();
    fx._capture({ enemyType: 'Small' });
    expect(ctx.tones).toHaveLength(0);
    fx._capture({ enemyType: 'Tuna' });
    const tuna = ctx.tones.length;
    fx._capture({ enemyType: 'Boss' });
    expect(ctx.tones.length - tuna).toBeGreaterThan(tuna);
    expect(ctx.tones.length - tuna).toBeLessThanOrEqual(6);
    const t = ctx.tones.length;
    fx._capture({ enemyType: 'Telescope' });
    expect(ctx.tones.length - t).toBe(2);
  });
});

describe('AudioSystem capture sounds (ADR-0054)', () => {
  test('trash and stings use the previously unused files', () => {
    expect(AudioSystem.captureSound('Shoe')).toBe('sfx/trash.mp3');
    expect(AudioSystem.captureSound('DiscardedBottle')).toBe('sfx/trash.mp3');
    expect(AudioSystem.captureSound('JellyFish')).toBe('sfx/bzzt.mp3');
    expect(AudioSystem.captureSound('Barracuda')).toBe('sfx/bzzt.mp3');
    expect(AudioSystem.captureSound('Tuna')).toBe('sfx/fish.mp3');
    expect(AudioSystem.captureSound('MessageBottle')).toBe('sfx/fish.mp3');
  });
});

describe('ScoreSystem announces combo changes', () => {
  test('fires on level up and on a broken combo, not on every catch', () => {
    const saved = global.document;
    const events = [];
    global.document = { addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: e => events.push(e) };
    try {
      const ss = new ScoreSystem();
      const tuna = () => ss._handleCapture({ detail: { enemyType: 'Tuna', x: 0, y: 0 } });
      for (let i = 0; i < COMBO_CATCHES_PER_LEVEL - 1; i++) tuna();
      expect(events.filter(e => e.type === EVENT_COMBO_CHANGED)).toHaveLength(0);
      tuna();   // next catch would be x2
      let combo = events.filter(e => e.type === EVENT_COMBO_CHANGED);
      expect(combo).toHaveLength(1);
      expect(combo[0].detail).toEqual({ multiplier: 2, previous: 1 });
      ss._handleCapture({ detail: { enemyType: 'Shoe', x: 0, y: 0 } });
      combo = events.filter(e => e.type === EVENT_COMBO_CHANGED);
      expect(combo[1].detail).toEqual({ multiplier: 1, previous: 2 });
      ss._handleEscape({ detail: { enemyType: 'Tuna', x: 0, y: 0 } });   // already x1
      expect(events.filter(e => e.type === EVENT_COMBO_CHANGED)).toHaveLength(2);
    } finally {
      global.document = saved;
    }
  });
});
