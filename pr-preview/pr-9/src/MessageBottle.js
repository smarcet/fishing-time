'use strict';

// Mystery pickup (ADR-0049). Floats and bobs exactly like the Clock, so it reuses
// Clock's motion and drawing; only the identity (class name -> score map,
// reward) differs.
class MessageBottle extends Clock {
  static create(game, ctx, spec) {
    return new MessageBottle(
      game, ctx, spec.size,
      new Point(Enemy.randomSpawnX(game.getSize().getWidth(), spec.size.getWidth()), WATER_SURFACE_Y),
      spec.image, spec.maxFrames
    );
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MessageBottle };
}
