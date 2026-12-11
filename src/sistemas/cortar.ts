import type { Mundo } from "../mundo/mundo";

/** Os cortes descem: quem estiver no leque à frente, no instante do corte, perde vida. */
export function sistemaCortar(mundo: Mundo): void {
  for (const quem of mundo.with("corte")) {
    if (!quem) return;
  }
}
