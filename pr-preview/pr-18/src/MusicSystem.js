'use strict';

// Round music (ADR-0056): sfx/Bug_Catching.mp3 (~125 s, about one round) looped
// at a low volume. Started by the "Tap to play" gesture, paused with the game,
// faded out when the round ends, restarted from the top on a new round, and
// silenced by AudioSettings (mute).

const MUSIC_SRC          = 'sfx/Bug_Catching.mp3';
const MUSIC_VOLUME       = 0.28;  // under the effects - TUNE
const MUSIC_FADE_MS      = 1500;  // fade-out when the round ends
const MUSIC_FADE_STEP_MS = 50;

class MusicSystem {
  constructor(options = {}) {
    this._createAudio = options.createAudio || ((src) => (typeof Audio !== 'undefined' ? new Audio(src) : null));
    this._settings = options.settings || AudioSettings;
    this._setTimer = options.setInterval || ((fn, ms) => setInterval(fn, ms));
    this._clearTimer = options.clearInterval || ((id) => clearInterval(id));
    this._audio = null;
    this._wanted = false;      // should be playing (round running, not suspended)
    this._fadeId = null;
    this._onMute = () => this._sync();
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_MUTE_CHANGED, this._onMute);
    }
  }

  _ensure() {
    if (this._audio) return this._audio;
    this._audio = this._createAudio(MUSIC_SRC);
    if (this._audio) {
      this._audio.loop = true;
      this._audio.preload = 'auto';
      this._audio.volume = MUSIC_VOLUME;
    }
    return this._audio;
  }

  _stopFade() {
    if (this._fadeId !== null) { this._clearTimer(this._fadeId); this._fadeId = null; }
  }

  // Play or pause to match _wanted and the mute switch.
  _sync() {
    const a = this._ensure();
    if (!a) return;
    if (this._wanted && !this._settings.isMuted()) {
      const p = a.play && a.play();
      if (p && p.catch) p.catch(() => {});
    } else if (a.pause) {
      a.pause();
    }
  }

  // New round from the top (title screen tap, restart).
  start() {
    this._stopFade();
    const a = this._ensure();
    if (a) { a.volume = MUSIC_VOLUME; try { a.currentTime = 0; } catch (e) { /* not loaded yet */ } }
    this._wanted = true;
    this._sync();
  }

  pause() { this._stopFade(); this._wanted = false; this._sync(); }
  resume() { if (this._fadeId !== null) return; this._wanted = true; if (this._audio) this._audio.volume = MUSIC_VOLUME; this._sync(); }

  // Round over: fade to silence, then pause.
  fadeOut() {
    const a = this._audio;
    this._wanted = false;
    if (!a || this._settings.isMuted()) { this._sync(); return; }
    this._stopFade();
    const steps = Math.max(1, Math.round(MUSIC_FADE_MS / MUSIC_FADE_STEP_MS));
    const start = a.volume;
    let i = 0;
    this._fadeId = this._setTimer(() => {
      i++;
      a.volume = Math.max(0, start * (1 - i / steps));
      if (i >= steps) { this._stopFade(); if (a.pause) a.pause(); a.volume = MUSIC_VOLUME; }
    }, MUSIC_FADE_STEP_MS);
  }

  isPlaying() { return this._wanted && !this._settings.isMuted(); }

  destroy() {
    this._stopFade();
    if (this._audio && this._audio.pause) this._audio.pause();
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_MUTE_CHANGED, this._onMute);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MusicSystem, MUSIC_SRC, MUSIC_VOLUME };
}
