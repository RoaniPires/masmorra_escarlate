import type { Mundo } from "../mundo/mundo";

/** Apaga os avisos do quadro anterior. */
export function sistemaLimparEventos(mundo: Mundo): void {
  for (const aviso of mundo.with("evento")) mundo.remove(aviso);
}
