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
    this._images = options.images || (d && d.images ? Array.from(d.images) : []);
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

  // Fade out, then remove from layout so it never blocks input.
  finish(canvas) {
    if (this._finished) return;
    this._finished = true;
    if (canvas && canvas.classList) canvas.classList.add('is-ready');
    if (!this._root) return;
    if (this._text) this._text.textContent = 'Ready!';
    if (this._fill && this._fill.style) this._fill.style.width = '100%';
    if (this._root.classList) this._root.classList.add('is-done');
    const hide = () => { this._root.hidden = true; };
    if (this._root.addEventListener) this._root.addEventListener('transitionend', hide, { once: true });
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
