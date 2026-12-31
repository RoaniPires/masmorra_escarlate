import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Anda com tudo o que tem posição e velocidade. */
export function sistemaMover(world: GameWorld, { dt }: Frame): void {
  for (const { position, velocity } of world.with("position", "velocity")) {
    position.x += velocity.x * dt;
    position.z += velocity.z * dt;
  }
}
