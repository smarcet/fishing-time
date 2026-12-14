'use strict';

// Aim-guide power-up pickup (ADR-0050). Floats like the Clock / MessageBottle.
class Telescope extends Clock {
  static create(game, ctx, spec) {
    return new Telescope(
      game, ctx, spec.size,
      new Point(Enemy.randomSpawnX(game.getSize().getWidth(), spec.size.getWidth()), WATER_SURFACE_Y),
      spec.image, spec.maxFrames
    );
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Telescope };
}
