import { LIMITE } from "../calculo/arena";
import type { Mundo } from "../mundo/mundo";

/** Impede qualquer um de sair da arena. */
export function sistemaSegurarNasParedes(mundo: Mundo): void {
  for (const { posicao } of mundo.with("posicao")) {
    posicao.x = Math.min(LIMITE, Math.max(-LIMITE, posicao.x));
    posicao.z = Math.min(LIMITE, Math.max(-LIMITE, posicao.z));
  }
}
