'use strict';

const RPB_X          = 10;
const RPB_Y          = 10;
const RPB_WIDTH      = 200;
const RPB_HEIGHT     = 20;
const RPB_LABEL_Y    = 26;
const RPB_BAR_Y      = 32;
const RPB_BG_PAD     = 6;
const RPB_SEGMENTS   = 10;
const RPB_SEG_GAP    = 2;
const RPB_BG_HEIGHT  = RPB_BAR_Y + RPB_HEIGHT - RPB_Y + RPB_BG_PAD * 2;
const RPB_FONT       = 'bold 12px monospace';
const RPB_TRACK_COLOR = 'rgba(0,0,0,0.35)';
const RPB_BG_COLOR   = 'rgba(0,0,0,0.55)';
const RPB_DIVIDER_COLOR = 'rgba(0,0,0,0.55)';

class ReelPowerBar {
  constructor() {
    this._visible = false;
    this._power   = 0;

    this._handlePowerChanged = (e) => {
      this._visible = true;
      this._power   = e.detail.power;
    };

    this._handleHookIdle = () => {
      this._visible = false;
    };

    if (typeof document !== 'undefined') {
      document.addEventListener(EVENT_REEL_POWER_CHANGED, this._handlePowerChanged);
      document.addEventListener(EVENT_HOOK_IDLE, this._handleHookIdle);
    }
  }

  // ADR-0063: portrait moves the bar under the top HUD row and shrinks it.
  setLayout({ top, scale } = {}) {
    this._top = Number.isFinite(top) ? top : null;
    this._scale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  update() {}

  draw(ctx) {
    if (!this._visible) return;
    const power = Math.max(0, Math.min(1, this._power));
    const r = Math.round(255 * (1 - power));
    const g = Math.round(255 * power);
    const fillColor = `rgb(${r},${g},0)`;

    ctx.save();
    if (this._top !== null && this._top !== undefined) {
      ctx.translate(0, this._top - RPB_Y + RPB_BG_PAD);
    }
    if (this._scale && this._scale !== 1) {
      ctx.translate(RPB_X, RPB_Y);
      ctx.scale(this._scale, this._scale);
      ctx.translate(-RPB_X, -RPB_Y);
    }
    ctx.fillStyle = RPB_BG_COLOR;
    ctx.fillRect(RPB_X - RPB_BG_PAD, RPB_Y - RPB_BG_PAD, RPB_WIDTH + RPB_BG_PAD * 2, RPB_BG_HEIGHT);
    ctx.fillStyle = 'white';
    ctx.font = RPB_FONT;
    ctx.fillText('TENSION', RPB_X, RPB_LABEL_Y);
    ctx.fillStyle = RPB_TRACK_COLOR;
    ctx.fillRect(RPB_X, RPB_BAR_Y, RPB_WIDTH, RPB_HEIGHT);
    ctx.fillStyle = fillColor;
    ctx.fillRect(RPB_X, RPB_BAR_Y, RPB_WIDTH * power, RPB_HEIGHT);
    ctx.fillStyle = RPB_DIVIDER_COLOR;
    for (let i = 1; i < RPB_SEGMENTS; i++) {
      const dividerX = RPB_X + (RPB_WIDTH / RPB_SEGMENTS) * i - RPB_SEG_GAP / 2;
      ctx.fillRect(dividerX, RPB_BAR_Y, RPB_SEG_GAP, RPB_HEIGHT);
    }
    ctx.restore();
  }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener(EVENT_REEL_POWER_CHANGED, this._handlePowerChanged);
      document.removeEventListener(EVENT_HOOK_IDLE, this._handleHookIdle);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ReelPowerBar };
}
