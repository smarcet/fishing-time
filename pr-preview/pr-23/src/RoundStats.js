'use strict';

// Per-round stats for the end-of-round summary (ADR-0057). Event-driven like
// the other systems; rebuilt with the round. Pure bookkeeping: Game draws it.

// Display names where the class name doesn't read well split on capitals.
const ROUND_STATS_NAMES = Object.freeze({
  AnglerFlish: 'Angler Fish',
  HammerHeadShark: 'Hammerhead',
  ChestWithJewels: 'Treasure Chest',
  SwordFish: 'Swordfish',
  JellyFish: 'Jellyfish',
});

class RoundStats {
  static displayName(className) {
    if (!className) return '';
    if (ROUND_STATS_NAMES[className]) return ROUND_STATS_NAMES[className];
    return String(className).replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._previousBest = Number.isFinite(options.previousBest) ? options.previousBest : 0;
    this._catches = 0;        // fish and positive pickups with a value
    this._trash = 0;          // negative catches
    this._best = null;        // { type, points } by base score
    this._maxCombo = 1;
    this._helms = 0;

    this._onCapture = (e) => this.recordCapture(e && e.detail ? e.detail.enemyType : undefined);
    this._onCombo = (e) => this.recordCombo(e && e.detail ? e.detail.multiplier : 1);
    this._onHelm = () => { this._helms++; };
    this._listen(true);
  }

  _listen(on) {
    if (typeof document === 'undefined') return;
    const m = on ? 'addEventListener' : 'removeEventListener';
    if (!document[m]) return;
    document[m](EVENT_ENEMY_CAPTURED, this._onCapture);
    document[m](EVENT_COMBO_CHANGED, this._onCombo);
    document[m](EVENT_HELM_COMPLETED, this._onHelm);
  }

  recordCapture(type) {
    const pts = this._scoreMap[type];
    if (pts === undefined || pts === 0) return;     // bottle / telescope: neutral
    if (pts < 0) { this._trash++; return; }
    this._catches++;
    if (!this._best || pts > this._best.points) this._best = { type, points: pts };
  }

  recordCombo(multiplier) {
    if (Number.isFinite(multiplier) && multiplier > this._maxCombo) this._maxCombo = multiplier;
  }

  // Everything the result screen needs, given the final score.
  summary(score) {
    return {
      score,
      catches: this._catches,
      trash: this._trash,
      best: this._best ? { name: RoundStats.displayName(this._best.type), points: this._best.points } : null,
      maxCombo: this._maxCombo,
      helms: this._helms,
      newRecord: score > this._previousBest && score > 0,
    };
  }

  // Lines shown under the title, most exciting first.
  static lines(s) {
    const out = [];
    if (s.newRecord) out.push({ text: 'NEW RECORD!', highlight: true });
    out.push({ text: `Score ${s.score}` });
    out.push({ text: s.best ? `Best catch: ${s.best.name} (+${s.best.points})` : 'Best catch: -' });
    out.push({ text: `Catches ${s.catches}   Trash ${s.trash}` });
    out.push({ text: `Max combo x${s.maxCombo}   Helms ${s.helms}` });
    return out;
  }

  destroy() { this._listen(false); }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RoundStats };
}
