import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Counts down the boss's arrival and, at the end, releases the game. */
export function finishArrivalSystem(world: GameWorld, { dt }: Frame): void {
  for (const entity of world.with("arriving")) {
    entity.arriving.timeLeft -= dt;
    if (entity.arriving.timeLeft <= 0) world.removeComponent(entity, "arriving");
  }
}
