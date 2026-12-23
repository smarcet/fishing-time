class Lobster extends PremiumCatchableFish {

  constructor(game, ctx, size, position, image, maxFrameX, maxFrameY, dieFrameX, dieFrameY, spriteFrameSize) {
    super(game, ctx, size, position, image, maxFrameX, maxFrameY, dieFrameX, dieFrameY);
    this._spriteFrameSize = spriteFrameSize || size;
    this._sw = this._spriteFrameSize.getWidth();
    this._sh = this._spriteFrameSize.getHeight();
    this._staggerFrame = ANIM_STAGGER_SLOW;
    this._driftSpeed   = LOBSTER_DRIFT_SPEED;
    // ADR-0066: King Lobster burns - glow, hot shell, rising embers.
    this._fire = typeof FireLook !== 'undefined' ? new FireLook() : null;
  }

  _box() {
    return { x: this._position.getX(), y: this._position.getY(), w: this._size.getWidth(), h: this._size.getHeight() };
  }

  _capturedBox() {
    const tip = this._hook && typeof this._hook.getEndpoint === 'function' ? this._hook.getEndpoint() : null;
    if (!tip) return this._box();
    const w = this._size.getWidth(), h = this._size.getHeight();
    return {
      x: tip.getX() + (this._captureOffsetX || 0) - w / 2,
      y: tip.getY() + (this._captureOffsetY || 0) - h / 2,
      w, h,
    };
  }

  update() {
    super.update();
    if (this._fire) this._fire.update(this._box());
  }

  updateCaptured() {
    super.updateCaptured();
    if (this._fire) this._fire.update(this._capturedBox());
  }

  _drawPremiumGlint(dx, dy, w, h) {
    if (!this._fire) { super._drawPremiumGlint(dx, dy, w, h); return; }
    this._fire.drawGlow(this._ctx, { x: dx, y: dy, w, h });
  }

  draw() {
    super.draw();
    if (this._fire && this._status !== ENEMY_STATUS_CAPTURED) this._fire.drawEmbers(this._ctx);
  }

  drawCaptured() {
    super.drawCaptured();
    if (this._fire) this._fire.drawEmbers(this._ctx);
  }

  static create(game, ctx, spec) {
    return new Lobster(
      game, ctx, spec.size,
      new Point(
        Enemy.randomSpawnX(game.getSize().getWidth(), spec.size.getWidth()),
        game.getSize().getHeight() * 0.88
      ),
      spec.image, spec.maxFrameX, spec.maxFrameY,
      spec.dieFrameX, spec.dieFrameY, spec.spriteFrameSize
    );
  }

  _drawTrafficSprite(dx, dy, w, h, sw, sh, flipX) {
    const fx = this._frameX * sw, fy = this._frameY * sh;
    const paint = (c, bw, bh) => {
      c.translate(bw / 2, bh / 2);
      c.scale(flipX, 1);
      c.drawImage(this._image, fx, fy, sw, sh, -bw / 2, -bh / 2, bw, bh);
    };
    if (this._fire) this._fire.drawTinted(this._ctx, { x: dx, y: dy, w, h }, paint);
    else { this._ctx.save(); this._ctx.translate(dx, dy); paint(this._ctx, w, h); this._ctx.restore(); }
    this._drawCrown(dx, dy, w, h, flipX, this._frameX, this._frameY);
  }

  // ADR-0067: crown on the head, mirrored with the sprite, untouched by the tint.
  _drawCrown(dx, dy, w, h, flipX, frameX, frameY) {
    if (typeof LobsterCrown === 'undefined') return;
    const a = LobsterCrown.anchor(frameX, frameY, this._maxFrameX || 6);
    this._ctx.save();
    this._ctx.translate(dx + w / 2, dy + h / 2);
    this._ctx.scale(flipX, 1);
    LobsterCrown.draw(this._ctx, (a.x - 0.5) * w, (a.y - 0.5) * h, w, this._pulseTick || this._captureTick || 0);
    this._ctx.restore();
  }

  _drawCapturedSprite(dx, dy, w, h) {
    const fx = this._dieFrameX * this._sw, fy = this._dieFrameY * this._sh;
    const paint = (c, bw, bh) => c.drawImage(this._image, fx, fy, this._sw, this._sh, 0, 0, bw, bh);
    if (this._fire) this._fire.drawTinted(this._ctx, { x: dx, y: dy, w, h }, paint);
    else { this._ctx.save(); this._ctx.translate(dx, dy); paint(this._ctx, w, h); this._ctx.restore(); }
    this._drawCrown(dx, dy, w, h, 1, this._dieFrameX, this._dieFrameY);
  }

}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Lobster };
}
