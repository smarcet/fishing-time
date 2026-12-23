'use strict';

// Helm meter (ADR-0047). A ship's wheel in the HUD with HELM_SLOTS pearl slots.
// Each capture whose *base* score reaches HELM_MIN_SCORE lights the next slot.
// Filling the last slot dispatches EVENT_HELM_COMPLETED (TimerSystem turns it into
// HELM_BONUS_SECONDS of extra time), empties the meter and spins the wheel.
// Unlike the combo (ADR-0044), progress is never lost during a round.

const HELM_HUD_RADIUS       = 42;   // px at hudScale 1
const HELM_HUD_MIN_RADIUS   = 26;   // px floor so slots stay readable on phones (small hudScale) - TUNE
const HELM_HUD_MARGIN_LEFT  = 20;   // top-left corner, mirroring Score / Best on the right
const HELM_HUD_TOP          = 20;
const HELM_SLOT_RADIUS      = 9;
const HELM_SLOT_DISTANCE    = 0.98; // fraction of the wheel radius
const HELM_SPIN_FRAMES      = 45;   // celebration spin after completing
const HELM_POP_FRAMES       = 14;   // pop-in of a freshly lit slot
// Fade when the boat sails under the wheel (top-left corner is shared with it).
const HELM_FADE_ALPHA        = 0.35; // opacity while the boat is close - TUNE
const HELM_FADE_LERP         = 0.15; // per-frame approach to the target opacity
const HELM_FADE_MARGIN       = 12;   // px around the wheel that counts as "close"
const HELM_OCCLUDER_INSET_X  = 0.12; // player sprite box has ~12% transparent padding per side
const HELM_SLOT_EMPTY       = 'rgba(20,20,30,0.75)';
const HELM_SLOT_LIT         = '#fff6c2';
const HELM_SLOT_GLOW        = '#ffd700';

class HelmMeter {
  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    // Read from TUNING (ADR-0053); a tuned change applies from the next round.
    this._slots = options.slots || TUNING.helmSlots;
    this._minScore = options.minScore ?? TUNING.helmMinScore;
    this._bonusSeconds = options.bonusSeconds ?? TUNING.helmBonusSeconds;
    this._image = options.image !== undefined
      ? options.image
      : (typeof document !== 'undefined' && document.getElementById ? document.getElementById('helm_sprite') : null);
    this._filled = 0;
    this._completions = 0;
    this._spinFrames = 0;
    this._popFrames = 0;
    this._scale = 1;
    this._lastAnchor = { x: 0, y: 0 };
    this._alpha = 1;
    this._occluded = false;

    this._handleCapture = (e) => this.onCapture(e && e.detail ? e.detail.enemyType : undefined);
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }

  setScale(scale) {
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  getFilled() { return this._filled; }
  getAlpha() { return this._alpha; }

  setCameraX(x) { this._cameraX = Number.isFinite(x) ? x : 0; }   // ADR-0064

  // Effective scale: the HUD scale, but never below the readable minimum.
  _effectiveScale() {
    return Math.max(this._scale, HELM_HUD_MIN_RADIUS / HELM_HUD_RADIUS);
  }

  // Screen-space box of the drawn wheel (handles included).
  getBounds() {
    const r = HELM_HUD_RADIUS * this._effectiveScale();
    const size = r * 2.5;
    return { x: HELM_HUD_MARGIN_LEFT * this._effectiveScale(), y: HELM_HUD_TOP * this._effectiveScale(), w: size, h: size };
  }

  // Game passes the player's box every frame. The sprite box has transparent
  // padding on both sides, so it is inset before testing overlap.
  setOccluder(box) {
    if (!box) { this._occluded = false; return; }
    const inset = box.w * HELM_OCCLUDER_INSET_X;
    const ox = box.x + inset;
    const ow = box.w - inset * 2;
    const b = this.getBounds();
    const m = HELM_FADE_MARGIN;
    this._occluded = ox < b.x + b.w + m && ox + ow > b.x - m
      && box.y < b.y + b.h + m && box.y + box.h > b.y - m;
  }
  getCompletions() { return this._completions; }

  counts(enemyType) {
    const pts = this._scoreMap[enemyType];
    return pts !== undefined && pts >= this._minScore;
  }

  onCapture(enemyType) {
    if (!this.counts(enemyType)) return;
    this._filled++;
    this._popFrames = HELM_POP_FRAMES;
    if (this._filled < this._slots) return;
    this._filled = 0;
    this._completions++;
    this._spinFrames = HELM_SPIN_FRAMES;
    if (typeof document !== 'undefined' && document.dispatchEvent) {
      document.dispatchEvent(new CustomEvent(EVENT_HELM_COMPLETED, {
        detail: { seconds: this._bonusSeconds, x: this._lastAnchor.x, y: this._lastAnchor.y },
      }));
    }
  }

  update() {
    const target = this._occluded ? HELM_FADE_ALPHA : 1;
    this._alpha += (target - this._alpha) * HELM_FADE_LERP;
    if (Math.abs(target - this._alpha) < 0.005) this._alpha = target;
    if (this._spinFrames > 0) this._spinFrames--;
    if (this._popFrames > 0) this._popFrames--;
  }

  // Slot centres around the wheel, first one at the top, clockwise.
  getSlotPositions(cx, cy, r) {
    const out = [];
    for (let i = 0; i < this._slots; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / this._slots;
      out.push({ x: cx + Math.cos(a) * r * HELM_SLOT_DISTANCE, y: cy + Math.sin(a) * r * HELM_SLOT_DISTANCE });
    }
    return out;
  }

  // canvasWidth is unused since the wheel moved to the left; kept so Game's call
  // matches ScoreSystem.draw(ctx, canvasWidth).
  draw(ctx, canvasWidth) {
    const s = this._effectiveScale();
    const r = HELM_HUD_RADIUS * s;
    // The sprite is drawn 1.25r around the centre (handles stick out past the rim).
    const cx = HELM_HUD_MARGIN_LEFT * s + r * 1.25;
    const cy = HELM_HUD_TOP * s + r * 1.25;
    // "+15s" popup starts right of the wheel; stored in sea coordinates (ADR-0064).
    this._lastAnchor = { x: cx + r * 1.5 + (this._cameraX || 0), y: cy + r * 0.3 };

    const spinning = this._spinFrames > 0;
    const t = spinning ? 1 - this._spinFrames / HELM_SPIN_FRAMES : 0;
    const angle = spinning ? (1 - Math.pow(1 - t, 3)) * Math.PI * 2 : 0;

    ctx.save();
    ctx.globalAlpha = this._alpha;
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (spinning) {
      ctx.shadowColor = HELM_SLOT_GLOW;
      ctx.shadowBlur = 30 * s * (1 - t);
    }
    if (this._image) {
      ctx.drawImage(this._image, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
    }
    ctx.shadowBlur = 0;

    // During the spin every slot flashes lit; otherwise show progress.
    const lit = spinning ? this._slots : this._filled;
    const slotR = HELM_SLOT_RADIUS * s;
    this.getSlotPositions(0, 0, r).forEach((p, i) => {
      const isLit = i < lit;
      const isNew = !spinning && i === this._filled - 1 && this._popFrames > 0;
      const pop = isNew ? 1 + 0.6 * (this._popFrames / HELM_POP_FRAMES) : 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, slotR * pop, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? HELM_SLOT_LIT : HELM_SLOT_EMPTY;
      ctx.shadowColor = HELM_SLOT_GLOW;
      ctx.shadowBlur = isLit ? 14 * s : 0;
      ctx.fill();
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.strokeStyle = HELM_SLOT_GLOW;
      ctx.stroke();
    });
    ctx.restore();
  }

  destroy() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HelmMeter };
}
