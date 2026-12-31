import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Moves everything that has a position and a velocity. */
export function moveSystem(world: GameWorld, { dt }: Frame): void {
  for (const { position, velocity } of world.with("position", "velocity")) {
    position.x += velocity.x * dt;
    position.z += velocity.z * dt;
  }
}
