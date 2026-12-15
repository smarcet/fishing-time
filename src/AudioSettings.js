'use strict';

// Global mute switch for every sound in the game (ADR-0056): music, mp3 effects
// and synthesised effects. Persisted in localStorage. Changes are announced with
// EVENT_MUTE_CHANGED so MusicSystem / SoundFx can react immediately.

const AUDIO_SETTINGS_STORAGE_KEY = 'fishingTime_muted';

const AudioSettings = {
  _muted: false,
  _storage: null,

  load(storage) {
    this._storage = storage || null;
    try { this._muted = !!storage && storage.getItem(AUDIO_SETTINGS_STORAGE_KEY) === '1'; } catch (e) { this._muted = false; }
    return this._muted;
  },

  isMuted() { return this._muted; },

  setMuted(muted) {
    const next = muted === true;
    if (next === this._muted) return this._muted;
    this._muted = next;
    if (this._storage) {
      try { this._storage.setItem(AUDIO_SETTINGS_STORAGE_KEY, next ? '1' : '0'); } catch (e) { /* private mode */ }
    }
    if (typeof document !== 'undefined' && document.dispatchEvent) {
      document.dispatchEvent(new CustomEvent(EVENT_MUTE_CHANGED, { detail: { muted: next } }));
    }
    return this._muted;
  },

  toggle() { return this.setMuted(!this._muted); },

  // Tests only.
  _reset() { this._muted = false; this._storage = null; },
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AudioSettings, AUDIO_SETTINGS_STORAGE_KEY };
}
