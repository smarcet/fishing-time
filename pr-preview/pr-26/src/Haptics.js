'use strict';

// ADR-0068: the phone shakes during the catch fight. Pulses get faster and
// stronger as the fish gets closer to escaping, and stronger for strong fish;
// short patterns mark hook / catch / escape / boss. Uses navigator.vibrate
// (Android browsers; iOS Safari has no Vibration API, so it is a no-op there).
// Silent when the game is muted, on non-touch devices, and with
// prefers-reduced-motion.

const HAPTIC_INTERVAL_SAFE   = 700;  // ms between fight pulses when the fish is calm
const HAPTIC_INTERVAL_DANGER = 150;  // ms between pulses when it is about to escape
const HAPTIC_PULSE_MIN       = 12;   // ms
const HAPTIC_PULSE_MAX       = 70;   // ms
const HAPTIC_STRENGTH_WEIGHT = 0.35; // how much fish strength adds on top of danger
const HAPTIC_HOOK            = [35];
const HAPTIC_ESCAPE          = [220];
const HAPTIC_BOSS            = [80, 70, 80, 70, 220];
const HAPTIC_CATCH_SMALL     = [30];
const HAPTIC_CATCH_MEDIUM    = [40, 40, 70];
const HAPTIC_CATCH_BIG       = [60, 40, 90, 40, 160];
const HAPTIC_CATCH_BOSS      = [120, 50, 120, 50, 120, 50, 350];

class Haptics {
  constructor(options = {}) {
    this._nav = options.navigator !== undefined ? options.navigator : (typeof navigator !== 'undefined' ? navigator : null);
    this._win = options.window !== undefined ? options.window : (typeof window !== 'undefined' ? window : null);
    this._isMuted = options.isMuted || (() => typeof AudioSettings !== 'undefined' && AudioSettings.isMuted());
    this._scoreMap = options.scoreMap || (typeof FISH_SCORE_MAP !== 'undefined' ? FISH_SCORE_MAP : {});
    const defs = options.definitions || (typeof FISH_DEFINITIONS !== 'undefined' ? FISH_DEFINITIONS : []);
    this._strength = {};
    let maxStrength = 1;
    defs.forEach(d => { this._strength[d.className] = d.strength || 0; maxStrength = Math.max(maxStrength, d.strength || 0); });
    this._maxStrength = maxStrength;
    this._bossClasses = new Set(options.bossClasses || defs
      .filter(d => typeof BOSS_ENEMY_TYPES !== 'undefined' && BOSS_ENEMY_TYPES.includes(d.id)).map(d => d.className));

    this._fighting = false;
    this._danger = 0;
    this._fishStrength = 0;
    this._sinceLast = 0;

    this._onHooked = (e) => {
      const type = e && e.detail && e.detail.enemyType;
      this._fighting = true;
      this._danger = 0;
      this._sinceLast = 0;
      this._fishStrength = Math.min(1, (this._strength[type] || 0) / this._maxStrength);
      this.vibrate(HAPTIC_HOOK);
    };
    this._onPower = (e) => {
      const power = e && e.detail && Number.isFinite(e.detail.power) ? e.detail.power : 1;
      this._danger = Math.max(0, Math.min(1, 1 - power));
    };
    this._onIdle = () => this._stopFight();
    this._onCaptured = (e) => {
      const d = (e && e.detail) || {};
      this._stopFight();
      if (d.netted) return;   // the main catch already buzzes
      const pts = this._scoreMap[d.enemyType] || 0;
      if (pts <= 0) return;
      if (this._bossClasses.has(d.enemyType)) this.vibrate(HAPTIC_CATCH_BOSS);
      else if (pts >= 250) this.vibrate(HAPTIC_CATCH_BIG);
      else if (pts >= 50) this.vibrate(HAPTIC_CATCH_MEDIUM);
      else this.vibrate(HAPTIC_CATCH_SMALL);
    };
    this._onEscaped = () => { this._stopFight(); this.vibrate(HAPTIC_ESCAPE); };
    this._onBoss = () => this.vibrate(HAPTIC_BOSS);

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_ENEMY_HOOKED, this._onHooked);
      document.addEventListener(EVENT_REEL_POWER_CHANGED, this._onPower);
      document.addEventListener(EVENT_HOOK_IDLE, this._onIdle);
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._onCaptured);
      document.addEventListener(EVENT_ENEMY_ESCAPED, this._onEscaped);
      document.addEventListener(EVENT_BOSS_APPEARED, this._onBoss);
    }
  }

  isSupported() {
    return !!(this._nav && typeof this._nav.vibrate === 'function');
  }

  isEnabled() {
    if (!this.isSupported()) return false;
    if (!(this._nav.maxTouchPoints > 0)) return false;   // desktops: nothing to feel
    if (this._isMuted()) return false;
    if (this._win && typeof this._win.matchMedia === 'function'
      && this._win.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return true;
  }

  vibrate(pattern) {
    if (!this.isEnabled()) return false;
    try { return this._nav.vibrate(pattern) !== false; } catch (_) { return false; }
  }

  // 0..1: how hard the fight feels right now.
  getIntensity() {
    return Math.min(1, this._danger + HAPTIC_STRENGTH_WEIGHT * this._fishStrength * (0.5 + 0.5 * this._danger));
  }

  getInterval() {
    const i = this.getIntensity();
    return HAPTIC_INTERVAL_SAFE + (HAPTIC_INTERVAL_DANGER - HAPTIC_INTERVAL_SAFE) * i;
  }

  getPulse() {
    const i = this.getIntensity();
    return Math.round(HAPTIC_PULSE_MIN + (HAPTIC_PULSE_MAX - HAPTIC_PULSE_MIN) * i);
  }

  isFighting() { return this._fighting; }

  // Game calls this every frame the round is running (not paused/suspended).
  update(dt = 16) {
    if (!this._fighting) return;
    this._sinceLast += dt;
    if (this._sinceLast < this.getInterval()) return;
    this._sinceLast = 0;
    this.vibrate(this.getPulse());
  }

  _stopFight() {
    const was = this._fighting;
    this._fighting = false;
    this._danger = 0;
    // cancel a running pattern, but never call the API on devices we stay silent on
    if (was && this.isSupported() && this._nav.maxTouchPoints > 0) { try { this._nav.vibrate(0); } catch (_) {} }
  }

  // Round over, tab hidden, etc.
  stop() { this._stopFight(); }

  destroy() {
    this._stopFight();
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_HOOKED, this._onHooked);
      document.removeEventListener(EVENT_REEL_POWER_CHANGED, this._onPower);
      document.removeEventListener(EVENT_HOOK_IDLE, this._onIdle);
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._onCaptured);
      document.removeEventListener(EVENT_ENEMY_ESCAPED, this._onEscaped);
      document.removeEventListener(EVENT_BOSS_APPEARED, this._onBoss);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Haptics };
}
