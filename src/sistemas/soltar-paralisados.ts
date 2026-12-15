import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Conta o tempo da paralisia da Adaga Mental e solta quem já cumpriu. */
export function sistemaSoltarParalisados(mundo: Mundo, { dt }: Quadro): void {
  for (const entidade of [...mundo.with("paralisado")]) {
    entidade.paralisado.resta -= dt;
    if (entidade.paralisado.resta <= 0) mundo.removeComponent(entidade, "paralisado");
  }
}
