'use strict';

const TS_CENTER_Y   = 100;
const TS_RADIUS     = 66;
const TS_RING_WIDTH = 8;
const TS_BELL_R     = 11;
const TS_BELL_DIST  = 36;
const TS_BG_COLOR   = 'white';
const TS_ARC_COLOR  = 'red';
const TS_GOLD       = '#ffd700';
const TS_FONT       = 'bold 30px monospace';
// Fade when the boat sails under the clock, like the helm (ADR-0063).
const TS_FADE_ALPHA       = 0.35;
const TS_FADE_LERP        = 0.15;
const TS_FADE_MARGIN      = 12;
const TS_OCCLUDER_INSET_X = 0.12;  // boat sprite box has ~12% transparent padding per side
const TS_OCCLUDER_INSET_TOP = 0.25; // ...and empty sky above the fisherman's hat
const TS_INITIAL_SECONDS = typeof ROUND_DURATION_SECONDS !== 'undefined' ? ROUND_DURATION_SECONDS : 120;

class TimerSystem extends GameObject {
  constructor(ctx, size, initialSeconds = TS_INITIAL_SECONDS) {
    super(ctx, size);
    this._timeMs    = initialSeconds * 1000;
    this._initialMs = initialSeconds * 1000;
    this._fired     = false;
    this._scale     = 1;
    this._alpha     = 1;
    this._occluded  = false;

    this._handleTimeBonus = (e) => {
      if (e.detail.enemyType !== FISH_CLASS_CLOCK) return;
      this.addBonus(CLOCK_TIME_BONUS_SECONDS, e.detail.x, e.detail.y);
    };
    // Helm meter reward (ADR-0047)
    this._handleHelmCompleted = (e) => {
      const d = (e && e.detail) || {};
      this.addBonus(d.seconds ?? TUNING.helmBonusSeconds, d.x, d.y);
    };
    // Generic time prize (message bottle, ADR-0049)
    this._handleBonusTime = (e) => {
      const d = (e && e.detail) || {};
      if (Number.isFinite(d.seconds) && d.seconds > 0) this.addBonus(d.seconds, d.x, d.y);
    };
    if (typeof document !== 'undefined') {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleTimeBonus);
      document.addEventListener(EVENT_HELM_COMPLETED, this._handleHelmCompleted);
      document.addEventListener(EVENT_BONUS_TIME, this._handleBonusTime);
    }
  }

  // Adds time (capped at the round length) and announces the seconds actually
  // gained, so the "+Ns" popup never claims time the cap swallowed.
  addBonus(seconds, x = 0, y = 0) {
    const before = this._timeMs;
    this._timeMs = Math.min(this._initialMs, this._timeMs + seconds * 1000);
    if (this._fired) this._fired = false; // same as before for the Clock (existing test)
    const gained = Math.round((this._timeMs - before) / 1000);
    if (gained <= 0) return;
    if (typeof document !== 'undefined') {
      document.dispatchEvent(new CustomEvent(EVENT_TIME_BONUS, {
        detail: { seconds: gained, x: x ?? 0, y: y ?? 0 },
      }));
    }
  }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleTimeBonus);
      document.removeEventListener(EVENT_HELM_COMPLETED, this._handleHelmCompleted);
      document.removeEventListener(EVENT_BONUS_TIME, this._handleBonusTime);
    }
  }

  forceExpire() {
    this._timeMs = 0;
    this._fired = true;
  }

  getAlpha() { return this._alpha; }

  // Screen-space box of the clock: bells on top, seconds text below.
  getBounds() {
    const s = this._scale;
    const r = TS_RADIUS * s;
    const cx = this._size.getWidth() / 2;
    const top = TS_CENTER_Y * s - r - TS_BELL_R * s;
    const bottom = TS_CENTER_Y * s + r + 40 * s;
    return { x: cx - r, y: top, w: r * 2, h: bottom - top };
  }

  // Game passes the boat's box every frame (same rule as HelmMeter.setOccluder).
  setOccluder(box) {
    if (!box) { this._occluded = false; return; }
    const inset = box.w * TS_OCCLUDER_INSET_X;
    const ox = box.x + inset;
    const ow = box.w - inset * 2;
    const oy = box.y + box.h * TS_OCCLUDER_INSET_TOP;
    const oh = box.h * (1 - TS_OCCLUDER_INSET_TOP);
    const b = this.getBounds();
    const m = TS_FADE_MARGIN;
    this._occluded = ox < b.x + b.w + m && ox + ow > b.x - m
      && oy < b.y + b.h + m && oy + oh > b.y - m;
  }

  _updateFade() {
    const target = this._occluded ? TS_FADE_ALPHA : 1;
    this._alpha += (target - this._alpha) * TS_FADE_LERP;
    if (Math.abs(target - this._alpha) < 0.005) this._alpha = target;
  }

  update(dt) {
    super.update();
    this._updateFade();
    if (this._fired) return;
    this._timeMs = Math.max(0, this._timeMs - dt);
    if (this._timeMs === 0 && typeof document !== 'undefined') {
      this._fired = true;
      document.dispatchEvent(new CustomEvent(EVENT_TIMER_TIMEUP));
    }
  }

  resize(size) {
    this._size = size;
  }

  setScale(scale) {
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  draw() {
    const ctx   = this._ctx;
    const cx    = this._size.getWidth() / 2;
    const scale = this._scale;
    const cy    = TS_CENTER_Y * scale;
    const radius = TS_RADIUS * scale;
    const ringWidth = TS_RING_WIDTH * scale;
    const bellRadius = TS_BELL_R * scale;
    const bellDistance = TS_BELL_DIST * scale;
    const ratio = Math.max(0, this._timeMs / this._initialMs);

    ctx.save();
    if (this._alpha < 1) ctx.globalAlpha = this._alpha;

    // Pulsating gold glow when 10 seconds or fewer remain
    if (this._timeMs <= 10000 && this._timeMs > 0) {
      const pulse = Math.abs(Math.sin(this._timeMs / 500 * Math.PI));
      ctx.shadowColor = TS_GOLD;
      ctx.shadowBlur  = (10 + 30 * pulse) * scale;
    }

    // 1. Two gold bell semicircles
    for (const sign of [-1, 1]) {
      const bx = cx + sign * bellDistance;
      const by = cy - radius + 4 * scale;
      ctx.beginPath();
      ctx.arc(bx, by, bellRadius, Math.PI, 0, true);
      ctx.fillStyle = TS_GOLD;
      ctx.fill();
    }

    // 2. Dark background circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = TS_BG_COLOR;
    ctx.fill();

    // 3. Purple pie arc (only when time remains)
    if (ratio > 0) {
      const startAngle = -Math.PI / 2;
      const endAngle   = startAngle + ratio * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius - ringWidth, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = TS_ARC_COLOR;
      ctx.fill();
    }

    // 4. Gold outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = TS_GOLD;
    ctx.lineWidth   = ringWidth;
    ctx.stroke();

    // 5. White minute hand
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - radius * 0.62);
    ctx.strokeStyle = 'black';
    ctx.lineWidth   = 3 * scale;
    ctx.stroke();

    // 6. White hour hand
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + radius * 0.42, cy + radius * 0.15);
    ctx.strokeStyle = 'black';
    ctx.lineWidth   = 4 * scale;
    ctx.stroke();

    // 7. Gold center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 4 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'black';
    ctx.fill();

    // 8. Seconds label below clock
    const secsLeft = Math.ceil(this._timeMs / 1000);
    ctx.font         = `bold ${Math.round(30 * scale)}px monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle    = 'black';
    ctx.fillText(String(secsLeft), cx, cy + radius + 10 * scale);

    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TimerSystem };
}
