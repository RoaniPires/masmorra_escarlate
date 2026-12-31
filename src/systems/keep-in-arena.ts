import { PLAYABLE_LIMIT } from "../formulas/arena";
import { clamp } from "../formulas/geometry";
import type { GameWorld } from "../world/world";

/** Keeps everyone from leaving the arena. */
export function keepInArenaSystem(world: GameWorld): void {
  for (const { position } of world.with("position")) {
    position.x = clamp(position.x, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
    position.z = clamp(position.z, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
  }
}
