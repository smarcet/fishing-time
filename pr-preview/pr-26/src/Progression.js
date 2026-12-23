'use strict';

// Level progression (ADR-0058). Winning a round moves to the next level, whose
// goal is TUNING.goalScore + (level - 1) * TUNING.goalStep; losing retries the
// same level. The current level is remembered between visits.

const PROGRESSION_STORAGE_KEY = 'fishingTime_level';

class Progression {
  constructor(options = {}) {
    this._storage = options.storage !== undefined
      ? options.storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    this._level = 1;
    try {
      const saved = this._storage ? parseInt(this._storage.getItem(PROGRESSION_STORAGE_KEY), 10) : NaN;
      if (Number.isFinite(saved) && saved >= 1) this._level = saved;
    } catch (e) { /* private mode */ }
  }

  getLevel() { return this._level; }

  goalFor(level) {
    return TUNING.goalScore + Math.max(0, level - 1) * TUNING.goalStep;
  }

  getGoal() { return this.goalFor(this._level); }

  // Called once when a round ends. Returns what comes next, for the summary.
  recordResult(result) {
    const won = result === 'win';
    const played = this._level;
    if (won) {
      this._level += 1;
      this._save();
    }
    return { won, playedLevel: played, nextLevel: this._level, nextGoal: this.getGoal() };
  }

  resetToFirst() {
    this._level = 1;
    this._save();
  }

  _save() {
    if (!this._storage) return;
    try { this._storage.setItem(PROGRESSION_STORAGE_KEY, String(this._level)); } catch (e) { /* ignore */ }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Progression, PROGRESSION_STORAGE_KEY };
}
