'use strict';

// ADR-0065: when the screen is a window onto a wider sea (portrait, ADR-0064),
// show which side a boss or a bubbled power-up is swimming on.

const OSI_MARGIN        = 6;     // px from the screen edge
const OSI_BOSS_SIZE     = 26;    // arrow length at hudScale 1 (bosses)
const OSI_PICKUP_SIZE   = 18;    // arrow length at hudScale 1 (pickups)
const OSI_MIN_SCALE     = 0.7;   // keep the arrows readable on phones
const OSI_TOP_MIN       = 150;   // px: below the top HUD row
const OSI_BOTTOM_MARGIN = 150;   // px: above the touch and mute buttons
const OSI_BOSS_COLOR    = '#ffd700';
const OSI_PICKUP_COLOR  = '#9fe8ff';

class OffscreenIndicators {
  constructor(options = {}) {
    this._bossTypes = new Set(options.bossTypes || (typeof BOSS_ENEMY_TYPES !== 'undefined' ? BOSS_ENEMY_TYPES : []));
    this._pickupClasses = new Set(options.pickupClasses
      || (typeof FISH_DEFINITIONS !== 'undefined' ? FISH_DEFINITIONS.filter(d => d.bubble).map(d => d.className) : []));
    this._scale = 1;
    this._tick = 0;
  }

  setScale(hudScale) { this._scale = Math.max(OSI_MIN_SCALE, Number.isFinite(hudScale) && hudScale > 0 ? hudScale : 1); }

  update() { this._tick++; }

  _kind(e) {
    if (!e || (typeof e.isCaptured === 'function' && e.isCaptured())) return null;
    if (this._bossTypes.has(e._trafficType)) return 'boss';
    if (this._pickupClasses.has(e.constructor && e.constructor.name)) return 'pickup';
    return null;
  }

  // Which arrows to draw: one per off-window boss/pickup, on the side it is on.
  // Pure (no drawing) so it can be tested.
  compute(enemies, cameraX, viewW, viewH) {
    const out = [];
    if (!enemies) return out;
    const top = Math.min(OSI_TOP_MIN, viewH / 3);
    const bottom = Math.max(top, viewH - OSI_BOTTOM_MARGIN);
    for (const e of enemies) {
      const kind = this._kind(e);
      if (!kind) continue;
      const p = e.getPosition(), s = e.getSize();
      const left = p.getX() - cameraX, right = left + s.getWidth();
      let side = null;
      if (right < 0) side = 'left';
      else if (left > viewW) side = 'right';
      if (!side) continue;
      const cy = p.getY() + s.getHeight() / 2;
      out.push({ kind, side, y: Math.min(bottom, Math.max(top, cy)) });
    }
    return out;
  }

  draw(ctx, enemies, cameraX, viewW, viewH, worldW) {
    if (!(worldW > viewW)) return;   // whole sea on screen: nothing is hidden
    const arrows = this.compute(enemies, cameraX, viewW, viewH);
    if (!arrows.length) return;
    const pulse = 0.5 + 0.5 * Math.sin(this._tick * 0.15);
    ctx.save();
    for (const a of arrows) {
      const boss = a.kind === 'boss';
      const len = (boss ? OSI_BOSS_SIZE * (1 + 0.15 * pulse) : OSI_PICKUP_SIZE) * this._scale * 1.6;
      const half = len * 0.6;
      const dir = a.side === 'left' ? -1 : 1;
      const tipX = a.side === 'left' ? OSI_MARGIN : viewW - OSI_MARGIN;
      const baseX = tipX - dir * len;
      ctx.globalAlpha = boss ? 0.75 + 0.25 * pulse : 0.85;
      ctx.beginPath();
      ctx.moveTo(tipX, a.y);
      ctx.lineTo(baseX, a.y - half);
      ctx.lineTo(baseX, a.y + half);
      ctx.closePath();
      ctx.fillStyle = boss ? OSI_BOSS_COLOR : OSI_PICKUP_COLOR;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 2;
      if (boss) { ctx.shadowColor = OSI_BOSS_COLOR; ctx.shadowBlur = 12 * pulse; }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
    }
    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { OffscreenIndicators };
}
