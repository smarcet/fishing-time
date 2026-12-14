'use strict';

const GAME_LOOP_FALLBACK_FRAME_MS = 16;
// Longest step a single frame may simulate. Browsers stop rAF in hidden tabs, so
// the first frame back would otherwise bill the whole absence to the timer (ADR-0052).
const GAME_LOOP_MAX_DELTA_MS = 100;

class GameLoop {
  constructor(game, options = {}) {
    this._game = game;
    this._window = options.window || (typeof window !== 'undefined' ? window : null);
    this._frameHandle = null;
    this._lastTime = 0;
    this._stopped = true;
    this._tick = this._tick.bind(this);
    this._requestAnimationFrame = this._window && this._window.requestAnimationFrame
      ? this._window.requestAnimationFrame.bind(this._window)
      : null;
    this._cancelFrame = this._requestAnimationFrame
      ? (this._window.cancelAnimationFrame ? this._window.cancelAnimationFrame.bind(this._window) : null)
      : (this._window && this._window.clearTimeout ? this._window.clearTimeout.bind(this._window) : null);
  }

  // rAF timestamps count from page navigation, not from start(). Anchoring the
  // first frame at "now" keeps a slow page load from being billed to the round
  // timer as one giant first deltaTime (ADR-0051).
  start() {
    this.stop();
    this._stopped = false;
    const now = this._now();
    this._lastTime = now;
    this._tick(now);
  }

  _now() {
    const perf = this._window && this._window.performance;
    return perf && typeof perf.now === 'function' ? perf.now() : 0;
  }

  stop() {
    this._stopped = true;
    if (this._frameHandle !== null && this._cancelFrame) {
      this._cancelFrame(this._frameHandle);
    }
    this._frameHandle = null;
  }

  _tick(timestamp) {
    const deltaTime = Math.min(GAME_LOOP_MAX_DELTA_MS, Math.max(0, timestamp - this._lastTime));
    this._lastTime = timestamp;
    this._game.update(deltaTime);
    this._game.draw();
    if (this._stopped) return;
    this._frameHandle = this._requestFrame(this._tick);
  }

  _requestFrame(callback) {
    const win = this._window;
    if (!win) return null;
    if (this._requestAnimationFrame) {
      return this._requestAnimationFrame(callback);
    }
    const nextTimestamp = this._lastTime + GAME_LOOP_FALLBACK_FRAME_MS;
    return win.setTimeout(() => callback(nextTimestamp), GAME_LOOP_FALLBACK_FRAME_MS);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GameLoop };
}
