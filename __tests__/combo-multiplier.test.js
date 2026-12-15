'use strict';

const { ScoreSystem, SCORE_MAP } = require('../index.js');
const { COMBO_CATCHES_PER_LEVEL, COMBO_MAX_MULTIPLIER } = require('../src/constants');

const catchFish = (ss, type = 'Tuna') => ss._handleCapture({ detail: { enemyType: type, x: 0, y: 0 } });

describe('combo multiplier (ADR-0044)', () => {
  test('config is sane', () => {
    expect(COMBO_CATCHES_PER_LEVEL).toBeGreaterThan(0);
    expect(COMBO_MAX_MULTIPLIER).toBeGreaterThanOrEqual(1);
  });

  test('first catches of a streak score x1', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL; i++) catchFish(ss);
    expect(ss.getScore()).toBe(SCORE_MAP.Tuna * COMBO_CATCHES_PER_LEVEL);
  });

  test('the catch after a full level scores x2', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL; i++) catchFish(ss);
    const before = ss.getScore();
    catchFish(ss);
    expect(ss.getScore() - before).toBe(SCORE_MAP.Tuna * 2);
  });

  test('multiplier is capped at COMBO_MAX_MULTIPLIER', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL * (COMBO_MAX_MULTIPLIER + 3); i++) catchFish(ss);
    const before = ss.getScore();
    catchFish(ss);
    expect(ss.getScore() - before).toBe(SCORE_MAP.Tuna * COMBO_MAX_MULTIPLIER);
  });

  test('trash resets the streak and is never multiplied', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL * 2; i++) catchFish(ss);
    const before = ss.getScore();
    catchFish(ss, 'Shoe');
    expect(ss.getScore() - before).toBe(SCORE_MAP.Shoe);
    expect(ss.getStreak()).toBe(0);
    expect(ss.getNextMultiplier()).toBe(1);
  });

  test('an escape resets the streak and its penalty is not multiplied', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL * 2; i++) catchFish(ss);
    const before = ss.getScore();
    ss._handleEscape({ detail: { enemyType: 'Tuna', x: 0, y: 0 } });
    expect(ss.getScore() - before).toBe(-Math.floor(SCORE_MAP.Tuna / 2));
    expect(ss.getStreak()).toBe(0);
  });

  test.each(['Barracuda', 'JellyFish'])('a %s escape resets the streak without any score change', (type) => {
    const ss = new ScoreSystem();
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL; i++) catchFish(ss);
    const before = ss.getScore();
    const popups = ss._animations.length;
    ss._handleEscape({ detail: { enemyType: type, x: 0, y: 0 } });
    expect(ss.getStreak()).toBe(0);
    expect(ss.getNextMultiplier()).toBe(1);
    expect(ss.getScore()).toBe(before);
    expect(ss._animations.length).toBe(popups);
  });

  test('popup text shows the multiplier only when > 1', () => {
    const ss = new ScoreSystem();
    for (let i = 0; i <= COMBO_CATCHES_PER_LEVEL; i++) catchFish(ss);
    const texts = ss._animations.map(a => a.text);
    expect(texts[0]).toBe(`+${SCORE_MAP.Tuna}`);
    expect(texts[texts.length - 1]).toBe(`+${SCORE_MAP.Tuna * 2} x2`);
  });

  test('getNextMultiplier previews the next catch', () => {
    const ss = new ScoreSystem();
    expect(ss.getNextMultiplier()).toBe(1);
    for (let i = 0; i < COMBO_CATCHES_PER_LEVEL; i++) catchFish(ss);
    expect(ss.getNextMultiplier()).toBe(2);
  });

  describe('HUD', () => {
    const ctx = () => ({
      save: jest.fn(), restore: jest.fn(), fillText: jest.fn(), strokeText: jest.fn(),
      font: '', textAlign: '', lineWidth: 0, strokeStyle: '', fillStyle: '',
      globalAlpha: 1, shadowBlur: 0, shadowColor: '',
    });

    test('hides the combo line with no active combo', () => {
      const ss = new ScoreSystem();
      const c = ctx();
      ss.draw(c, 800);
      expect(c.fillText.mock.calls.some(([t]) => String(t).startsWith('Combo'))).toBe(false);
    });

    test('shows the next multiplier once a level is reached', () => {
      const ss = new ScoreSystem();
      for (let i = 0; i < COMBO_CATCHES_PER_LEVEL; i++) catchFish(ss);
      ss._animations = [];
      const c = ctx();
      ss.draw(c, 800);
      expect(c.fillText).toHaveBeenCalledWith('Combo x2', 780, 175);
    });
  });
});
