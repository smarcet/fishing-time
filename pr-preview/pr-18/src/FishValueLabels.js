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
// ADR-0059: placement fixes
const FISH_LABEL_ALPHA_THRESHOLD = 16;       // sprite pixels with alpha above this count as "drawn"
const FISH_LABEL_MEASURE_MAX_PX  = 96;       // measure insets on a downscaled copy (cheap)
const FISH_LABEL_PAD_X           = 4;        // px horizontal breathing room between labels

class FishValueLabels {
  constructor(scoreMap = FISH_SCORE_MAP, mysteryClasses) {
    this._scoreMap = scoreMap;
    // Pickups flagged `mystery` in FISH_DEFINITIONS show "?" instead of a value (ADR-0049).
    this._mystery = new Set(mysteryClasses || FISH_DEFINITIONS.filter(d => d.mystery).map(d => d.className));
    // Pickups with a fixed text `label` (e.g. the telescope's "AIM", ADR-0050).
    this._textLabels = new Map(FISH_DEFINITIONS.filter(d => typeof d.label === 'string').map(d => [d.className, d.label]));
    this._scale = 1;
    // Fraction of each species' sprite box that is transparent at the top,
    // measured once per class (null = couldn't measure yet, try again later).
    this._insets = new Map();
    this._defs = new Map(FISH_DEFINITIONS.map(d => [d.className, d]));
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

  // Transparent rows at the top of the sprite's first frame, as a fraction of
  // its height (ADR-0059). 0 when the image isn't ready or can't be read.
  insetFor(enemy) {
    const cls = enemy && enemy.constructor ? enemy.constructor.name : '';
    if (this._insets.has(cls)) return this._insets.get(cls);
    const ratio = this._measureInset(enemy._image, this._defs.get(cls));
    if (ratio !== null) this._insets.set(cls, ratio);
    return ratio || 0;
  }

  _measureInset(img, def) {
    if (!img || !img.complete || !img.naturalWidth || typeof document === 'undefined' || !document.createElement) return null;
    try {
      const frames = def && def.maxFrames ? def.maxFrames : 1;
      const sw = def && def.frameW ? def.frameW : img.naturalWidth / frames;
      const sh = def && def.frameH ? def.frameH : img.naturalHeight;
      const k = Math.min(1, FISH_LABEL_MEASURE_MAX_PX / sh);
      const cw = Math.max(1, Math.round(sw * k)), ch = Math.max(1, Math.round(sh * k));
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      const c = canvas.getContext('2d');
      c.drawImage(img, 0, 0, sw, sh, 0, 0, cw, ch);
      const data = c.getImageData(0, 0, cw, ch).data;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          if (data[(y * cw + x) * 4 + 3] > FISH_LABEL_ALPHA_THRESHOLD) return y / ch;
        }
      }
      return 0;
    } catch (e) {
      return 0;   // e.g. a tainted canvas on file:// -- keep the old placement
    }
  }

  // Bigger stakes first: mystery/text pickups, then by absolute value.
  static priority(label) {
    return typeof label === 'string' ? Infinity : Math.abs(label);
  }

  static overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  draw(ctx, enemies) {
    if (!enemies || enemies.length === 0) return;
    const scale = this._scale;
    const px = Math.round(FISH_LABEL_FONT_SIZE * scale);
    ctx.save();
    ctx.font = `bold ${px}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = Math.max(1, FISH_LABEL_LINE_WIDTH * scale);
    ctx.strokeStyle = FISH_LABEL_STROKE_COLOR;
    ctx.globalAlpha = FISH_LABEL_ALPHA;

    const candidates = [];
    for (const enemy of enemies) {
      const pts = this.labelFor(enemy);
      if (pts === null) continue;
      const pos = enemy._position;
      const size = enemy._size;
      const text = String(pts);
      const width = (ctx.measureText ? ctx.measureText(text).width : 0) || text.length * px * 0.6;
      candidates.push({
        pts, text, width,
        x: pos.getX() + size.getWidth() / 2,
        // Sit on the drawn sprite, not on its (partly transparent) box.
        y: pos.getY() + this.insetFor(enemy) * size.getHeight() - FISH_LABEL_OFFSET_Y * scale,
      });
    }

    // Greedy placement (ADR-0059): most important first; on a collision try one
    // row higher; if that collides too, drop this (less important) label.
    candidates.sort((a, b) => FishValueLabels.priority(b.pts) - FishValueLabels.priority(a.pts));
    const placed = [];
    const pad = FISH_LABEL_PAD_X * scale;
    const boxAt = (c, y) => ({ x: c.x - c.width / 2 - pad, y: y - px, w: c.width + pad * 2, h: px });
    for (const c of candidates) {
      let chosen = null;
      const first = boxAt(c, c.y);
      const hits = placed.filter(p => FishValueLabels.overlaps(first, p));
      if (!hits.length) {
        chosen = { y: c.y, box: first };
      } else {
        // Second chance: baseline just above the highest label it collides with.
        const y2 = Math.min(...hits.map(h => h.y)) - 1;
        const second = boxAt(c, y2);
        if (!placed.some(p => FishValueLabels.overlaps(second, p))) chosen = { y: y2, box: second };
      }
      if (!chosen) continue;
      placed.push(chosen.box);
      ctx.fillStyle = (typeof c.pts === 'string' || c.pts > 0) ? FISH_LABEL_COLOR_POSITIVE : FISH_LABEL_COLOR_NEGATIVE;
      ctx.strokeText(c.text, c.x, chosen.y);
      ctx.fillText(c.text, c.x, chosen.y);
    }
    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FishValueLabels };
}
