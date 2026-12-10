import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Conta o tempo da chegada do chefe e, no fim, libera o jogo. */
export function sistemaTerminarChegada(mundo: Mundo, { dt }: Quadro): void {
  for (const entidade of mundo.with("chegando")) {
    entidade.chegando.falta -= dt;
    if (entidade.chegando.falta <= 0) mundo.removeComponent(entidade, "chegando");
  }
}
