'use strict';

const { ScoreSystem, HelmMeter, TelescopePowerUp } = require('../index.js');
const { TuningPanel, TUNING_FIELDS, TUNING_STORAGE_KEY } = require('../src/TuningPanel');
const {
  TUNING, TUNING_DEFAULTS, GAME_NEEDED_SCORE, COMBO_CATCHES_PER_LEVEL, COMBO_MAX_MULTIPLIER,
  HELM_SLOTS, HELM_MIN_SCORE, HELM_BONUS_SECONDS, HOOK_STRUGGLE_REEL_POWER, TELESCOPE_DURATION_FRAMES, ROUND_DURATION_SECONDS, GOAL_STEP_PER_LEVEL, DEPTH_DARKNESS,
} = require('../src/constants');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: k => { delete data[k]; },
  };
}

afterEach(() => Object.assign(TUNING, TUNING_DEFAULTS));

describe('TUNING defaults (ADR-0053)', () => {
  test('mirror the constants exactly', () => {
    expect(TUNING_DEFAULTS).toEqual({
      goalScore: GAME_NEEDED_SCORE,
      goalStep: GOAL_STEP_PER_LEVEL,
      roundSeconds: ROUND_DURATION_SECONDS,
      comboPerLevel: COMBO_CATCHES_PER_LEVEL,
      comboMax: COMBO_MAX_MULTIPLIER,
      helmSlots: HELM_SLOTS,
      helmMinScore: HELM_MIN_SCORE,
      helmBonusSeconds: HELM_BONUS_SECONDS,
      reelPower: HOOK_STRUGGLE_REEL_POWER,
      telescopeSeconds: TELESCOPE_DURATION_FRAMES / 60,
      depthDarkness: DEPTH_DARKNESS,
    });
    expect(Object.isFrozen(TUNING_DEFAULTS)).toBe(true);
    expect(Object.isFrozen(TUNING)).toBe(false);
  });

  test('every tunable has a panel field, and every default sits inside its range', () => {
    expect(TUNING_FIELDS.map(f => f.key).sort()).toEqual(Object.keys(TUNING_DEFAULTS).sort());
    TUNING_FIELDS.forEach(f => {
      expect(TUNING_DEFAULTS[f.key]).toBeGreaterThanOrEqual(f.min);
      expect(TUNING_DEFAULTS[f.key]).toBeLessThanOrEqual(f.max);
    });
  });
});

describe('TuningPanel helpers', () => {
  const goal = TUNING_FIELDS.find(f => f.key === 'goalScore');

  test('clamp keeps values in range and on the step', () => {
    expect(TuningPanel.clamp(goal, 99999)).toBe(goal.max);
    expect(TuningPanel.clamp(goal, 1)).toBe(goal.min);
    expect(TuningPanel.clamp(goal, 2549)).toBe(2500);
    expect(TuningPanel.clamp(goal, 'abc')).toBe(TUNING_DEFAULTS.goalScore);
  });

  test('save / load round-trip, clamped, ignoring junk', () => {
    const storage = memoryStorage();
    TUNING.goalScore = 3000;
    TUNING.comboMax = 5;
    TuningPanel.save(storage);
    Object.assign(TUNING, TUNING_DEFAULTS);
    TuningPanel.load(storage);
    expect(TUNING.goalScore).toBe(3000);
    expect(TUNING.comboMax).toBe(5);

    const bad = memoryStorage({ [TUNING_STORAGE_KEY]: JSON.stringify({ goalScore: 1e9, nope: 1 }) });
    TuningPanel.load(bad);
    expect(TUNING.goalScore).toBe(goal.max);
    expect(TUNING.nope).toBeUndefined();
    expect(() => TuningPanel.load(memoryStorage({ [TUNING_STORAGE_KEY]: '{oops' }))).not.toThrow();
  });

  test('reset restores defaults and forgets the saved values', () => {
    const storage = memoryStorage();
    TUNING.reelPower = 40;
    TuningPanel.save(storage);
    TuningPanel.reset(storage);
    expect(TUNING.reelPower).toBe(TUNING_DEFAULTS.reelPower);
    expect(storage.getItem(TUNING_STORAGE_KEY)).toBeNull();
  });

  test('toCode lists only changed values, grouped by file, telescope in frames', () => {
    expect(TuningPanel.toCode()).toBe('// No changes from the defaults.');
    TUNING.goalScore = 2500;
    TUNING.roundSeconds = 90;
    TUNING.telescopeSeconds = 12;
    const code = TuningPanel.toCode();
    expect(code).toContain('// src/constants.js');
    expect(code).toContain('const GAME_NEEDED_SCORE = 2500;');
    expect(code).toContain('const TELESCOPE_DURATION_FRAMES = 720;');
    expect(code).toContain('const ROUND_DURATION_SECONDS = 90;');
    expect(code).not.toContain('TimerSystem');
    expect(code).not.toContain('COMBO');
  });
});

describe('gameplay reads TUNING at use time', () => {
  test('combo multiplier follows TUNING live', () => {
    const ss = new ScoreSystem();
    TUNING.comboPerLevel = 1;
    TUNING.comboMax = 5;
    ss._handleCapture({ detail: { enemyType: 'Tuna' } });
    ss._handleCapture({ detail: { enemyType: 'Tuna' } });
    expect(ss.getMultiplier()).toBe(2);
    expect(ss.getNextMultiplier()).toBe(3);
  });

  test('a new helm meter (next round) uses the tuned slots and threshold', () => {
    TUNING.helmSlots = 6;
    TUNING.helmMinScore = 300;
    const m = new HelmMeter({ image: null });
    expect(m._slots).toBe(6);
    expect(m.counts('Tuna')).toBe(false);
    expect(m.counts('Crab')).toBe(true);
    m.destroy();
  });

  test('telescope duration follows TUNING when activated', () => {
    TUNING.telescopeSeconds = 3;
    const t = new TelescopePowerUp({ image: null });
    t.activate();
    expect(t._frames).toBe(180);
    t.destroy();
  });
});

describe('CodeRabbit follow-ups on #12', () => {
  test('round length has one source: TimerSystem default and TUNING both use ROUND_DURATION_SECONDS', () => {
    const { TimerSystem } = require('../index.js');
    const ts = new TimerSystem({}, new Size(720, 1280));
    expect(ts._initialMs).toBe(ROUND_DURATION_SECONDS * 1000);
    expect(TUNING_DEFAULTS.roundSeconds).toBe(ROUND_DURATION_SECONDS);
    const field = TUNING_FIELDS.find(f => f.key === 'roundSeconds');
    expect(field.code).toContain('ROUND_DURATION_SECONDS');
    expect(field.file).toBe('src/constants.js');
    ts.destroy();
  });

  test('restart is refused while canRestart() says no (portrait block)', () => {
    const onRestart = jest.fn();
    let paused = true;
    const panel = new TuningPanel({ onRestart, canRestart: () => !paused });
    expect(panel.restart()).toBe(false);
    expect(onRestart).not.toHaveBeenCalled();
    paused = false;
    expect(panel.restart()).toBe(true);
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  test('focus entering the panel releases held game input', () => {
    const listeners = {};
    const el = () => ({
      appendChild: jest.fn(), addEventListener: jest.fn((t, f) => { (listeners[t] = listeners[t] || []).push(f); }),
      classList: { toggle: jest.fn() }, set textContent(v) {}, style: {},
    });
    const doc = { createElement: () => el(), body: { appendChild: jest.fn() } };
    const onFocus = jest.fn();
    new TuningPanel({ document: doc, onFocus }).mount();
    (listeners.focusin || []).forEach(f => f());
    expect(onFocus).toHaveBeenCalled();
  });
});
