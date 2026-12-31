import type { GameWorld } from "../mundo/world";

/** Apaga os avisos do quadro anterior. */
export function sistemaLimparEventos(world: GameWorld): void {
  for (const aviso of world.with("event")) world.remove(aviso);
}
