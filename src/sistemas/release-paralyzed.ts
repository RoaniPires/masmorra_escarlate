import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Counts down paralysis and releases whoever has served it. */
export function releaseParalyzedSystem(world: GameWorld, { dt }: Frame): void {
  for (const entity of [...world.with("paralyzed")]) {
    entity.paralyzed.remaining -= dt;
    if (entity.paralyzed.remaining <= 0) world.removeComponent(entity, "paralyzed");
  }
}
