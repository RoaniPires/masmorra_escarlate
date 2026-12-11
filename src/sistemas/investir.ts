import type { Mundo } from "../mundo/mundo";

/** O escaravelho vira devagar para o jogador e anda para onde está virado. */
export function sistemaInvestir(mundo: Mundo): void {
  for (const quem of mundo.with("escaravelho")) {
    if (!quem) return;
  }
}
