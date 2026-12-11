import type { Mundo } from "../mundo/mundo";

/** Faz as balas do redemoinho se afastarem do centro girando em volta dele. */
export function sistemaGirarBalas(mundo: Mundo): void {
  for (const bala of mundo.with("espiral")) {
    if (!bala) return;
  }
}
