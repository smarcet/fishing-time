'use strict';

// Telescope aim guide (ADR-0050). Catching a Telescope turns it on for
// TELESCOPE_DURATION_FRAMES. While on, and only while the hook is idle (a cast
// is possible), a dashed line shows where a cast fired now would travel, and
// the first creature currently on that line gets a pulsing ring. Fish keep
// moving during the cast, so the ring marks the current position, not a promise.

const TELESCOPE_LINE_COLOR   = 'rgba(255,215,0,0.9)';
const TELESCOPE_LINE_WIDTH   = 3;      // px at sprite scale 1
const TELESCOPE_DASH         = [14, 10];
const TELESCOPE_DASH_SPEED   = 1.5;    // px/frame marching-ants speed
const TELESCOPE_SAMPLE_STEP  = 8;      // px between hit-test samples along the line
const TELESCOPE_FADE_FRAMES  = 60;     // fade-out over the last second
const TELESCOPE_RING_COLOR   = '#ffd700';
const TELESCOPE_HUD_SIZE     = 34;     // px icon at hudScale 1
const TELESCOPE_HUD_X        = 20;     // under the helm (top-left)
const TELESCOPE_HUD_Y        = 140;

class TelescopePowerUp {
  constructor(options = {}) {
    this._durationOverride = options.duration || null;   // tests; otherwise read TUNING live
    this._image = options.image !== undefined
      ? options.image
      : (typeof document !== 'undefined' && document.getElementById ? document.getElementById('telescope_sprite') : null);
    this._frames = 0;
    this._tick = 0;
    this._scale = 1;
    this._hudScale = 1;
    this._handleCapture = (e) => {
      const d = (e && e.detail) || {};
      if (d.enemyType === FISH_CLASS_TELESCOPE) this.activate();
    };
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }

  setScale(spriteScale, hudScale) {
    this._scale = Number.isFinite(spriteScale) && spriteScale > 0 ? spriteScale : 1;
    this._hudScale = Number.isFinite(hudScale) && hudScale > 0 ? hudScale : 1;
  }

  // A second telescope refreshes the timer (does not stack beyond one duration).
  activate() { this._frames = this._durationOverride || Math.round(TUNING.telescopeSeconds * 60); }
  isActive() { return this._frames > 0; }
  getSecondsLeft() { return Math.ceil(this._frames / 60); }

  update() {
    if (this._frames > 0) this._frames--;
    this._tick++;
  }

  _alpha() {
    return Math.min(1, this._frames / TELESCOPE_FADE_FRAMES);
  }

  // First enemy (closest to the rod) whose box the line passes through.
  findTarget(line, enemies) {
    if (!line || !enemies || !enemies.length) return null;
    const sx = line.start.getX(), sy = line.start.getY();
    const dx = line.end.getX() - sx, dy = line.end.getY() - sy;
    const len = Math.hypot(dx, dy);
    if (len === 0) return null;
    const candidates = enemies.filter(e => e && !(typeof e.isCaptured === 'function' && e.isCaptured()));
    for (let d = 0; d <= len; d += TELESCOPE_SAMPLE_STEP) {
      const x = sx + dx * d / len, y = sy + dy * d / len;
      const hit = candidates.find(e => {
        const p = e.getPosition(), sz = e.getSize();
        return x >= p.getX() && x <= p.getX() + sz.getWidth() && y >= p.getY() && y <= p.getY() + sz.getHeight();
      });
      if (hit) return hit;
    }
    return null;
  }

  // World layer: the aim line and the target ring.
  drawGuide(ctx, hook, enemies) {
    if (!this.isActive() || !hook || typeof hook.getAimLine !== 'function') return;
    const line = hook.getAimLine();
    if (!line) return;
    const a = this._alpha();
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = TELESCOPE_LINE_COLOR;
    ctx.lineWidth = Math.max(1, TELESCOPE_LINE_WIDTH * this._scale);
    ctx.shadowColor = TELESCOPE_RING_COLOR;
    ctx.shadowBlur = 8 * this._scale;
    if (ctx.setLineDash) ctx.setLineDash(TELESCOPE_DASH.map(v => v * this._scale));
    ctx.lineDashOffset = -this._tick * TELESCOPE_DASH_SPEED;
    ctx.beginPath();
    ctx.moveTo(line.start.getX(), line.start.getY());
    ctx.lineTo(line.end.getX(), line.end.getY());
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);

    const target = this.findTarget(line, enemies);
    if (target) {
      const p = target.getPosition(), sz = target.getSize();
      const cx = p.getX() + sz.getWidth() / 2, cy = p.getY() + sz.getHeight() / 2;
      const pulse = 0.5 + 0.5 * Math.sin(this._tick * 0.2);
      const r = Math.max(sz.getWidth(), sz.getHeight()) * (0.55 + 0.08 * pulse);
      ctx.lineWidth = Math.max(2, 4 * this._scale);
      ctx.strokeStyle = TELESCOPE_RING_COLOR;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // HUD: telescope icon with the seconds left, under the helm.
  drawHud(ctx) {
    if (!this.isActive()) return;
    const s = Math.max(this._hudScale, 0.62);   // same readable floor as the helm
    const size = TELESCOPE_HUD_SIZE * s;
    const x = TELESCOPE_HUD_X * s, y = TELESCOPE_HUD_Y * s;
    ctx.save();
    ctx.globalAlpha = this._alpha();
    if (this._image) ctx.drawImage(this._image, x, y, size, size);
    ctx.font = `bold ${Math.round(22 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1, 3 * s);
    ctx.strokeStyle = 'black';
    ctx.fillStyle = TELESCOPE_RING_COLOR;
    const text = `${this.getSecondsLeft()}s`;
    ctx.strokeText(text, x + size + 6 * s, y + size / 2);
    ctx.fillText(text, x + size + 6 * s, y + size / 2);
    ctx.restore();
  }

  destroy() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TelescopePowerUp };
}
