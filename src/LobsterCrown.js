'use strict';

// ADR-0067: the King Lobster wears a crown - drawn in code (gold points,
// band, gems, a twinkle) and pinned to its head in every animation frame.

// Eye position (fraction of the 808x384 frame) for each of the 36 frames,
// row by row; measured from lobster3_sprite.png. The crown sits just above.
const CROWN_EYE_BY_FRAME = [
  [0.558, 0.289], [0.561, 0.299], [0.556, 0.299], [0.553, 0.315], [0.551, 0.32], [0.556, 0.326],
  [0.561, 0.336], [0.561, 0.336], [0.561, 0.315], [0.558, 0.32], [0.566, 0.326], [0.558, 0.305],
  [0.568, 0.294], [0.573, 0.305], [0.561, 0.294], [0.571, 0.299], [0.571, 0.294], [0.561, 0.284],
  [0.573, 0.289], [0.568, 0.299], [0.566, 0.294], [0.563, 0.299], [0.556, 0.326], [0.556, 0.331],
  [0.561, 0.336], [0.561, 0.32], [0.561, 0.336], [0.556, 0.32], [0.566, 0.31], [0.556, 0.31],
  [0.568, 0.315], [0.568, 0.289], [0.571, 0.284], [0.571, 0.299], [0.571, 0.279], [0.571, 0.279]
];
const CROWN_OFFSET_X   = 0.012;   // from the eye, fraction of frame width (toward the head top)
const CROWN_OFFSET_Y   = -0.045;  // from the eye, fraction of frame height
const CROWN_WIDTH      = 0.14;    // fraction of the drawn width (code-drawn fallback)
const CROWN_IMG_WIDTH  = 0.12;    // fraction of the drawn width (crown.svg)
const CROWN_IMG_BASE   = 0.88;    // band bottom, as a fraction of the image height
const CROWN_TILT       = -0.22;   // rad: leans back toward the tail, a little rakish
const CROWN_POINTS     = 5;
const CROWN_GOLD_LIGHT = '#fff1a0';
const CROWN_GOLD       = '#ffc81e';
const CROWN_GOLD_DARK  = '#b8790a';
const CROWN_OUTLINE    = '#5a3300';
const CROWN_GEMS       = ['#e8102c', '#1f7bff', '#e8102c'];

class LobsterCrown {
  // Anchor (base centre of the crown) in frame fractions for a sprite frame.
  static anchor(frameX = 0, frameY = 0, cols = 6) {
    const i = Math.max(0, Math.min(CROWN_EYE_BY_FRAME.length - 1, frameY * cols + frameX));
    const [ex, ey] = CROWN_EYE_BY_FRAME[i] || CROWN_EYE_BY_FRAME[0];
    return { x: ex + CROWN_OFFSET_X, y: ey + CROWN_OFFSET_Y };
  }

  // Draws the crown with its base centred at (x, y) in the current transform,
  // for a creature drawn w px wide. Mirror the transform to face left.
  static image() {
    if (typeof document === 'undefined' || !document.getElementById) return null;
    const img = document.getElementById('crown_sprite');
    return img && img.complete !== false && (img.naturalWidth || img.width) ? img : null;
  }

  static draw(ctx, x, y, w, tick = 0, image = LobsterCrown.image()) {
    if (image && ctx.drawImage) { LobsterCrown._drawImage(ctx, x, y, w, tick, image); return; }
    const cw = w * CROWN_WIDTH;
    const ch = cw * 0.78;
    const band = ch * 0.3;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(CROWN_TILT);
    // body: band + points
    ctx.beginPath();
    ctx.moveTo(-cw / 2, 0);
    ctx.lineTo(-cw / 2, -band);
    for (let i = 0; i < CROWN_POINTS; i++) {
      const x0 = -cw / 2 + (cw / CROWN_POINTS) * i;
      const tipX = x0 + cw / CROWN_POINTS / 2;
      const tall = i === Math.floor(CROWN_POINTS / 2) ? ch : ch * 0.82;
      ctx.lineTo(tipX, -tall);
      ctx.lineTo(x0 + cw / CROWN_POINTS, -band - ch * 0.12);
    }
    ctx.lineTo(cw / 2, -band);
    ctx.lineTo(cw / 2, 0);
    ctx.closePath();
    if (ctx.createLinearGradient) {
      const g = ctx.createLinearGradient(0, -ch, 0, 0);
      g.addColorStop(0, CROWN_GOLD_LIGHT);
      g.addColorStop(0.55, CROWN_GOLD);
      g.addColorStop(1, CROWN_GOLD_DARK);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = CROWN_GOLD;
    }
    ctx.fill();   // no shadowBlur: kept cheap on the boss (lobster test)
    ctx.lineWidth = Math.max(1, cw * 0.04);
    ctx.strokeStyle = CROWN_OUTLINE;
    ctx.stroke();
    // band line
    ctx.beginPath();
    ctx.moveTo(-cw / 2, -band);
    ctx.lineTo(cw / 2, -band);
    ctx.stroke();
    // pearls on the tips
    for (let i = 0; i < CROWN_POINTS; i++) {
      const tipX = -cw / 2 + (cw / CROWN_POINTS) * (i + 0.5);
      const tall = i === Math.floor(CROWN_POINTS / 2) ? ch : ch * 0.82;
      ctx.beginPath();
      ctx.arc(tipX, -tall, cw * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = '#fffbe8';
      ctx.fill();
    }
    // gems on the band
    CROWN_GEMS.forEach((color, i) => {
      const gx = -cw / 2 + cw * (0.25 + 0.25 * i);
      ctx.beginPath();
      ctx.arc(gx, -band / 2, band * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = Math.max(0.5, cw * 0.02);
      ctx.stroke();
    });
    // twinkle every ~2 s on the tallest point
    const t = (tick % 120) / 120;
    if (t < 0.18) {
      const s = Math.sin((t / 0.18) * Math.PI) * cw * 0.22;
      ctx.translate(0, -ch);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.25, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.25, 0); ctx.closePath();
      ctx.moveTo(-s, 0); ctx.lineTo(0, s * 0.25); ctx.lineTo(s, 0); ctx.lineTo(0, -s * 0.25); ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// crown.svg version (ADR-0067): ornate original art, drawn as an image.
LobsterCrown._drawImage = function (ctx, x, y, w, tick, image) {
  const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
  const cw = w * CROWN_IMG_WIDTH;
  const ch = cw * (ih / iw);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(CROWN_TILT);
  ctx.drawImage(image, -cw / 2, -ch * CROWN_IMG_BASE, cw, ch);
  // twinkle on the cross every ~2 s
  const t = (tick % 120) / 120;
  if (t < 0.18) {
    const s = Math.sin((t / 0.18) * Math.PI) * cw * 0.16;
    ctx.translate(cw * 0.02, -ch * CROWN_IMG_BASE + ch * 0.04);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.22, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.22, 0); ctx.closePath();
    ctx.moveTo(-s, 0); ctx.lineTo(0, s * 0.22); ctx.lineTo(s, 0); ctx.lineTo(0, -s * 0.22); ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LobsterCrown, CROWN_EYE_BY_FRAME };
}
