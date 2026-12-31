import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";

/** Distância, em casas, em que a gema é coletada. */
const ENCOSTADO = 0.7;
const RAPIDEZ_DA_GEMA = 12;

/** Puxa as gemas próximas e transforma as encostadas em experiência. */
export function sistemaColetarGemas(world: GameWorld): void {
  for (const { position, pickup, experience } of world.with("position", "pickup", "experience")) {
    for (const gema of world.with("gem", "position", "velocity")) {
      const x = position.x - gema.position.x;
      const z = position.z - gema.position.z;
      const distancia = Math.hypot(x, z);
      if (distancia <= ENCOSTADO) {
        world.remove(gema);
        experience.points += 1;
        avisar(world, { kind: "gem" }, position);
        continue;
      }
      const vem = gema.pulled === true || distancia <= pickup.range;
      gema.velocity.x = vem ? (x / distancia) * RAPIDEZ_DA_GEMA : 0;
      gema.velocity.z = vem ? (z / distancia) * RAPIDEZ_DA_GEMA : 0;
    }
  }
}
