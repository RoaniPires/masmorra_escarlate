import type { GameWorld } from "../mundo/world";

/** Segundos até o primeiro inimigo, e também a primeira espera entre eles. */
const ESPERA = 1.5;

export function criarNinho(world: GameWorld): void {
  world.add({ spawner: { timeLeft: ESPERA, interval: ESPERA, spawned: 0 } });
}
