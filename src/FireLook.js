'use strict';

// ADR-0066: a procedural "fire" look for the King Lobster - flickering glow
// behind it, a hot tint on the shell (sprite pixels only), and embers rising
// off its back. All drawn in code; no new art.

const FIRE_EMBER_MAX       = 90;     // live embers per creature
const FIRE_EMBER_RATE      = 2.2;    // new embers per frame (fractional carries over)
const FIRE_EMBER_LIFE_MIN  = 40;     // frames
const FIRE_EMBER_LIFE_RANGE = 45;
const FIRE_EMBER_SIZE_MIN  = 3;      // px at scale 1
const FIRE_EMBER_SIZE_RANGE = 4.5;
const FIRE_EMBER_RISE_MIN  = 0.7;    // px/frame at scale 1
const FIRE_EMBER_RISE_RANGE = 1.1;
const FIRE_EMBER_MIN_SCALE = 0.6;    // embers stay visible on phones
const FIRE_GLOW_RADIUS     = 0.8;    // of the sprite's larger side
const FIRE_TINT_MIN        = 0.22;   // shell tint opacity, pulsing between these
const FIRE_TINT_MAX        = 0.4;

class FireLook {
  constructor(options = {}) {
    this._rng = options.rng || Math.random;
    this._embers = [];
    this._carry = 0;
    this._tick = 0;
    this._canvas = null;   // offscreen buffer for the tint (lazy)
  }

  getEmbers() { return this._embers; }

  _flicker() {
    // two out-of-phase sines + a little noise read as flame, not a heartbeat
    return 0.5 + 0.3 * Math.sin(this._tick * 0.21) + 0.2 * Math.sin(this._tick * 0.53 + 1.3);
  }

  // box: {x, y, w, h} of the sprite in sea coordinates
  update(box, { spawn = true } = {}) {
    this._tick++;
    for (const e of this._embers) {
      e.age++;
      e.y -= e.vy;
      e.x += Math.sin((e.age + e.phase) * 0.15) * 0.6 * e.scale;
    }
    this._embers = this._embers.filter(e => e.age < e.life);
    if (!spawn || !box) return;
    const scale = Math.max(FIRE_EMBER_MIN_SCALE, box.w / 640);
    this._carry += FIRE_EMBER_RATE;
    while (this._carry >= 1 && this._embers.length < FIRE_EMBER_MAX) {
      this._carry -= 1;
      this._embers.push({
        x: box.x + box.w * (0.15 + 0.7 * this._rng()),
        y: box.y + box.h * (0.25 + 0.5 * this._rng()),
        vy: (FIRE_EMBER_RISE_MIN + FIRE_EMBER_RISE_RANGE * this._rng()) * scale,
        size: (FIRE_EMBER_SIZE_MIN + FIRE_EMBER_SIZE_RANGE * this._rng()) * scale,
        life: FIRE_EMBER_LIFE_MIN + Math.floor(FIRE_EMBER_LIFE_RANGE * this._rng()),
        phase: Math.floor(this._rng() * 100),
        age: 0,
        scale,
      });
    }
    if (this._carry >= 1) this._carry = 0;   // at the cap: don't bank a burst
  }

  drawGlow(ctx, box) {
    if (!ctx.createRadialGradient) return;
    const f = this._flicker();
    const cx = box.x + box.w / 2, cy = box.y + box.h * 0.55;
    const r = Math.max(box.w, box.h) * FIRE_GLOW_RADIUS * (0.92 + 0.12 * f);
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, `rgba(255,190,60,${0.55 + 0.25 * f})`);
    g.addColorStop(0.45, `rgba(255,90,0,${0.35 + 0.15 * f})`);
    g.addColorStop(1, 'rgba(160,20,0,0)');
    ctx.save();
    // additive: the fire lights up the dark sea floor instead of painting over it
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse ? ctx.ellipse(cx, cy, r, r * 0.7, 0, 0, Math.PI * 2) : ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draws the sprite (via drawSprite(ctx, w, h) at the origin) with a hot
  // tint that only touches the sprite's own pixels. Falls back to the plain
  // sprite where there is no offscreen canvas (tests, very old browsers).
  drawTinted(ctx, box, drawSprite) {
    const w = Math.max(1, Math.ceil(box.w)), h = Math.max(1, Math.ceil(box.h));
    const buf = this._buffer(w, h);
    if (!buf) { ctx.save(); ctx.translate(box.x, box.y); drawSprite(ctx, box.w, box.h); ctx.restore(); return; }
    const b = buf.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, buf.width, buf.height);
    b.save(); drawSprite(b, box.w, box.h); b.restore();
    const f = this._flicker();
    const g = b.createLinearGradient(0, 0, 0, h);
    const a = FIRE_TINT_MIN + (FIRE_TINT_MAX - FIRE_TINT_MIN) * f;
    g.addColorStop(0, `rgba(255,190,60,${a * 0.6})`);
    g.addColorStop(1, `rgba(230,40,0,${a})`);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = g;
    b.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'source-over';
    ctx.drawImage(buf, 0, 0, w, h, box.x, box.y, w, h);
  }

  drawEmbers(ctx) {
    if (!this._embers.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this._embers) {
      const t = e.age / e.life;              // 0 -> 1
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      // white-yellow when fresh, orange, then deep red as it cools
      const gch = Math.round(240 - 190 * t), bch = Math.round(150 * (1 - t) * (1 - t));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = `rgb(255,${gch},${bch})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (1 - 0.4 * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _buffer(w, h) {
    if (!this._canvas) {
      if (typeof OffscreenCanvas !== 'undefined') this._canvas = new OffscreenCanvas(w, h);
      else if (typeof document !== 'undefined' && document.createElement) {
        const c = document.createElement('canvas');
        if (c && typeof c.getContext === 'function') this._canvas = c;
      }
      if (!this._canvas || typeof this._canvas.getContext !== 'function') { this._canvas = null; return null; }
    }
    if (this._canvas.width < w) this._canvas.width = w;
    if (this._canvas.height < h) this._canvas.height = h;
    return this._canvas;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FireLook };
}
