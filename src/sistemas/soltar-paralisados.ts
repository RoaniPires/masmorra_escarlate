import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Conta o tempo da paralisia da Adaga Mental e solta quem já cumpriu. */
export function sistemaSoltarParalisados(world: GameWorld, { dt }: Frame): void {
  for (const entidade of [...world.with("paralyzed")]) {
    entidade.paralyzed.remaining -= dt;
    if (entidade.paralyzed.remaining <= 0) world.removeComponent(entidade, "paralyzed");
  }
}
