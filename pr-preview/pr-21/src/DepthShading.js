'use strict';

// Depth darkness (ADR-0061). The deeper the water, the darker it gets, like the
// Treasure Cove cabinet: deep, valuable fish read as silhouettes while their
// value labels (drawn later) stay bright. Two passes so fish keep contrast:
//   drawBackground -- after the parallax layers, strong
//   drawForeground -- after the fish, lighter
// Strength comes from TUNING.depthDarkness (0 = off, 1 = default look).

const DEPTH_START          = 0.5;    // fraction of canvas height where darkness begins (middle lane)
const DEPTH_BG_MAX_ALPHA   = 0.6;    // background darkness at the seabed, strength 1 - TUNE
const DEPTH_FG_MAX_ALPHA   = 0.3;    // extra darkness on fish at the seabed, strength 1 - TUNE
const DEPTH_COLOR          = '2,10,35';  // deep navy (rgb)

class DepthShading {
  constructor(options = {}) {
    this._strength = options.strength;   // tests; otherwise TUNING.depthDarkness at draw time
    this._cache = new Map();
  }

  _getStrength() {
    const s = this._strength !== undefined ? this._strength : TUNING.depthDarkness;
    return Number.isFinite(s) ? Math.max(0, Math.min(1, s)) : 0;
  }

  // Alpha at a given y for one pass (exposed for tests).
  alphaAt(y, h, maxAlpha) {
    const k = this._getStrength();
    const start = h * DEPTH_START;
    if (y <= start || k === 0) return 0;
    return Math.min(1, (y - start) / (h - start)) * maxAlpha * k;
  }

  _gradient(ctx, h, maxAlpha) {
    const k = this._getStrength();
    const key = `${h}|${maxAlpha}|${k}`;
    if (this._cache.has(key)) return this._cache.get(key);
    const g = ctx.createLinearGradient(0, h * DEPTH_START, 0, h);
    g.addColorStop(0, `rgba(${DEPTH_COLOR},0)`);
    g.addColorStop(1, `rgba(${DEPTH_COLOR},${(maxAlpha * k).toFixed(3)})`);
    if (this._cache.size > 8) this._cache.clear();   // canvas resized / tuning changed
    this._cache.set(key, g);
    return g;
  }

  _fill(ctx, w, h, maxAlpha) {
    if (this._getStrength() === 0 || !ctx.createLinearGradient) return;
    ctx.save();
    ctx.fillStyle = this._gradient(ctx, h, maxAlpha);
    ctx.fillRect(0, h * DEPTH_START, w, h - h * DEPTH_START);
    ctx.restore();
  }

  drawBackground(ctx, w, h) { this._fill(ctx, w, h, DEPTH_BG_MAX_ALPHA); }
  drawForeground(ctx, w, h) { this._fill(ctx, w, h, DEPTH_FG_MAX_ALPHA); }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DepthShading, DEPTH_START, DEPTH_BG_MAX_ALPHA, DEPTH_FG_MAX_ALPHA };
}
