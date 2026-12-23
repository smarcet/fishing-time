const LAYER_DEFAULT_ASPECT = 16 / 9;   // background art is 1920x1080

class Layer {
  constructor(image, width, height, speedModifier) {
    this.x = 0;
    this.y = 0;
    this.image = image;
    this.width = width;
    this.height = height;
    this.speedModifier = speedModifier;
    this.speed = PARALLAX_GAME_SPEED * this.speedModifier;
    this.offsetX = 0;
    this.fitTo(width, height);
  }

  // ADR-0063: keep the art's aspect ratio. The layer fills the canvas height;
  // when the canvas is narrower than the art (phone upright) the sides are
  // cropped around the centre instead of squeezing the picture. Canvases wider
  // than the art still stretch to fill, as before.
  fitTo(canvasWidth, canvasHeight) {
    const img = this.image || {};
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    const aspect = iw > 0 && ih > 0 ? iw / ih : LAYER_DEFAULT_ASPECT;
    this.height = canvasHeight;
    this.width = Math.max(canvasWidth, Math.round(canvasHeight * aspect));
    this.offsetX = Math.round((canvasWidth - this.width) / 2);
  }

  update() {
    if (this.x <= -this.width) this.x = 0;
    this.x = this.x - this.speed;
  }

  draw(ctx) {
    const tileOverlap = 1;
    const x = this.x + this.offsetX;
    ctx.drawImage(this.image, x, this.y, this.width, this.height);
    ctx.drawImage(this.image, x + this.width - tileOverlap, this.y, this.width, this.height);
  }
}
