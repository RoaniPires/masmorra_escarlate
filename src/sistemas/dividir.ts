import type { Mundo } from "../mundo/mundo";

/** A água-viva que morreu se divide em duas menores, quando a mitose termina. */
export function sistemaDividir(mundo: Mundo): void {
  for (const quem of mundo.with("mitose")) {
    if (!quem) return;
  }
}
