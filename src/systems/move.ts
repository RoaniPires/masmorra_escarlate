import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/** Moves everything that has a position and a velocity. */
export function moveSystem(world: GameWorld, { dt }: Frame): void {
  for (const { position, velocity } of world.with("position", "velocity")) {
    position.x += velocity.x * dt;
    position.z += velocity.z * dt;
  }
}
