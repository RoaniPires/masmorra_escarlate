import type { Mundo } from "../mundo/mundo";

/** O Coração da Tormenta bate: se o tempo acabar antes de ele ser destruído, o Lorde volta. */
export function sistemaBater(mundo: Mundo): void {
  for (const quem of mundo.with("coracaoTormenta")) {
    if (!quem) return;
  }
}
