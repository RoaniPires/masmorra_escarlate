import type { GameWorld } from "../world/world";

/** Seconds until the first enemy, and also the first wait between them. */
const FIRST_WAIT = 1.5;

export function createSpawner(world: GameWorld): void {
  world.add({ spawner: { timeLeft: FIRST_WAIT, interval: FIRST_WAIT, spawned: 0 } });
}
