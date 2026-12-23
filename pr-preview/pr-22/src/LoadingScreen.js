'use strict';

// Loading screen (ADR-0051). The markup (#loading-screen) is in index.html, so it
// shows from the very first paint. This class only reports image progress
// ("Loading... 42%") and fades the screen out once main.js has started the game.

class LoadingScreen {
  constructor(options = {}) {
    this._document = options.document || (typeof document !== 'undefined' ? document : null);
    const d = this._document;
    this._root = d ? d.getElementById('loading-screen') : null;
    this._text = d ? d.getElementById('loading-text') : null;
    this._fill = d ? d.getElementById('loading-bar-fill') : null;
    this._title = d ? d.querySelector && d.querySelector('.loading-title') : null;
    this._bar = d ? d.querySelector && d.querySelector('.loading-bar') : null;
    this._button = d ? d.getElementById('start-button') : null;
    this._hint = d ? d.getElementById('start-hint') : null;
    this._window = options.window || (typeof window !== 'undefined' ? window : null);
    this._images = options.images || (d && d.images ? Array.from(d.images) : []);
    this._waiting = null;   // { onGo, cleanup } while the screen waits for a tap/key
    this._done = 0;
    this._finished = false;
    this._onOne = () => { this._done++; this._render(); };
  }

  // Counts images already loaded and listens for the rest (errors count too,
  // so a missing asset can't freeze the bar).
  track() {
    this._done = 0;
    this._images.forEach(img => {
      if (img.complete) {
        this._done++;
      } else if (img.addEventListener) {
        img.addEventListener('load', this._onOne, { once: true });
        img.addEventListener('error', this._onOne, { once: true });
      }
    });
    this._render();
    return this;
  }

  getProgress() {
    const total = this._images.length;
    return total === 0 ? 1 : Math.min(1, this._done / total);
  }

  _render() {
    if (this._finished) return;
    const pct = Math.round(this.getProgress() * 100);
    if (this._text) this._text.textContent = `Loading... ${pct}%`;
    if (this._fill && this._fill.style) this._fill.style.width = `${pct}%`;
  }

  // Loaded: swap the progress bar for "Tap to play" and wait for the player
  // (ADR-0052). The tap also counts as the user gesture browsers require
  // before they allow sound.
  ready(canvas, onStart) {
    if (canvas && canvas.classList) canvas.classList.add('is-ready');
    this._finished = true;
    this._prompt({ title: null, text: 'Ready!', button: 'Tap to play' }, onStart);
  }

  // Tab came back: same screen, "Paused" (ADR-0052).
  showPause(onResume) {
    if (this._root) {
      this._root.hidden = false;
      if (this._root.classList) this._root.classList.remove('is-done');
    }
    this._prompt({ title: 'Paused', text: '', button: 'Tap to continue' }, onResume);
  }

  isWaiting() { return this._waiting !== null; }

  _prompt({ title, text, button }, onGo) {
    if (this._waiting) this._waiting.cleanup();
    if (this._title && title) this._title.textContent = title;
    if (this._text) this._text.textContent = text;
    if (this._bar) this._bar.hidden = true;
    if (this._root && this._root.classList) this._root.classList.add('is-attract');   // ADR-0060
    if (this._button) { this._button.hidden = false; this._button.textContent = button; }
    if (this._hint) this._hint.hidden = false;
    if (!this._root) { if (onGo) onGo(); return; }

    const go = (event) => {
      if (event && event.type === 'keydown' && event.key !== ' ' && event.key !== 'Enter') return;
      if (event && event.preventDefault) event.preventDefault();
      // Stop the Space/Enter here (capture phase on window) so the game's own
      // keyboard handler never sees it as a cast.
      if (event && event.type === 'keydown' && event.stopPropagation) event.stopPropagation();
      this._waiting.cleanup();
      this._waiting = null;
      this.finish();
      if (onGo) onGo();
    };
    const win = this._window;
    // Capture phase on window, so the Space/Enter that dismisses the screen is
    // handled here first; Game.start() also clears any cast it triggered.
    if (this._root.addEventListener) this._root.addEventListener('click', go);
    if (win && win.addEventListener) win.addEventListener('keydown', go, true);
    this._waiting = {
      cleanup: () => {
        if (this._root.removeEventListener) this._root.removeEventListener('click', go);
        if (win && win.removeEventListener) win.removeEventListener('keydown', go, true);
      },
    };
  }

  // Fade out, then remove from layout so it never blocks input.
  finish(canvas) {
    this._finished = true;
    if (canvas && canvas.classList) canvas.classList.add('is-ready');
    if (!this._root) return;
    if (this._fill && this._fill.style) this._fill.style.width = '100%';
    if (this._root.classList) this._root.classList.add('is-done');
    const root = this._root;
    const hide = () => { if (root.classList && root.classList.contains && !root.classList.contains('is-done')) return; root.hidden = true; };
    if (root.addEventListener) root.addEventListener('transitionend', hide, { once: true });
    setTimeout(hide, 600);   // fallback when transitions don't fire (reduced motion, background tab)
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  // Start tracking as soon as the <img> tags exist; main.js finishes it on window load.
  document.addEventListener('DOMContentLoaded', () => {
    window.__loadingScreen = new LoadingScreen().track();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LoadingScreen };
}
