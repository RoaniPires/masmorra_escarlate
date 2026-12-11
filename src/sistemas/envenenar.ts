import type { Mundo } from "../mundo/mundo";

/** Envenena o jogador que fica perto de alguma água-viva: um coração a cada poucos segundos, sem somar. */
export function sistemaEnvenenar(mundo: Mundo): void {
  for (const quem of mundo.with("veneno")) {
    if (!quem) return;
  }
}
