import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Conta o tempo da chegada do chefe e, no fim, libera o jogo. */
export function sistemaTerminarChegada(world: GameWorld, { dt }: Frame): void {
  for (const entidade of world.with("arriving")) {
    entidade.arriving.timeLeft -= dt;
    if (entidade.arriving.timeLeft <= 0) world.removeComponent(entidade, "arriving");
  }
}
