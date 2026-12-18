'use strict';

const { AudioSettings, MusicSystem, AudioSystem, SoundFx } = require('../index.js');
const { AUDIO_SETTINGS_STORAGE_KEY } = require('../src/AudioSettings');
const { MUSIC_SRC, MUSIC_VOLUME } = require('../src/MusicSystem');
const { EVENT_MUTE_CHANGED } = require('../src/constants');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}

function fakeAudio() {
  return { src: '', loop: false, volume: 1, currentTime: 42, paused: true,
           play: jest.fn(function () { this.paused = false; return Promise.resolve(); }),
           pause: jest.fn(function () { this.paused = true; }) };
}

function withDocument(fn) {
  const saved = global.document;
  const listeners = {};
  global.document = {
    addEventListener: jest.fn((t, f) => { (listeners[t] = listeners[t] || []).push(f); }),
    removeEventListener: jest.fn((t, f) => { listeners[t] = (listeners[t] || []).filter(x => x !== f); }),
    dispatchEvent: jest.fn(e => (listeners[e.type] || []).forEach(f => f(e))),
  };
  try { return fn(listeners); } finally { global.document = saved; }
}

afterEach(() => AudioSettings._reset());

describe('AudioSettings (ADR-0056)', () => {
  test('defaults to sound on, remembers the choice, announces changes', () => {
    withDocument((listeners) => {
      const storage = memoryStorage();
      expect(AudioSettings.load(storage)).toBe(false);
      const seen = [];
      document.addEventListener(EVENT_MUTE_CHANGED, e => seen.push(e.detail.muted));
      AudioSettings.toggle();
      expect(AudioSettings.isMuted()).toBe(true);
      expect(storage.data[AUDIO_SETTINGS_STORAGE_KEY]).toBe('1');
      AudioSettings.setMuted(true);   // no change -> no event
      AudioSettings.toggle();
      expect(seen).toEqual([true, false]);
    });
  });

  test('a saved mute survives a reload', () => {
    expect(AudioSettings.load(memoryStorage({ [AUDIO_SETTINGS_STORAGE_KEY]: '1' }))).toBe(true);
  });
});

describe('MusicSystem', () => {
  function make() {
    const audio = fakeAudio();
    const timers = [];
    const music = new MusicSystem({
      createAudio: (src) => { audio.src = src; return audio; },
      setInterval: (fn) => { timers.push(fn); return timers.length; },
      clearInterval: () => { timers.length = 0; },
    });
    return { music, audio, timers };
  }

  test('start() plays the round track from the top, looped, at music volume', () => {
    const { music, audio } = make();
    music.start();
    expect(audio.src).toBe(MUSIC_SRC);
    expect(audio.loop).toBe(true);
    expect(audio.volume).toBe(MUSIC_VOLUME);
    expect(audio.currentTime).toBe(0);
    expect(audio.play).toHaveBeenCalled();
    expect(music.isPlaying()).toBe(true);
  });

  test('pause/resume follow the game', () => {
    const { music, audio } = make();
    music.start();
    music.pause();
    expect(audio.pause).toHaveBeenCalled();
    expect(music.isPlaying()).toBe(false);
    music.resume();
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  test('fadeOut lowers the volume to silence, then pauses', () => {
    const { music, audio, timers } = make();
    music.start();
    music.fadeOut();
    const tick = timers[0];
    tick();
    expect(audio.volume).toBeLessThan(MUSIC_VOLUME);
    for (let i = 0; i < 100 && timers.length; i++) tick();
    expect(audio.pause).toHaveBeenCalled();
    expect(music.isPlaying()).toBe(false);
  });

  test('mute silences it at once; unmute brings it back only if a round is running', () => {
    withDocument((listeners) => {
      const { music, audio } = make();
      music.start();
      AudioSettings.setMuted(true);
      expect(audio.pause).toHaveBeenCalled();
      expect(music.isPlaying()).toBe(false);
      AudioSettings.setMuted(false);
      expect(audio.play).toHaveBeenCalledTimes(2);
      music.pause();
      AudioSettings.setMuted(true);
      AudioSettings.setMuted(false);
      expect(audio.play).toHaveBeenCalledTimes(2);
      music.destroy();
    });
  });

  test('no Audio support: everything is a no-op', () => {
    const music = new MusicSystem({ createAudio: () => null });
    expect(() => { music.start(); music.pause(); music.resume(); music.fadeOut(); }).not.toThrow();
  });
});

describe('mute reaches every sound', () => {
  test('mp3 effects are skipped while muted', () => {
    const saved = global.Audio;
    const created = [];
    global.Audio = jest.fn(src => { created.push(src); return { play: () => Promise.resolve() }; });
    try {
      const sys = Object.create(AudioSystem.prototype);
      AudioSettings._muted = true;
      sys._play('sfx/fish.mp3');
      expect(created).toHaveLength(0);
      AudioSettings._muted = false;
      sys._play('sfx/fish.mp3');
      expect(created).toEqual(['sfx/fish.mp3']);
    } finally {
      global.Audio = saved;
    }
  });

  test('synth effects are skipped while muted', () => {
    const osc = jest.fn(() => ({ type: '', frequency: { setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() }, connect: jest.fn(), start: jest.fn(), stop: jest.fn() }));
    const ctx = { currentTime: 0, destination: {}, state: 'running',
                  createGain: () => ({ gain: { value: 0, setValueAtTime: jest.fn(), exponentialRampToValueAtTime: jest.fn() }, connect: jest.fn() }),
                  createOscillator: osc };
    const fx = new SoundFx({ createContext: () => ctx });
    fx.unlock();
    AudioSettings._muted = true;
    fx.helm();
    expect(osc).not.toHaveBeenCalled();
    AudioSettings._muted = false;
    fx.helm();
    expect(osc).toHaveBeenCalled();
  });
});

describe('Game drives the music', () => {
  const { Game } = require('../src/Game');
  function makeGame() {
    const game = Object.create(Game.prototype);
    game._music = { start: jest.fn(), pause: jest.fn(), resume: jest.fn(), fadeOut: jest.fn() };
    game._soundFx = { unlock: jest.fn() };
    game._player = null;
    game._gameResult = null;
    return game;
  }

  test('start() starts it, suspend pauses, resume resumes', () => {
    const game = makeGame();
    game._waitingToStart = true;
    game.start();
    expect(game._music.start).toHaveBeenCalled();
    game.setSuspended(true);
    expect(game._music.pause).toHaveBeenCalled();
    game.setSuspended(false);
    expect(game._music.resume).toHaveBeenCalled();
  });

  test('resuming after the round ended does not restart the music', () => {
    const game = makeGame();
    game._gameResult = 'lose';
    game.setSuspended(true);
    game.setSuspended(false);
    expect(game._music.resume).not.toHaveBeenCalled();
  });
});
