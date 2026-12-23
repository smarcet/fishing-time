'use strict';

const SCORE_MAP = FISH_SCORE_MAP;

// v2: score scale rebalanced in ADR-0043 -- old high scores are not comparable
const LS_KEY_HIGH_SCORE = 'fishingTime_highScore_v2';

const ESCAPE_PENALTY_DIVISOR = 2;
const EVADE_PENALTY_DIVISOR  = 4;

const HUD_FONT         = 'bold 34px monospace';
const HUD_LINE_WIDTH   = 3;
const HUD_STROKE_COLOR = 'black';
const HUD_FILL_COLOR   = 'white';
const HUD_MARGIN_RIGHT = 20;
const HUD_SCORE_Y      = 40;
const HUD_BEST_Y       = 85;
const HUD_GOAL_Y       = 130;   // ADR-0058
const HUD_COMBO_Y      = 175;
const HUD_GOAL_COLOR   = '#cfe8ff';
const HUD_GOAL_DONE_COLOR = '#00ff44';
const HUD_COMBO_COLOR  = '#ffd700';

const ANIM_COLOR_POSITIVE   = '#00dd55';
const ANIM_COLOR_NEGATIVE   = '#ff2244';
const ANIM_COLOR_TIME_BONUS = '#ffd700';
const ANIM_ALPHA_INITIAL  = 1.0;
const ANIM_ALPHA_DECAY    = 1 / 120;
const ANIM_VY             = -2;
const ANIM_FONT_SIZE_START = 24;
const ANIM_FONT_GROWTH    = 0.29;
const ANIM_LINE_WIDTH     = 2;
const ANIM_SHADOW_BLUR    = 18;

class ScoreSystem {
  constructor() {
    const hasStorage = typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function' && typeof localStorage.setItem === 'function';
    this._score = 0;
    this._streak = 0;  // consecutive positive catches (ADR-0044)
    this._goal = null;  // { goal, level } shown in the HUD (ADR-0058)
    this._highScore = hasStorage ? (parseInt(localStorage.getItem(LS_KEY_HIGH_SCORE)) || 0) : 0;
    this._startingHighScore = this._highScore;   // ADR-0057: "NEW RECORD!" is judged against this
    this._animations = [];
    this._scale = 1;

    this._handleCapture = (e) => {
      const base = SCORE_MAP[e.detail.enemyType];
      // 0-point pickups (message bottle, ADR-0049) are neutral: no score, no
      // popup, and they neither extend nor break the combo.
      if (base !== undefined && base !== 0) {
        let pts = base;
        let text;
        const before = this.getNextMultiplier();
        if (base > 0) {
          this._streak++;
          const mult = this.getMultiplier();
          pts = base * mult;
          text = mult > 1 ? `+${pts} x${mult}` : `+${pts}`;
        } else {
          this._streak = 0;
          text = `${pts}`;
        }
        this._score += pts;
        if (pts > 0 && this._score > this._highScore) this._highScore = this._score;
        this._persist();
        this._announceCombo(before);
        this._animations.push({
          text,
          x: e.detail.x ?? 0,
          y: e.detail.y ?? 0,
          alpha: ANIM_ALPHA_INITIAL,
          vy: ANIM_VY,
          color: pts > 0 ? ANIM_COLOR_POSITIVE : ANIM_COLOR_NEGATIVE,
          fontSize: ANIM_FONT_SIZE_START,
          fontGrowth: ANIM_FONT_GROWTH,
        });
      }
    };
    this._handleEscape = (e) => {
      const pts = SCORE_MAP[e.detail.enemyType];
      // Any escape breaks the combo -- including trap fish (Barracuda, JellyFish):
      // hooking them was the mistake, so letting them go must not be a free pass.
      if (pts !== undefined) {
        const before = this.getNextMultiplier();
        this._streak = 0;
        this._announceCombo(before);
      }
      if (pts !== undefined && pts > 0) {
        this._score -= Math.floor(pts / ESCAPE_PENALTY_DIVISOR);
        this._persist();
        const delta = -Math.floor(pts / ESCAPE_PENALTY_DIVISOR);
        this._animations.push({
          text: delta > 0 ? `+${delta}` : `${delta}`,
          x: e.detail.x ?? 0,
          y: e.detail.y ?? 0,
          alpha: ANIM_ALPHA_INITIAL,
          vy: ANIM_VY,
          color: delta > 0 ? ANIM_COLOR_POSITIVE : ANIM_COLOR_NEGATIVE,
          fontSize: ANIM_FONT_SIZE_START,
          fontGrowth: ANIM_FONT_GROWTH,
        });
      }
    };
    this._handleEvade = (e) => {
      const pts = SCORE_MAP[e.detail.enemyType];
      if (pts !== undefined && pts > 0) { this._score -= Math.floor(pts / EVADE_PENALTY_DIVISOR); this._persist(); }
    };
    // Flat bonus points (message bottle prize, ADR-0049): never multiplied,
    // never touch the streak.
    this._handleBonusPoints = (e) => {
      const d = (e && e.detail) || {};
      const pts = Number(d.points);
      if (!Number.isFinite(pts) || pts === 0) return;
      this._score += pts;
      if (this._score > this._highScore) this._highScore = this._score;
      this._persist();
      this._animations.push({
        text: d.label ? `${d.label} +${pts}` : `+${pts}`,
        x: d.x ?? 0,
        y: d.y ?? 0,
        alpha: ANIM_ALPHA_INITIAL,
        vy: ANIM_VY,
        color: ANIM_COLOR_TIME_BONUS,
        fontSize: ANIM_FONT_SIZE_START,
        fontGrowth: ANIM_FONT_GROWTH,
      });
    };
    this._handleTimeBonus = (e) => {
      this._animations.push({
        text: `+${e.detail.seconds}s`,
        x: e.detail.x ?? 0,
        y: e.detail.y ?? 0,
        alpha: ANIM_ALPHA_INITIAL,
        vy: ANIM_VY,
        color: ANIM_COLOR_TIME_BONUS,
        fontSize: ANIM_FONT_SIZE_START,
        fontGrowth: ANIM_FONT_GROWTH,
      });
    };
    if (typeof document !== 'undefined') {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
      document.addEventListener(EVENT_ENEMY_ESCAPED, this._handleEscape);
      document.addEventListener(EVENT_ENEMY_EVADED, this._handleEvade);
      document.addEventListener(EVENT_TIME_BONUS, this._handleTimeBonus);
      document.addEventListener(EVENT_BONUS_POINTS, this._handleBonusPoints);
    }
  }

  update() {
    for (const a of this._animations) {
      a.y += a.vy;
      a.alpha -= ANIM_ALPHA_DECAY;
      if (a.fontGrowth) a.fontSize += a.fontGrowth;
    }
    this._animations = this._animations.filter(a => a.alpha > 0);
  }

  _persist() {
    if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') return;
    localStorage.setItem(LS_KEY_HIGH_SCORE, String(this._highScore));
  }

  getScore() { return this._score; }

  getStartingHighScore() { return this._startingHighScore; }

  setGoal(goal, level) {
    this._goal = Number.isFinite(goal) ? { goal, level: Number.isFinite(level) ? level : 1 } : null;
  }

  getStreak() { return this._streak; }

  // Tell listeners (SoundFx) when the multiplier the next catch would get
  // changes: a level up or a broken combo (ADR-0054).
  _announceCombo(before) {
    const after = this.getNextMultiplier();
    if (after === before || typeof document === 'undefined' || !document.dispatchEvent) return;
    document.dispatchEvent(new CustomEvent(EVENT_COMBO_CHANGED, { detail: { multiplier: after, previous: before } }));
  }

  // Multiplier applied to the *current* catch: streak 1-3 -> x1, 4-6 -> x2, ...
  getMultiplier() {
    if (this._streak <= 0) return 1;
    const level = 1 + Math.floor((this._streak - 1) / TUNING.comboPerLevel);
    return Math.min(TUNING.comboMax, level);
  }

  // Multiplier the *next* positive catch would get; shown in the HUD.
  getNextMultiplier() {
    const level = 1 + Math.floor(this._streak / TUNING.comboPerLevel);
    return Math.min(TUNING.comboMax, level);
  }

  setScale(scale) {
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  draw(ctx, canvasWidth) {
    const scale = this._scale;
    ctx.save();
    ctx.font = `bold ${Math.round(34 * scale)}px monospace`;
    ctx.textAlign = 'right';
    ctx.lineWidth = Math.max(1, HUD_LINE_WIDTH * scale);
    ctx.strokeStyle = HUD_STROKE_COLOR;
    ctx.fillStyle = HUD_FILL_COLOR;
    const x = canvasWidth - HUD_MARGIN_RIGHT * scale;
    const scoreY = HUD_SCORE_Y * scale;
    const bestY = HUD_BEST_Y * scale;
    const scoreColor = this._score < 0 ? ANIM_COLOR_NEGATIVE : this._score > 0 ? ANIM_COLOR_POSITIVE : HUD_FILL_COLOR;
    ctx.fillStyle = scoreColor;
    ctx.strokeText(`Score: ${this._score}`, x, scoreY);
    ctx.fillText(`Score: ${this._score}`, x, scoreY);
    ctx.fillStyle = HUD_FILL_COLOR;
    ctx.strokeText(`Best: ${this._highScore}`, x, bestY);
    ctx.fillText(`Best: ${this._highScore}`, x, bestY);
    if (this._goal) {
      const goalText = `Goal ${this._goal.goal} · Lv ${this._goal.level}`;
      ctx.fillStyle = this._score >= this._goal.goal ? HUD_GOAL_DONE_COLOR : HUD_GOAL_COLOR;
      ctx.strokeText(goalText, x, HUD_GOAL_Y * scale);
      ctx.fillText(goalText, x, HUD_GOAL_Y * scale);
    }
    const nextMult = this.getNextMultiplier();
    if (nextMult > 1) {
      const comboText = `Combo x${nextMult}`;
      ctx.fillStyle = HUD_COMBO_COLOR;
      ctx.strokeText(comboText, x, HUD_COMBO_Y * scale);
      ctx.fillText(comboText, x, HUD_COMBO_Y * scale);
    }
    ctx.textAlign = 'left';
    ctx.lineWidth = Math.max(1, ANIM_LINE_WIDTH * scale);
    for (const a of this._animations) {
      const color = a.color || ANIM_COLOR_POSITIVE;
      ctx.globalAlpha = a.alpha;
      ctx.font = `bold ${Math.round((a.fontSize ?? ANIM_FONT_SIZE_START) * scale)}px monospace`;
      ctx.shadowBlur = ANIM_SHADOW_BLUR;
      ctx.shadowColor = color;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      const ax = a.x - (this._cameraX || 0);   // popups live in the sea (ADR-0064)
      ctx.strokeText(a.text, ax, a.y);
      ctx.fillText(a.text, ax, a.y);
    }
    ctx.restore();
  }

  // ADR-0064: popups are placed in sea coordinates; the HUD is drawn in screen
  // space, so it shifts them by the camera.
  setCameraX(x) { this._cameraX = Number.isFinite(x) ? x : 0; }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
      document.removeEventListener(EVENT_ENEMY_ESCAPED, this._handleEscape);
      document.removeEventListener(EVENT_ENEMY_EVADED, this._handleEvade);
      document.removeEventListener(EVENT_TIME_BONUS, this._handleTimeBonus);
      document.removeEventListener(EVENT_BONUS_POINTS, this._handleBonusPoints);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ScoreSystem, SCORE_MAP };
}
