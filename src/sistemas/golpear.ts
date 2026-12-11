import type { Mundo } from "../mundo/mundo";

/** O Lorde golpeia de tempos em tempos: um corte agora e o eco dele um instante depois. */
export function sistemaGolpear(mundo: Mundo): void {
  for (const quem of mundo.with("golpe")) {
    if (!quem) return;
  }
}
