'use strict';

// Hit-stop and screen shake when a big fish lands in the boat (ADR-0045).
// Event-driven like AudioSystem: listens for EVENT_ENEMY_CAPTURED and picks the
// first IMPACT_TIERS entry whose minScore the fish's base score reaches.
// Game asks two questions each frame:
//   consumeHitStop() -> true while the world should stay frozen
//   getShakeOffset() -> {x, y} to translate the world layer by
// Shake is skipped (hit-stop kept) when the OS asks for reduced motion.

class ImpactFeedback {
  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._tiers = options.tiers || IMPACT_TIERS;
    this._rng = options.rng || Math.random;
    this._reducedMotion = options.reducedMotion !== undefined
      ? options.reducedMotion
      : ImpactFeedback._prefersReducedMotion();
    this._hitStopFrames = 0;
    this._shakeFrames = 0;
    this._shakeTotalFrames = 0;
    this._shakeAmplitude = 0;
    this._offset = { x: 0, y: 0 };

    this._handleCapture = (e) => this.trigger(e && e.detail ? e.detail.enemyType : undefined);
    if (typeof document !== 'undefined') {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }

  static _prefersReducedMotion() {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  tierFor(enemyType) {
    const pts = this._scoreMap[enemyType];
    if (pts === undefined || pts <= 0) return null;
    return this._tiers.find(t => pts >= t.minScore) || null;
  }

  trigger(enemyType) {
    const tier = this.tierFor(enemyType);
    if (!tier) return;
    // A bigger impact overrides a smaller one still in progress, never the reverse.
    this._hitStopFrames = Math.max(this._hitStopFrames, tier.hitStopFrames);
    if (this._reducedMotion) return;
    if (tier.shakeAmplitude >= this._shakeAmplitude || this._shakeFrames === 0) {
      this._shakeAmplitude = tier.shakeAmplitude;
      this._shakeFrames = tier.shakeFrames;
      this._shakeTotalFrames = tier.shakeFrames;
    }
  }

  // Call once per frame. Returns true if this frame is frozen.
  consumeHitStop() {
    if (this._hitStopFrames <= 0) return false;
    this._hitStopFrames--;
    return true;
  }

  isHitStopped() { return this._hitStopFrames > 0; }

  // Advance the shake one frame; amplitude decays linearly to 0.
  update() {
    if (this._shakeFrames <= 0) {
      this._offset = { x: 0, y: 0 };
      this._shakeAmplitude = 0;
      return;
    }
    const amp = this._shakeAmplitude * (this._shakeFrames / this._shakeTotalFrames);
    this._offset = {
      x: (this._rng() * 2 - 1) * amp,
      y: (this._rng() * 2 - 1) * amp,
    };
    this._shakeFrames--;
  }

  getShakeOffset() { return this._offset; }

  // Largest offset the current shake can produce; Game uses it to overscan the
  // world so the canvas edges never show through.
  getShakeAmplitude() { return this._shakeFrames > 0 ? this._shakeAmplitude : 0; }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ImpactFeedback };
}
