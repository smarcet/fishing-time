'use strict';

// Renders each swimming fish's point value just above its sprite, arcade-style,
// so the player can read risk/reward before casting. Pure render: reads score
// values from FISH_SCORE_MAP (single source of truth, see ADR-0027) and the
// enemy's own position/size; owns no game state. See ADR-0043.

const FISH_LABEL_FONT_SIZE      = 20;        // px at hudScale 1 - TUNE
const FISH_LABEL_OFFSET_Y       = 6;         // px gap between label baseline and sprite top - TUNE
const FISH_LABEL_LINE_WIDTH     = 3;         // px outline at hudScale 1
const FISH_LABEL_STROKE_COLOR   = 'rgba(0,0,0,0.85)';
const FISH_LABEL_COLOR_POSITIVE = '#ffd700'; // gold, matches capture glow
const FISH_LABEL_COLOR_NEGATIVE = '#ff2244'; // same red as negative score popups
const FISH_LABEL_ALPHA          = 0.9;

class FishValueLabels {
  constructor(scoreMap = FISH_SCORE_MAP, mysteryClasses) {
    this._scoreMap = scoreMap;
    // Pickups flagged `mystery` in FISH_DEFINITIONS show "?" instead of a value (ADR-0049).
    this._mystery = new Set(mysteryClasses || FISH_DEFINITIONS.filter(d => d.mystery).map(d => d.className));
    // Pickups with a fixed text `label` (e.g. the telescope's "AIM", ADR-0050).
    this._textLabels = new Map(FISH_DEFINITIONS.filter(d => typeof d.label === 'string').map(d => [d.className, d.label]));
    this._scale = 1;
  }

  setScale(scale) {
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  // Returns the value to show for an enemy, or null when it should get no label
  // (hooked/being reeled in, or a class with no configured score).
  labelFor(enemy) {
    if (!enemy || (typeof enemy.isCaptured === 'function' && enemy.isCaptured())) return null;
    if (this._mystery.has(enemy.constructor.name)) return '?';
    if (this._textLabels.has(enemy.constructor.name)) return this._textLabels.get(enemy.constructor.name);
    const pts = this._scoreMap[enemy.constructor.name];
    if (pts === undefined || pts === 0) return null;
    return pts;
  }

  draw(ctx, enemies) {
    if (!enemies || enemies.length === 0) return;
    const scale = this._scale;
    ctx.save();
    ctx.font = `bold ${Math.round(FISH_LABEL_FONT_SIZE * scale)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = Math.max(1, FISH_LABEL_LINE_WIDTH * scale);
    ctx.strokeStyle = FISH_LABEL_STROKE_COLOR;
    ctx.globalAlpha = FISH_LABEL_ALPHA;
    for (const enemy of enemies) {
      const pts = this.labelFor(enemy);
      if (pts === null) continue;
      const pos = enemy._position;
      const size = enemy._size;
      const x = pos.getX() + size.getWidth() / 2;
      const y = pos.getY() - FISH_LABEL_OFFSET_Y * scale;
      const text = String(pts);
      ctx.fillStyle = (typeof pts === 'string' || pts > 0) ? FISH_LABEL_COLOR_POSITIVE : FISH_LABEL_COLOR_NEGATIVE;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FishValueLabels };
}
