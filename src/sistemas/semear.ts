import type { Mundo } from "../mundo/mundo";

/** Faz quem semeia cuspir bolotas no lugar onde o jogador vai estar. */
export function sistemaSemear(mundo: Mundo): void {
  for (const semeador of mundo.with("semeia")) {
    if (!semeador) return;
  }
}
