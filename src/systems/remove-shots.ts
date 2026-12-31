import { PLAYABLE_LIMIT } from "../formulas/arena";
import type { GameWorld } from "../world/world";

/** Removes the shots and bullets that hit the wall. */
export function removeShotsSystem(world: GameWorld): void {
  for (const shot of [...world.with("shot", "position"), ...world.with("bullet", "position")]) {
    const { x, z } = shot.position;
    if (Math.max(Math.abs(x), Math.abs(z)) > PLAYABLE_LIMIT) world.remove(shot);
  }
}
