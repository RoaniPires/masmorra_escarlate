import { announce } from "../entidades/event";
import { pullItem } from "../entidades/pickup";
import type { GameWorld } from "../mundo/world";

/** Pulls in nearby gems and turns those that touch into experience. */
export function collectGemsSystem(world: GameWorld): void {
  for (const { position, pickup, experience } of world.with("position", "pickup", "experience")) {
    for (const gem of world.with("gem", "position", "velocity")) {
      if (!pullItem(gem, position, gem.pulled ? Infinity : pickup.range)) continue;
      world.remove(gem);
      experience.points += 1;
      announce(world, { kind: "gem" }, position);
    }
  }
}
