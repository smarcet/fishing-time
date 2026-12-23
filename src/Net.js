'use strict';

// Net power-up pickup (ADR-0062). Floats like the Clock / MessageBottle / Telescope.
class Net extends Clock {
  static create(game, ctx, spec) {
    return new Net(
      game, ctx, spec.size,
      new Point(Enemy.randomSpawnX(game.getSize().getWidth(), spec.size.getWidth()), WATER_SURFACE_Y),
      spec.image, spec.maxFrames
    );
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Net };
}
