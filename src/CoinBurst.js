'use strict';

// Coin shower when a valuable catch lands in the boat (ADR-0048).
// Event-driven like ImpactFeedback: listens for EVENT_ENEMY_CAPTURED and spawns
// coins at the landing point. The count grows with the fish's *base* score.
// Coins pop upward, fall under gravity, spin (horizontal squash) and fade.
// update() advances, draw() is a pure render.

const COIN_BURST_MIN_SCORE    = 100;  // below this, no coins - TUNE
const COIN_BURST_PER_POINTS   = 50;   // one coin per N base points - TUNE
const COIN_BURST_MAX_COINS    = 24;   // Lobster (1200) hits the cap
const COIN_BURST_SIZE         = 26;   // px at spriteScale 1
const COIN_BURST_GRAVITY      = 0.45; // px/tick^2
const COIN_BURST_SPEED_MIN    = 5;
const COIN_BURST_SPEED_RANGE  = 6;
const COIN_BURST_SPREAD_DEG   = 70;   // half-angle of the upward cone
const COIN_BURST_LIFE         = 55;   // ticks
const COIN_BURST_LIFE_JITTER  = 15;
const COIN_BURST_FADE_FRAMES  = 15;

class CoinBurst {
  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._rng = options.rng || Math.random;
    this._image = options.image !== undefined
      ? options.image
      : (typeof document !== 'undefined' && document.getElementById ? document.getElementById('coin_sprite') : null);
    this._scale = 1;
    this._coins = [];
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
    return Math.min(COIN_BURST_MAX_COINS, Math.max(1, Math.round(pts / COIN_BURST_PER_POINTS)));
  }

  burst(enemyType, x, y) {
    const n = this.coinsFor(enemyType);
    const spread = COIN_BURST_SPREAD_DEG * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + (this._rng() * 2 - 1) * spread;   // upward cone
      const speed = (COIN_BURST_SPEED_MIN + this._rng() * COIN_BURST_SPEED_RANGE) * this._scale;
      const life = COIN_BURST_LIFE + Math.floor(this._rng() * COIN_BURST_LIFE_JITTER);
      this._coins.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        spin: this._rng() * Math.PI * 2,
        spinSpeed: 0.2 + this._rng() * 0.25,
        life, maxLife: life,
      });
    }
  }

  getCount() { return this._coins.length; }

  update() {
    const g = COIN_BURST_GRAVITY * this._scale;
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
    if (!this._coins.length || !this._image) return;
    const size = COIN_BURST_SIZE * this._scale;
    ctx.save();
    for (const c of this._coins) {
      const squash = Math.max(0.15, Math.abs(Math.cos(c.spin)));  // coin seen edge-on
      ctx.globalAlpha = Math.min(1, c.life / COIN_BURST_FADE_FRAMES);
      ctx.drawImage(this._image, c.x - (size * squash) / 2, c.y - size / 2, size * squash, size);
    }
    ctx.restore();
  }

  destroy() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CoinBurst };
}
