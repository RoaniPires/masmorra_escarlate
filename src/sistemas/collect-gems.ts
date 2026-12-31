import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";

/** Distance, in tiles, at which the gem is picked up. */
const TOUCH_DISTANCE = 0.7;
const GEM_SPEED = 12;

/** Pulls in nearby gems and turns those that touch into experience. */
export function collectGemsSystem(world: GameWorld): void {
  for (const { position, pickup, experience } of world.with("position", "pickup", "experience")) {
    for (const gem of world.with("gem", "position", "velocity")) {
      const x = position.x - gem.position.x;
      const z = position.z - gem.position.z;
      const distance = Math.hypot(x, z);
      if (distance <= TOUCH_DISTANCE) {
        world.remove(gem);
        experience.points += 1;
        announce(world, { kind: "gem" }, position);
        continue;
      }
      const attracted = gem.pulled === true || distance <= pickup.range;
      gem.velocity.x = attracted ? (x / distance) * GEM_SPEED : 0;
      gem.velocity.z = attracted ? (z / distance) * GEM_SPEED : 0;
    }
  }
}
