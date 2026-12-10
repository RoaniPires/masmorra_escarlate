import { LIMITE } from "../calculo/arena";
import type { Mundo } from "../mundo/mundo";

/** Impede o jogador de sair da arena. */
export function sistemaSegurarNasParedes(mundo: Mundo): void {
  for (const { posicao } of mundo.with("jogador", "posicao")) {
    posicao.x = Math.min(LIMITE, Math.max(-LIMITE, posicao.x));
    posicao.z = Math.min(LIMITE, Math.max(-LIMITE, posicao.z));
  }
}
