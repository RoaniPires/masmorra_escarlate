import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";

/** Distância, em casas, em que o coração é pego. */
const ENCOSTADO = 0.7;
const RAPIDEZ_DO_CORACAO = 12;

/** Puxa o coração próximo, como as gemas, e, encostado, devolve 1 de vida, sem passar do máximo. */
export function sistemaColetarCoracoes(world: GameWorld): void {
  for (const { position, pickup, health } of world.with("player", "position", "pickup", "health")) {
    for (const coracao of world.with("heart", "position", "velocity")) {
      const x = position.x - coracao.position.x;
      const z = position.z - coracao.position.z;
      const distancia = Math.hypot(x, z);
      if (distancia <= ENCOSTADO) {
        world.remove(coracao);
        health.remaining = Math.min(health.max ?? Infinity, health.remaining + 1);
        avisar(world, { kind: "heal" }, position);
        continue;
      }
      const vem = distancia <= pickup.range;
      coracao.velocity.x = vem ? (x / distancia) * RAPIDEZ_DO_CORACAO : 0;
      coracao.velocity.z = vem ? (z / distancia) * RAPIDEZ_DO_CORACAO : 0;
    }
  }
}
