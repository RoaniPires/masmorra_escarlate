import { PLAYABLE_LIMIT } from "../calculo/arena";
import type { GameWorld } from "../mundo/world";

/** Keeps everyone from leaving the arena. */
export function keepInArenaSystem(world: GameWorld): void {
  for (const { position } of world.with("position")) {
    position.x = Math.min(PLAYABLE_LIMIT, Math.max(-PLAYABLE_LIMIT, position.x));
    position.z = Math.min(PLAYABLE_LIMIT, Math.max(-PLAYABLE_LIMIT, position.z));
  }
}
