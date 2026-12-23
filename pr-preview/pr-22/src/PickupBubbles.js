'use strict';

// Pickups float inside bubbles (ADR-0062), like Treasure Cove's item bubbles, so
// power-ups read as "not a fish" at a glance. Drawn over the pickup sprite.

const PICKUP_BUBBLE_RADIUS = 0.52;   // of the sprite's diagonal (wide items like the chest stay snug)
const PICKUP_BUBBLE_EDGE   = 'rgba(220,245,255,0.75)';

class PickupBubbles {
  constructor(classNames) {
    this._classes = new Set(classNames || FISH_DEFINITIONS.filter(d => d.bubble).map(d => d.className));
    this._tick = 0;
  }

  has(enemy) {
    return !!enemy && this._classes.has(enemy.constructor.name)
      && !(typeof enemy.isCaptured === 'function' && enemy.isCaptured());
  }

  update() { this._tick++; }

  draw(ctx, enemies) {
    if (!enemies || !enemies.length || !ctx.createRadialGradient) return;
    const wobble = 1 + 0.04 * Math.sin(this._tick * 0.12);
    ctx.save();
    for (const e of enemies) {
      if (!this.has(e)) continue;
      const p = typeof e.getPosition === 'function' ? e.getPosition() : e._position;
      const s = typeof e.getSize === 'function' ? e.getSize() : e._size;
      const cx = p.getX() + s.getWidth() / 2, cy = p.getY() + s.getHeight() / 2;
      const r = Math.hypot(s.getWidth(), s.getHeight()) * PICKUP_BUBBLE_RADIUS * wobble;
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(0.7, 'rgba(160,220,255,0.08)');
      g.addColorStop(1, 'rgba(200,240,255,0.28)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PICKUP_BUBBLE_EDGE;
      ctx.lineWidth = 2;
      ctx.stroke();
      // highlight
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, Math.PI * 1.1, Math.PI * 1.45);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PickupBubbles };
}
