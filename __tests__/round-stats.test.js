'use strict';

const { RoundStats, ScoreSystem } = require('../index.js');
const { EVENT_COMBO_CHANGED, EVENT_HELM_COMPLETED } = require('../src/constants');

const scoreMap = { Tuna: 250, Shark: 500, Shoe: -5, MessageBottle: 0, AnglerFlish: 400 };

describe('RoundStats bookkeeping (ADR-0057)', () => {
  test('counts catches and trash, keeps the best catch by base score, ignores neutral pickups', () => {
    const rs = new RoundStats({ scoreMap, previousBest: 0 });
    ['Tuna', 'Shoe', 'Shark', 'MessageBottle', 'Tuna', 'Unknown'].forEach(t => rs.recordCapture(t));
    const s = rs.summary(1000);
    expect(s.catches).toBe(3);
    expect(s.trash).toBe(1);
    expect(s.best).toEqual({ name: 'Shark', points: 500 });
  });

  test('tracks the highest combo reached and helms completed', () => {
    const rs = new RoundStats({ scoreMap });
    rs.recordCombo(2); rs.recordCombo(3); rs.recordCombo(1);
    rs._onHelm(); rs._onHelm();
    const s = rs.summary(0);
    expect(s.maxCombo).toBe(3);
    expect(s.helms).toBe(2);
  });

  test('new record only when beating the best from before the round', () => {
    expect(new RoundStats({ scoreMap, previousBest: 1500 }).summary(1500).newRecord).toBe(false);
    expect(new RoundStats({ scoreMap, previousBest: 1500 }).summary(1501).newRecord).toBe(true);
    expect(new RoundStats({ scoreMap, previousBest: 0 }).summary(0).newRecord).toBe(false);
  });

  test('readable fish names', () => {
    expect(RoundStats.displayName('AnglerFlish')).toBe('Angler Fish');
    expect(RoundStats.displayName('HammerHeadShark')).toBe('Hammerhead');
    expect(RoundStats.displayName('ClownFish')).toBe('Clown Fish');
    expect(RoundStats.displayName('Tuna')).toBe('Tuna');
  });

  test('summary lines: record first, then score, best catch and counters', () => {
    const lines = RoundStats.lines({ score: 2100, catches: 9, trash: 2, best: { name: 'Shark', points: 500 }, maxCombo: 3, helms: 1, newRecord: true });
    expect(lines.map(l => l.text)).toEqual([
      'NEW RECORD!', 'Score 2100', 'Best catch: Shark (+500)', 'Catches 9   Trash 2', 'Max combo x3   Helms 1',
    ]);
    expect(lines[0].highlight).toBe(true);
    const none = RoundStats.lines({ score: 0, catches: 0, trash: 0, best: null, maxCombo: 1, helms: 0, newRecord: false });
    expect(none[0].text).toBe('Score 0');
    expect(none[1].text).toBe('Best catch: -');
  });

  test('listens to the real events and stops after destroy()', () => {
    const saved = global.document;
    const listeners = {};
    global.document = {
      addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
      removeEventListener: (t, f) => { listeners[t] = (listeners[t] || []).filter(x => x !== f); },
    };
    try {
      const rs = new RoundStats({ scoreMap });
      listeners[EVENT_ENEMY_CAPTURED].forEach(f => f({ detail: { enemyType: 'Tuna' } }));
      listeners[EVENT_COMBO_CHANGED].forEach(f => f({ detail: { multiplier: 2 } }));
      listeners[EVENT_HELM_COMPLETED].forEach(f => f({}));
      expect(rs.summary(250)).toMatchObject({ catches: 1, maxCombo: 2, helms: 1 });
      rs.destroy();
      expect(listeners[EVENT_ENEMY_CAPTURED]).toHaveLength(0);
    } finally {
      global.document = saved;
    }
  });
});

describe('ScoreSystem keeps the best from before the round', () => {
  test('getStartingHighScore does not move while the score climbs', () => {
    const ss = new ScoreSystem();
    const start = ss.getStartingHighScore();
    ss._handleCapture({ detail: { enemyType: 'Lobster', x: 0, y: 0 } });
    expect(ss.getStartingHighScore()).toBe(start);
  });
});

describe('Game result screen draws the summary', () => {
  test('title moves up and summary lines are drawn under it', () => {
    const { Game } = require('../src/Game');
    const game = Object.create(Game.prototype);
    game._size = new Size(720, 1280);
    game._gameResult = 'win';
    game._resultElapsed = 0;
    game._profile = { hudScale: 1 };
    game._scoreSystem = { getScore: () => 2100 };
    game._roundStats = new RoundStats({ scoreMap, previousBest: 0 });
    game._roundStats.recordCapture('Shark');
    const texts = [];
    game._ctx = {
      save() {}, restore() {}, fillRect() {}, strokeText() {},
      fillText: (t, x, y) => texts.push([t, y]),
    };
    game._drawGameResult();
    expect(texts[0][0]).toBe('YOU WIN!');
    expect(texts[0][1]).toBeLessThan(720 / 2);
    const rest = texts.slice(1).map(t => t[0]);
    expect(rest).toContain('NEW RECORD!');
    expect(rest).toContain('Best catch: Shark (+500)');
    expect(texts[texts.length - 1][1]).toBeGreaterThan(texts[0][1]);
  });
});
