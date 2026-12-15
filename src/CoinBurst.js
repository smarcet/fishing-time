'use strict';

// Coin shower when a valuable catch lands in the boat (ADR-0048).
// Event-driven like ImpactFeedback: listens for EVENT_ENEMY_CAPTURED and spawns
// coins at the landing point. The count grows with the fish's *base* score.
// Coins pop upward, fall under gravity, spin (horizontal squash) and fade.
// update() advances, draw() is a pure render.

const COIN_BURST_MIN_SCORE    = 100;  // below this, no coins - TUNE
// ADR-0055: v1 (26 px, 5 coins for a Tuna, <1 s, ~12 px on phones) was too subtle to notice.
const COIN_BURST_PER_POINTS   = 25;   // one coin per N base points - TUNE
const COIN_BURST_MIN_COINS    = 6;    // any valuable catch gets at least this many - TUNE
const COIN_BURST_MAX_COINS    = 36;   // Lobster (1200) hits the cap
const COIN_BURST_SIZE         = 44;   // px at spriteScale 1 - TUNE
const COIN_BURST_MIN_SIZE     = 28;   // px floor so coins stay visible on phones (spriteScale 0.48)
const COIN_BURST_MIN_MOTION   = 0.7;  // motion scale floor: small screens still get a real arc
const COIN_BURST_GRAVITY      = 0.32; // px/tick^2 (lower = higher, longer arc)
const COIN_BURST_SPEED_MIN    = 7;
const COIN_BURST_SPEED_RANGE  = 6;
const COIN_BURST_SPREAD_DEG   = 60;   // half-angle of the upward cone
const COIN_BURST_LIFE         = 80;   // ticks (~1.3 s)
const COIN_BURST_LIFE_JITTER  = 20;
const COIN_BURST_FADE_FRAMES  = 20;
const COIN_BURST_FLASH_FRAMES = 14;   // golden flash at the landing point
const COIN_BURST_FLASH_RADIUS = 70;   // px at spriteScale 1
const COIN_BURST_TOP_MARGIN  = 24;   // px: the arc's apex never leaves the top of the screen
const COIN_BURST_GLOW         = 'rgba(255,200,0,0.9)';

class CoinBurst {
  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._rng = options.rng || Math.random;
    this._image = options.image !== undefined
      ? options.image
      : (typeof document !== 'undefined' && document.getElementById ? document.getElementById('coin_sprite') : null);
    this._scale = 1;
    this._coins = [];
    this._flashes = [];
    this._handleCapture = (e) => {
      const d = (e && e.detail) || {};
      this.burst(d.enemyType, d.x ?? 0, d.y ?? 0);
    };
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }

  setScale(scale) {
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  coinsFor(enemyType) {
    const pts = this._scoreMap[enemyType];
    if (pts === undefined || pts < COIN_BURST_MIN_SCORE) return 0;
    return Math.min(COIN_BURST_MAX_COINS, Math.max(COIN_BURST_MIN_COINS, Math.round(pts / COIN_BURST_PER_POINTS)));
  }

  _motionScale() { return Math.max(COIN_BURST_MIN_MOTION, this._scale); }
  _coinSize() { return Math.max(COIN_BURST_MIN_SIZE, COIN_BURST_SIZE * this._scale); }
  getCoinSize() { return this._coinSize(); }

  burst(enemyType, x, y) {
    const n = this.coinsFor(enemyType);
    if (n > 0) this._flashes.push({ x, y, life: COIN_BURST_FLASH_FRAMES });
    const spread = COIN_BURST_SPREAD_DEG * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + (this._rng() * 2 - 1) * spread;   // upward cone
      const speed = (COIN_BURST_SPEED_MIN + this._rng() * COIN_BURST_SPEED_RANGE) * this._motionScale();
      const life = COIN_BURST_LIFE + Math.floor(this._rng() * COIN_BURST_LIFE_JITTER);
      // Cap the upward speed so the apex stays on screen: the boat sits near the
      // top, especially on phones. With per-tick steps (y += vy; vy += g) the
      // rise is v^2/2g + v/2, so solve v^2 + g*v - 2*g*room = 0 for v.
      const g = COIN_BURST_GRAVITY * this._motionScale();
      const room = Math.max(0, y - COIN_BURST_TOP_MARGIN);
      const maxUp = (-g + Math.sqrt(g * g + 8 * g * room)) / 2;
      const vy = Math.max(Math.sin(angle) * speed, -maxUp);
      this._coins.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy,
        spin: this._rng() * Math.PI * 2,
        spinSpeed: 0.2 + this._rng() * 0.25,
        life, maxLife: life,
      });
    }
  }

  getCount() { return this._coins.length; }

  update() {
    const g = COIN_BURST_GRAVITY * this._motionScale();
    for (let i = this._flashes.length - 1; i >= 0; i--) {
      if (--this._flashes[i].life <= 0) this._flashes.splice(i, 1);
    }
    for (let i = this._coins.length - 1; i >= 0; i--) {
      const c = this._coins[i];
      c.x += c.vx;
      c.y += c.vy;
      c.vy += g;
      c.spin += c.spinSpeed;
      c.life--;
      if (c.life <= 0) this._coins.splice(i, 1);
    }
  }

  draw(ctx) {
    if (this._flashes.length && ctx.createRadialGradient) this._drawFlashes(ctx);
    if (!this._coins.length || !this._image) return;
    const size = this._coinSize();
    ctx.save();
    ctx.shadowColor = COIN_BURST_GLOW;
    ctx.shadowBlur = size * 0.35;
    for (const c of this._coins) {
      const squash = Math.max(0.15, Math.abs(Math.cos(c.spin)));  // coin seen edge-on
      ctx.globalAlpha = Math.min(1, c.life / COIN_BURST_FADE_FRAMES);
      ctx.drawImage(this._image, c.x - (size * squash) / 2, c.y - size / 2, size * squash, size);
    }
    ctx.restore();
  }

  _drawFlashes(ctx) {
    const R = COIN_BURST_FLASH_RADIUS * this._motionScale();
    ctx.save();
    for (const f of this._flashes) {
      const k = f.life / COIN_BURST_FLASH_FRAMES;          // 1 -> 0
      const r = R * (1.4 - 0.6 * k);                         // grows as it fades
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, `rgba(255,240,170,${(0.85 * k).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,200,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  getFlashCount() { return this._flashes.length; }

  destroy() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CoinBurst };
}
