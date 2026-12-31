import { LIMITE } from "../calculo/arena";
import type { GameWorld } from "../mundo/world";

/** Impede qualquer um de sair da arena. */
export function sistemaSegurarNasParedes(world: GameWorld): void {
  for (const { position } of world.with("position")) {
    position.x = Math.min(LIMITE, Math.max(-LIMITE, position.x));
    position.z = Math.min(LIMITE, Math.max(-LIMITE, position.z));
  }
}
