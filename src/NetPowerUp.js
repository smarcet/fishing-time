'use strict';

// Net power-up (ADR-0062), after Treasure Cove's net bubble. Catching a Net arms
// it; on the next hook, every other scoreable fish within NET_RADIUS of the hook
// is caught at once. Each one goes through EVENT_ENEMY_CAPTURED like a normal
// catch, so score, combo, coins, helm and round stats all count it. Bosses are
// excluded: the Lobster has to be fought for.

const NET_EFFECT_FRAMES = 32;
const NET_MIN_SCALE     = 0.7;  // radius floor on phones (spriteScale 0.48 made it ~82 px)
const NET_RING_COLOR    = 'rgba(232,244,255,0.95)';
const NET_HUD_SIZE      = 34;   // px at hudScale 1, under the telescope
const NET_HUD_X         = 20;
const NET_HUD_Y         = 190;

class NetPowerUp {
  constructor(options = {}) {
    this._scoreMap = options.scoreMap || FISH_SCORE_MAP;
    this._image = options.image !== undefined
      ? options.image
      : (typeof document !== 'undefined' && document.getElementById ? document.getElementById('net_sprite') : null);
    this._armed = false;
    this._effects = [];
    this._scale = 1;
    this._hudScale = 1;
    this._tick = 0;
    this._handleCapture = (e) => {
      const d = (e && e.detail) || {};
      if (d.enemyType === FISH_CLASS_NET) this.arm();
    };
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }

  setScale(spriteScale, hudScale) {
    this._scale = Number.isFinite(spriteScale) && spriteScale > 0 ? spriteScale : 1;
    this._hudScale = Number.isFinite(hudScale) && hudScale > 0 ? hudScale : 1;
  }

  arm() { this._armed = true; }
  isArmed() { return this._armed; }
  getRadius() { return NET_RADIUS * Math.max(NET_MIN_SCALE, this._scale); }

  _center(e) {
    const p = typeof e.getPosition === 'function' ? e.getPosition() : e._position;
    const s = typeof e.getSize === 'function' ? e.getSize() : e._size;
    return { x: p.getX() + s.getWidth() / 2, y: p.getY() + s.getHeight() / 2 };
  }

  // Which enemies the net takes, given the one the hook just caught.
  pick(hooked, enemies, hookX, hookY) {
    const r = this.getRadius();
    return (enemies || []).filter(e => {
      if (!e || e === hooked || e._netted) return false;
      if (typeof e.isCaptured === 'function' && e.isCaptured()) return false;
      if (BOSS_ENEMY_TYPES.includes(e._trafficType)) return false;
      const pts = this._scoreMap[e.constructor.name];
      if (!(pts > 0)) return false;
      const c = this._center(e);
      return Math.hypot(c.x - hookX, c.y - hookY) <= r;
    });
  }

  // Called by Game when the armed cast hooks something. Returns the netted fish.
  cast(hooked, enemies, hookX, hookY) {
    if (!this._armed) return [];
    this._armed = false;
    const netted = this.pick(hooked, enemies, hookX, hookY);
    this._effects.push({ x: hookX, y: hookY, life: NET_EFFECT_FRAMES, count: netted.length });
    netted.forEach(e => {
      e._netted = true;
      const c = this._center(e);
      if (typeof document !== 'undefined' && document.dispatchEvent) {
        document.dispatchEvent(new CustomEvent(EVENT_ENEMY_CAPTURED, {
          detail: { enemyType: e.constructor.name, x: c.x, y: c.y, netted: true },
        }));
      }
    });
    return netted;
  }

  update() {
    this._tick++;
    for (let i = this._effects.length - 1; i >= 0; i--) {
      if (--this._effects[i].life <= 0) this._effects.splice(i, 1);
    }
  }

  // World layer: the net sweeping out from the hook, with "NET xN".
  drawEffect(ctx) {
    if (!this._effects.length) return;
    const R = this.getRadius();
    ctx.save();
    for (const f of this._effects) {
      const t = 1 - f.life / NET_EFFECT_FRAMES;          // 0 -> 1
      const r = R * (0.3 + 0.7 * Math.min(1, t * 1.6));
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = NET_RING_COLOR;
      ctx.lineWidth = Math.max(2, 4 * this._scale);
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.stroke();
      // mesh: a few chords across the ring
      ctx.lineWidth = Math.max(1, 1.5 * this._scale);
      for (let k = -2; k <= 2; k++) {
        const o = (k / 3) * r;
        const half = Math.sqrt(Math.max(0, r * r - o * o));
        ctx.beginPath(); ctx.moveTo(f.x - half, f.y + o); ctx.lineTo(f.x + half, f.y + o); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(f.x + o, f.y - half); ctx.lineTo(f.x + o, f.y + half); ctx.stroke();
      }
      if (f.count > 0 && ctx.fillText) {
        ctx.font = `bold ${Math.round(28 * Math.max(0.6, this._scale))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd700';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'black';
        const label = `NET x${f.count}`;
        ctx.strokeText(label, f.x, f.y - r - 6);
        ctx.fillText(label, f.x, f.y - r - 6);
      }
    }
    ctx.restore();
  }

  // HUD: net icon while armed (top-left, under the telescope).
  drawHud(ctx) {
    if (!this._armed) return;
    const s = Math.max(this._hudScale, 0.62);
    const size = NET_HUD_SIZE * s;
    const x = NET_HUD_X * s, y = NET_HUD_Y * s;
    const pulse = 0.75 + 0.25 * Math.sin(this._tick * 0.15);
    ctx.save();
    ctx.globalAlpha = pulse;
    if (this._image) ctx.drawImage(this._image, x, y, size, size);
    ctx.font = `bold ${Math.round(20 * s)}px monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1, 3 * s);
    ctx.strokeStyle = 'black';
    ctx.fillStyle = '#e8f4ff';
    ctx.strokeText('NET', x + size + 6 * s, y + size / 2);
    ctx.fillText('NET', x + size + 6 * s, y + size / 2);
    ctx.restore();
  }

  destroy() {
    if (typeof document !== 'undefined' && document.removeEventListener) {
      document.removeEventListener(EVENT_ENEMY_CAPTURED, this._handleCapture);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { NetPowerUp };
}
