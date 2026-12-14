'use strict';

// Opens a captured message bottle (ADR-0049): picks one of MESSAGE_BOTTLE_PRIZES
// at random (weighted) and asks the owning system to grant it:
//   points -> EVENT_BONUS_POINTS (ScoreSystem)
//   time   -> EVENT_BONUS_TIME   (TimerSystem)
// Prizes are flat: the combo multiplier never applies to them.

class MessageBottleReward {
  constructor(options = {}) {
    this._prizes = options.prizes || MESSAGE_BOTTLE_PRIZES;
    this._rng = options.rng || Math.random;
    this._handleCapture = (e) => {
      const d = (e && e.detail) || {};
      if (d.enemyType !== FISH_CLASS_MESSAGE_BOTTLE) return;
      this.open(d.x ?? 0, d.y ?? 0);
    };
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }

  pick() {
    const total = this._prizes.reduce((sum, p) => sum + p.weight, 0);
    let target = this._rng() * total;
    for (const prize of this._prizes) {
      target -= prize.weight;
      if (target < 0) return prize;
    }
    return this._prizes[this._prizes.length - 1];
  }

  open(x, y) {
    const prize = this.pick();
    if (typeof document === 'undefined' || !document.dispatchEvent) return prize;
    if (prize.kind === 'points') {
      document.dispatchEvent(new CustomEvent(EVENT_BONUS_POINTS, {
        detail: { points: prize.amount, x, y, label: 'BOTTLE' },
      }));
    } else if (prize.kind === 'time') {
      document.dispatchEvent(new CustomEvent(EVENT_BONUS_TIME, {
        detail: { seconds: prize.amount, x, y },
      }));
    }
    return prize;
  }

  destroy() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MessageBottleReward };
}
