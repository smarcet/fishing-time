'use strict';

// Live balance panel (ADR-0053). Only built with ?tune=1. Edits TUNING in place,
// remembers the values in localStorage (only for ?tune=1 sessions), restarts the
// round on demand and copies the values as code to paste back into the repo.

const TUNING_STORAGE_KEY = 'fishingTime_tuning';

// key -> how to edit it and where it lives in the code.
const TUNING_FIELDS = Object.freeze([
  { key: 'goalScore',        label: 'Goal score',              min: 200, max: 10000, step: 100, when: 'live',    code: 'const GAME_NEEDED_SCORE = {v};',            file: 'src/constants.js' },
  { key: 'goalStep',         label: 'Goal step per level',     min: 0,   max: 5000,  step: 100, when: 'live',    code: 'const GOAL_STEP_PER_LEVEL = {v};',          file: 'src/constants.js' },
  { key: 'roundSeconds',     label: 'Round length (s)',        min: 30,  max: 300,   step: 5,   when: 'restart', code: 'const ROUND_DURATION_SECONDS = {v};',       file: 'src/constants.js' },
  { key: 'comboPerLevel',    label: 'Combo: catches per level',min: 1,   max: 10,    step: 1,   when: 'live',    code: 'const COMBO_CATCHES_PER_LEVEL = {v};',      file: 'src/constants.js' },
  { key: 'comboMax',         label: 'Combo: max multiplier',   min: 1,   max: 10,    step: 1,   when: 'live',    code: 'const COMBO_MAX_MULTIPLIER    = {v};',      file: 'src/constants.js' },
  { key: 'helmSlots',        label: 'Helm: slots',             min: 1,   max: 8,     step: 1,   when: 'restart', code: 'const HELM_SLOTS          = {v};',         file: 'src/constants.js' },
  { key: 'helmMinScore',     label: 'Helm: min base score',    min: 5,   max: 1200,  step: 5,   when: 'restart', code: 'const HELM_MIN_SCORE      = {v};',         file: 'src/constants.js' },
  { key: 'helmBonusSeconds', label: 'Helm: bonus (s)',         min: 1,   max: 60,    step: 1,   when: 'restart', code: 'const HELM_BONUS_SECONDS  = {v};',         file: 'src/constants.js' },
  { key: 'reelPower',        label: 'Reel power per tap',      min: 5,   max: 60,    step: 1,   when: 'live',    code: 'const HOOK_STRUGGLE_REEL_POWER      = {v};', file: 'src/constants.js' },
  { key: 'depthDarkness',    label: 'Depth darkness (0-1)',    min: 0,   max: 1,     step: 0.1, when: 'live',    code: 'const DEPTH_DARKNESS = {v};',               file: 'src/constants.js' },
  { key: 'telescopeSeconds', label: 'Telescope (s)',           min: 2,   max: 30,    step: 1,   when: 'live',    code: 'const TELESCOPE_DURATION_FRAMES = {v60};',   file: 'src/constants.js' },
]);

class TuningPanel {
  // Pure helpers (no DOM) so they can be unit-tested.
  static clamp(field, value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return TUNING_DEFAULTS[field.key];
    const stepped = Math.round(n / field.step) * field.step;
    return Math.min(field.max, Math.max(field.min, stepped));
  }

  static load(storage, tuning = TUNING) {
    if (!storage || typeof storage.getItem !== 'function') return tuning;
    let saved = null;
    try { saved = JSON.parse(storage.getItem(TUNING_STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
    if (!saved || typeof saved !== 'object') return tuning;
    TUNING_FIELDS.forEach(f => {
      if (saved[f.key] !== undefined) tuning[f.key] = TuningPanel.clamp(f, saved[f.key]);
    });
    return tuning;
  }

  static save(storage, tuning = TUNING) {
    if (!storage || typeof storage.setItem !== 'function') return;
    const out = {};
    TUNING_FIELDS.forEach(f => { out[f.key] = tuning[f.key]; });
    try { storage.setItem(TUNING_STORAGE_KEY, JSON.stringify(out)); } catch (e) { /* private mode */ }
  }

  static reset(storage, tuning = TUNING) {
    Object.assign(tuning, TUNING_DEFAULTS);
    if (storage && typeof storage.removeItem === 'function') {
      try { storage.removeItem(TUNING_STORAGE_KEY); } catch (e) { /* ignore */ }
    }
    return tuning;
  }

  // Code to paste back into the repo, grouped by file; only changed values.
  static toCode(tuning = TUNING) {
    const byFile = {};
    TUNING_FIELDS.forEach(f => {
      if (tuning[f.key] === TUNING_DEFAULTS[f.key]) return;
      const line = f.code.replace('{v60}', String(Math.round(tuning[f.key] * 60))).replace('{v}', String(tuning[f.key]));
      (byFile[f.file] = byFile[f.file] || []).push(line);
    });
    const files = Object.keys(byFile);
    if (!files.length) return '// No changes from the defaults.';
    return files.map(file => `// ${file}\n${byFile[file].join('\n')}`).join('\n\n');
  }

  constructor({ document: doc, storage, onRestart, canRestart, onFocus } = {}) {
    this._doc = doc || (typeof document !== 'undefined' ? document : null);
    this._storage = storage || null;
    this._onRestart = onRestart || (() => {});
    // e.g. refuse while the mobile portrait block is up: reset() would unpause it.
    this._canRestart = canRestart || (() => true);
    // Keys released while focus is in the panel never reach the game, so let
    // the game drop held input when focus enters the panel.
    this._onFocus = onFocus || (() => {});
    this._inputs = {};
    this._root = null;
  }

  mount() {
    const d = this._doc;
    if (!d || !d.createElement) return this;
    const root = d.createElement('div');
    root.id = 'tuning-panel';
    root.className = 'tuning-panel';
    // Typing in the panel must not steer the boat or cast.
    root.addEventListener('keydown', e => e.stopPropagation());
    root.addEventListener('keyup', e => e.stopPropagation());
    root.addEventListener('focusin', () => this._onFocus());

    const header = d.createElement('button');
    header.type = 'button';
    header.className = 'tuning-toggle';
    header.textContent = 'Tune';
    header.addEventListener('click', () => root.classList.toggle('is-open'));
    root.appendChild(header);

    const body = d.createElement('div');
    body.className = 'tuning-body';
    TUNING_FIELDS.forEach(f => {
      const row = d.createElement('label');
      row.className = 'tuning-row';
      const name = d.createElement('span');
      name.textContent = f.when === 'restart' ? `${f.label} *` : f.label;
      const input = d.createElement('input');
      input.type = 'number';
      input.min = String(f.min); input.max = String(f.max); input.step = String(f.step);
      input.value = String(TUNING[f.key]);
      input.addEventListener('change', () => {
        TUNING[f.key] = TuningPanel.clamp(f, input.value);
        input.value = String(TUNING[f.key]);
        TuningPanel.save(this._storage);
      });
      this._inputs[f.key] = input;
      row.appendChild(name);
      row.appendChild(input);
      body.appendChild(row);
    });

    const note = d.createElement('div');
    note.className = 'tuning-note';
    note.textContent = '* applies from the next round';
    body.appendChild(note);

    const actions = d.createElement('div');
    actions.className = 'tuning-actions';
    const btn = (text, fn) => {
      const b = d.createElement('button');
      b.type = 'button'; b.textContent = text; b.addEventListener('click', fn);
      actions.appendChild(b); return b;
    };
    btn('Restart round', () => this.restart());
    btn('Copy as code', () => this.copy());
    btn('Defaults', () => { TuningPanel.reset(this._storage); this.refresh(); });
    body.appendChild(actions);

    const status = d.createElement('div');
    status.className = 'tuning-status';
    body.appendChild(status);
    this._status = status;

    root.appendChild(body);
    d.body.appendChild(root);
    this._root = root;
    return this;
  }

  restart() {
    if (!this._canRestart()) {
      if (this._status) this._status.textContent = 'Rotate to landscape to restart.';
      return false;
    }
    this._onRestart();
    return true;
  }

  refresh() {
    TUNING_FIELDS.forEach(f => { if (this._inputs[f.key]) this._inputs[f.key].value = String(TUNING[f.key]); });
  }

  copy() {
    const code = TuningPanel.toCode();
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const done = () => { if (this._status) this._status.textContent = 'Copied!'; };
    if (nav && nav.clipboard && nav.clipboard.writeText) {
      nav.clipboard.writeText(code).then(done, () => this._showCode(code));
    } else {
      this._showCode(code);
    }
    return code;
  }

  _showCode(code) {
    if (this._status) this._status.textContent = code;   // fallback: select and copy by hand
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TuningPanel, TUNING_FIELDS, TUNING_STORAGE_KEY };
}
