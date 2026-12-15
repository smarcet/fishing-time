'use strict';

const { Progression, ScoreSystem, RoundStats } = require('../index.js');
const { PROGRESSION_STORAGE_KEY } = require('../src/Progression');
const { TUNING, TUNING_DEFAULTS, GAME_NEEDED_SCORE, GOAL_STEP_PER_LEVEL } = require('../src/constants');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}

afterEach(() => Object.assign(TUNING, TUNING_DEFAULTS));

describe('Progression (ADR-0058)', () => {
  test('starts at level 1 with the base goal', () => {
    const p = new Progression({ storage: memoryStorage() });
    expect(p.getLevel()).toBe(1);
    expect(p.getGoal()).toBe(GAME_NEEDED_SCORE);
  });

  test('each level raises the goal by the step', () => {
    const p = new Progression({ storage: null });
    expect(p.goalFor(2)).toBe(GAME_NEEDED_SCORE + GOAL_STEP_PER_LEVEL);
    expect(p.goalFor(4)).toBe(GAME_NEEDED_SCORE + 3 * GOAL_STEP_PER_LEVEL);
  });

  test('a win advances and is remembered; a loss retries the same level', () => {
    const storage = memoryStorage();
    const p = new Progression({ storage });
    expect(p.recordResult('win')).toEqual({ won: true, playedLevel: 1, nextLevel: 2, nextGoal: p.goalFor(2) });
    expect(storage.data[PROGRESSION_STORAGE_KEY]).toBe('2');
    expect(p.recordResult('lose')).toEqual({ won: false, playedLevel: 2, nextLevel: 2, nextGoal: p.goalFor(2) });
    expect(new Progression({ storage }).getLevel()).toBe(2);
  });

  test('bad or missing saved values fall back to level 1', () => {
    expect(new Progression({ storage: memoryStorage({ [PROGRESSION_STORAGE_KEY]: 'abc' }) }).getLevel()).toBe(1);
    expect(new Progression({ storage: memoryStorage({ [PROGRESSION_STORAGE_KEY]: '0' }) }).getLevel()).toBe(1);
    const p = new Progression({ storage: memoryStorage({ [PROGRESSION_STORAGE_KEY]: '5' }) });
    p.resetToFirst();
    expect(p.getLevel()).toBe(1);
  });

  test('goal follows the tuning panel live', () => {
    const p = new Progression({ storage: null });
    TUNING.goalScore = 1000;
    TUNING.goalStep = 250;
    expect(p.goalFor(3)).toBe(1500);
  });
});

describe('HUD goal line', () => {
  const ctx = () => ({
    save: jest.fn(), restore: jest.fn(), fillText: jest.fn(), strokeText: jest.fn(),
    font: '', textAlign: '', lineWidth: 0, strokeStyle: '', fillStyle: '', globalAlpha: 1, shadowBlur: 0, shadowColor: '',
  });

  test('shows goal and level under Best, green once reached', () => {
    const ss = new ScoreSystem();
    ss.setGoal(2500, 2);
    const c = ctx();
    ss.draw(c, 800);
    expect(c.fillText).toHaveBeenCalledWith('Goal 2500 · Lv 2', 780, 130);
    ss._score = 3000;
    const styles = [];
    const c2 = ctx();
    c2.fillText = jest.fn(function (t) { styles.push([t, this.fillStyle]); });
    ss.draw(c2, 800);
    expect(styles.find(([t]) => t.startsWith('Goal'))[1]).toBe('#00ff44');
  });

  test('no goal set: no goal line', () => {
    const ss = new ScoreSystem();
    const c = ctx();
    ss.draw(c, 800);
    expect(c.fillText.mock.calls.some(([t]) => String(t).startsWith('Goal'))).toBe(false);
  });
});

describe('Game uses the level goal and reports what comes next', () => {
  const { Game } = require('../src/Game');

  function makeGame(score, level) {
    const game = Object.create(Game.prototype);
    game._gameResult = null;
    game._scoreSystem = { getScore: () => score };
    game._music = { fadeOut: jest.fn() };
    game._progression = new Progression({ storage: null });
    game._progression._level = level;
    return game;
  }

  test('time up judges against the current level goal, not the base goal', () => {
    const game = makeGame(GAME_NEEDED_SCORE + 200, 2);   // beats level 1, not level 2
    game._judgeRound();
    expect(game._gameResult).toBe('lose');
    expect(game._roundOutcome).toMatchObject({ won: false, playedLevel: 2, nextLevel: 2 });
    expect(game._music.fadeOut).toHaveBeenCalled();
  });

  test('a win advances the level once, even if time-up fires twice', () => {
    const game = makeGame(99999, 1);
    game._judgeRound();
    game._judgeRound();
    expect(game._gameResult).toBe('win');
    expect(game._progression.getLevel()).toBe(2);
  });

  test('the summary says what comes next', () => {
    const game = makeGame(3000, 1);
    game._size = new Size(720, 1280);
    game._resultElapsed = 0;
    game._profile = { hudScale: 1 };
    game._roundStats = new RoundStats({ previousBest: 99999 });
    game._judgeRound();
    const texts = [];
    game._ctx = { save() {}, restore() {}, fillRect() {}, strokeText() {}, fillText: t => texts.push(t) };
    game._drawGameResult();
    expect(texts).toContain(`Next: Level 2 · Goal ${GAME_NEEDED_SCORE + GOAL_STEP_PER_LEVEL}`);
  });
});
