'use strict';

// Synthesised arcade sound effects (ADR-0054). No audio files, no licences:
// short oscillator envelopes built with Web Audio.
//
// The AudioContext is created lazily in unlock(), which main.js calls from the
// "Tap to play" gesture -- browsers keep a context created earlier suspended.
// Until then every sound is a silent no-op.

const SFX_MASTER_GAIN = 0.22;   // all synth sounds sit under the mp3 effects - TUNE

// Note frequencies (Hz) used below.
const SFX_NOTE = Object.freeze({ C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 });

class SoundFx {
  constructor(options = {}) {
    this._createContext = options.createContext || (() => {
      const w = typeof window !== 'undefined' ? window : null;
      const Ctor = w && (w.AudioContext || w.webkitAudioContext);
      return Ctor ? new Ctor() : null;
    });
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._rng = options.rng || Math.random;
    this._ctx = null;
    this._master = null;

    this._onCapture = (e) => this._capture((e && e.detail) || {});
    this._onCombo = (e) => this.combo((e && e.detail) || {});
    this._onHelm = () => this.helm();
    this._onBonus = () => this.prize();
    this._listen(true);
  }

  _listen(on) {
    if (typeof document === 'undefined') return;
    const m = on ? 'addEventListener' : 'removeEventListener';
    if (!document[m]) return;
    document[m](EVENT_ENEMY_CAPTURED, this._onCapture);
    document[m](EVENT_COMBO_CHANGED, this._onCombo);
    document[m](EVENT_HELM_COMPLETED, this._onHelm);
    document[m](EVENT_BONUS_POINTS, this._onBonus);
    document[m](EVENT_BONUS_TIME, this._onBonus);
  }

  // Call from a user gesture. Safe to call repeatedly.
  unlock() {
    if (!this._ctx) {
      this._ctx = this._createContext();
      if (!this._ctx) return false;
      this._master = this._ctx.createGain();
      this._master.gain.value = SFX_MASTER_GAIN;
      this._master.connect(this._ctx.destination);
    }
    if (this._ctx.state === 'suspended' && this._ctx.resume) this._ctx.resume();
    return true;
  }

  isReady() { return this._ctx !== null; }

  // One enveloped note: quick attack, exponential decay.
  _tone(freq, at, dur, { type = 'square', gain = 1, slideTo = null } = {}) {
    const c = this._ctx;
    if (!c) return;
    if (typeof AudioSettings !== 'undefined' && AudioSettings.isMuted()) return;   // ADR-0056
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this._master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Coins: a jingle of short high blips, more for bigger catches.
  coins(count) {
    const n = Math.max(0, Math.min(6, count));
    for (let i = 0; i < n; i++) {
      const f = SFX_NOTE.E6 + this._rng() * 600;
      this._tone(f, i * 0.055, 0.09, { type: 'square', gain: 0.5 });
    }
  }

  // Combo level up: rising arpeggio, one step longer per level. Broken: a drop.
  combo({ multiplier = 1, previous = 1 } = {}) {
    if (multiplier > previous) {
      const notes = [SFX_NOTE.C5, SFX_NOTE.E5, SFX_NOTE.G5, SFX_NOTE.C6, SFX_NOTE.E6];
      const steps = Math.min(notes.length, 2 + multiplier);
      for (let i = 0; i < steps; i++) this._tone(notes[i], i * 0.06, 0.12, { type: 'triangle', gain: 0.7 });
    } else if (multiplier < previous) {
      this._tone(SFX_NOTE.G5, 0, 0.25, { type: 'sawtooth', gain: 0.35, slideTo: 180 });
    }
  }

  // Helm complete: a little three-note fanfare.
  helm() {
    this._tone(SFX_NOTE.G5, 0, 0.14, { type: 'square', gain: 0.6 });
    this._tone(SFX_NOTE.C6, 0.14, 0.14, { type: 'square', gain: 0.6 });
    this._tone(SFX_NOTE.E6, 0.28, 0.35, { type: 'square', gain: 0.7 });
    this._tone(SFX_NOTE.C5, 0.28, 0.35, { type: 'triangle', gain: 0.5 });
  }

  // Bottle prize: sparkly upward glissando.
  prize() {
    [SFX_NOTE.C6, SFX_NOTE.E6, SFX_NOTE.G6].forEach((f, i) => this._tone(f, i * 0.07, 0.18, { type: 'sine', gain: 0.8 }));
  }

  // Telescope: "zoom" sweep up.
  telescope() {
    this._tone(300, 0, 0.35, { type: 'sine', gain: 0.8, slideTo: 1800 });
    this._tone(SFX_NOTE.A5, 0.3, 0.15, { type: 'triangle', gain: 0.5 });
  }

  _capture({ enemyType }) {
    if (enemyType === FISH_CLASS_TELESCOPE) { this.telescope(); return; }
    if (enemyType === FISH_CLASS_NET) { this.prize(); return; }   // ADR-0062
    const pts = this._scoreMap[enemyType];
    if (pts === undefined || pts < 100) return;
    // Same coin count as CoinBurst (ADR-0048), compressed to a short jingle.
    this.coins(Math.ceil(Math.min(24, Math.round(pts / 50)) / 4));
  }

  destroy() {
    this._listen(false);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SoundFx };
}
