import { announce } from "../entidades/event";
import { pullItem } from "../entidades/pickup";
import type { GameWorld } from "../mundo/world";

/** Pulls in a nearby heart, like the gems, and on touch restores 1 health, never past the maximum. */
export function collectHeartsSystem(world: GameWorld): void {
  for (const { position, pickup, health } of world.with("player", "position", "pickup", "health")) {
    for (const heart of world.with("heart", "position", "velocity")) {
      if (!pullItem(heart, position, pickup.range)) continue;
      world.remove(heart);
      health.remaining = Math.min(health.max ?? Infinity, health.remaining + 1);
      announce(world, { kind: "heal" }, position);
    }
  }
}
