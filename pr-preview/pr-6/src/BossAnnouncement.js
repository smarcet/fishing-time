'use strict';

// Boss entrance (ADR-0046). Listens for EVENT_BOSS_APPEARED and, for a few
// seconds, dims the sea around a spotlight that follows the boss and shows a
// banner with its value. Pure presentation: gameplay keeps running.
//
// Game calls, per frame:
//   update()                        -- advance the timeline (frame based)
//   drawWorldOverlay(ctx, w, h)     -- inside the (shaken) world layer
//   drawBanner(ctx, w, h)           -- on top of the HUD

const BOSS_SPOTLIGHT_RADIUS_FACTOR = 1.6;  // spotlight radius vs boss sprite width - TUNE
const BOSS_SPOTLIGHT_SOFT_EDGE     = 0.55; // inner fully-clear fraction of the radius
const BOSS_BANNER_Y_FACTOR         = 0.42; // banner centre, fraction of canvas height
const BOSS_BANNER_TITLE_PX         = 48;   // at hudScale 1, shrunk to fit width
const BOSS_BANNER_SUB_PX           = 26;
const BOSS_BANNER_MAX_WIDTH        = 0.9;  // fraction of canvas width
const BOSS_BANNER_SLIDE_FRAMES     = 18;
const BOSS_BANNER_COLOR            = '#ffd700';
const BOSS_BANNER_SUB_COLOR        = '#ffffff';
const BOSS_BANNER_STROKE           = 'rgba(0,0,0,0.9)';
const BOSS_BANNER_GLOW             = 'rgba(255,140,0,0.9)';
const BOSS_DIM_COLOR               = '8,16,40';  // deep-sea navy (rgb)

class BossAnnouncement {
  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._total = options.frames || BOSS_ANNOUNCE_FRAMES;
    this._fadeIn = options.fadeIn || BOSS_ANNOUNCE_FADE_IN;
    this._fadeOut = options.fadeOut || BOSS_ANNOUNCE_FADE_OUT;
    this._dimAlpha = options.dimAlpha ?? BOSS_ANNOUNCE_DIM_ALPHA;
    this._title = options.title || BOSS_ANNOUNCE_TITLE;
    this._scale = 1;
    this._frame = 0;
    this._active = false;
    this._boss = null;
    this._subtitle = '';

    this._handleBoss = (e) => this.start(e && e.detail ? e.detail.enemy : null);
    if (typeof document !== 'undefined') {
      document.addEventListener(EVENT_BOSS_APPEARED, this._handleBoss);
    }
  }

  setScale(scale) {
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  start(boss) {
    this._boss = boss || null;
    this._frame = 0;
    this._active = true;
    const pts = boss ? this._scoreMap[boss.constructor.name] : undefined;
    this._subtitle = pts !== undefined ? `+${pts} pts - don't let it escape!` : '';
  }

  isActive() { return this._active; }

  update() {
    if (!this._active) return;
    this._frame++;
    if (this._frame >= this._total) {
      this._active = false;
      this._boss = null;
    }
  }

  // 0..1 envelope: ramps up over fadeIn, holds, ramps down over fadeOut.
  getIntensity() {
    if (!this._active) return 0;
    const f = this._frame;
    if (f < this._fadeIn) return f / this._fadeIn;
    const left = this._total - f;
    if (left < this._fadeOut) return Math.max(0, left / this._fadeOut);
    return 1;
  }

  // Spotlight centre clamped to the canvas, so an off-screen boss (they spawn
  // just outside the edge) lights up the side it is coming from.
  getSpotlight(w, h) {
    const b = this._boss;
    if (!b || !b._position || !b._size) return { x: w / 2, y: h * 0.85, r: Math.min(w, h) * 0.25 };
    const bw = b._size.getWidth();
    const bh = b._size.getHeight();
    const x = Math.min(w, Math.max(0, b._position.getX() + bw / 2));
    const y = Math.min(h, Math.max(0, b._position.getY() + bh / 2));
    return { x, y, r: bw * BOSS_SPOTLIGHT_RADIUS_FACTOR };
  }

  drawWorldOverlay(ctx, w, h) {
    const k = this.getIntensity();
    if (k <= 0) return;
    const { x, y, r } = this.getSpotlight(w, h);
    const a = (this._dimAlpha * k).toFixed(3);
    const grad = ctx.createRadialGradient(x, y, r * BOSS_SPOTLIGHT_SOFT_EDGE, x, y, r);
    grad.addColorStop(0, `rgba(${BOSS_DIM_COLOR},0)`);
    grad.addColorStop(1, `rgba(${BOSS_DIM_COLOR},${a})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  drawBanner(ctx, w, h) {
    const k = this.getIntensity();
    if (k <= 0) return;
    const s = this._scale;
    const slide = Math.min(1, this._frame / BOSS_BANNER_SLIDE_FRAMES);
    const ease = 1 - Math.pow(1 - slide, 3);           // ease-out cubic
    const cx = w / 2 - (1 - ease) * w;                  // slides in from the left
    const cy = h * BOSS_BANNER_Y_FACTOR;
    const maxW = w * BOSS_BANNER_MAX_WIDTH;
    const pulse = 0.5 + 0.5 * Math.sin(this._frame * 0.25);

    ctx.save();
    ctx.globalAlpha = k;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let titlePx = Math.round(BOSS_BANNER_TITLE_PX * s);
    ctx.font = `bold ${titlePx}px monospace`;
    const measured = ctx.measureText ? ctx.measureText(this._title).width : 0;
    if (measured > maxW) {
      titlePx = Math.max(10, Math.floor(titlePx * maxW / measured));
      ctx.font = `bold ${titlePx}px monospace`;
    }
    ctx.lineWidth = Math.max(2, 6 * s);
    ctx.strokeStyle = BOSS_BANNER_STROKE;
    ctx.shadowColor = BOSS_BANNER_GLOW;
    ctx.shadowBlur = (12 + 18 * pulse) * s;
    ctx.fillStyle = BOSS_BANNER_COLOR;
    ctx.strokeText(this._title, cx, cy);
    ctx.fillText(this._title, cx, cy);

    if (this._subtitle) {
      ctx.shadowBlur = 0;
      ctx.font = `bold ${Math.round(Math.min(BOSS_BANNER_SUB_PX * s, titlePx * 0.6))}px monospace`;
      ctx.lineWidth = Math.max(2, 4 * s);
      ctx.fillStyle = BOSS_BANNER_SUB_COLOR;
      const subY = cy + titlePx * 0.95;
      ctx.strokeText(this._subtitle, cx, subY);
      ctx.fillText(this._subtitle, cx, subY);
    }
    ctx.restore();
  }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener(EVENT_BOSS_APPEARED, this._handleBoss);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BossAnnouncement };
}
