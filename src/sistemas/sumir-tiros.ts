import { LIMITE } from "../calculo/arena";
import type { Mundo } from "../mundo/mundo";

/** Tira do jogo os tiros e as balas que bateram na parede. */
export function sistemaSumirTiros(mundo: Mundo): void {
  for (const tiro of [...mundo.with("tiro", "posicao"), ...mundo.with("bala", "posicao")]) {
    const { x, z } = tiro.posicao;
    if (Math.max(Math.abs(x), Math.abs(z)) > LIMITE) mundo.remove(tiro);
  }
}
