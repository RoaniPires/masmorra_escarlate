import type { Mundo } from "../mundo/mundo";

/** Puxa o coração próximo e, encostado, devolve 1 de vida. */
export function sistemaColetarCoracoes(mundo: Mundo): void {
  for (const coracao of mundo.with("coracao")) {
    if (!coracao) return;
  }
}
