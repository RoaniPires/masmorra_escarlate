import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";

/** Distance, in tiles, at which the heart is picked up. */
const TOUCH_DISTANCE = 0.7;
const HEART_SPEED = 12;

/** Pulls in a nearby heart, like the gems, and on touch restores 1 health, never past the maximum. */
export function collectHeartsSystem(world: GameWorld): void {
  for (const { position, pickup, health } of world.with("player", "position", "pickup", "health")) {
    for (const heart of world.with("heart", "position", "velocity")) {
      const x = position.x - heart.position.x;
      const z = position.z - heart.position.z;
      const distance = Math.hypot(x, z);
      if (distance <= TOUCH_DISTANCE) {
        world.remove(heart);
        health.remaining = Math.min(health.max ?? Infinity, health.remaining + 1);
        announce(world, { kind: "heal" }, position);
        continue;
      }
      const attracted = distance <= pickup.range;
      heart.velocity.x = attracted ? (x / distance) * HEART_SPEED : 0;
      heart.velocity.z = attracted ? (z / distance) * HEART_SPEED : 0;
    }
  }
}
