import type { Melhoria } from "../componentes/componentes";
import { MELHORIAS, metaDoNivel } from "../calculo/niveis";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const OPCOES = 3;

/** Sobe de nível quem juntou gemas suficientes e oferece as melhorias. */
export function sistemaSubirNivel(mundo: Mundo, { sortear }: Quadro): void {
  for (const entidade of mundo.with("experiencia").without("escolha")) {
    const { experiencia } = entidade;
    if (experiencia.pontos < experiencia.meta) continue;

    experiencia.pontos -= experiencia.meta;
    experiencia.nivel += 1;
    experiencia.meta = metaDoNivel(experiencia.nivel);
    avisar(mundo, { tipo: "nivel" }, entidade.posicao ?? { x: 0, z: 0 });
    // A Adaga Mental vale uma vez só: quem já a tem não a vê de novo.
    const ofertas = MELHORIAS.filter((m) => m !== "adaga" || !entidade.arma?.adaga);
    mundo.addComponent(entidade, "escolha", { opcoes: sortearMelhorias(ofertas, sortear) });
  }
}

function sortearMelhorias(ofertas: readonly Melhoria[], sortear: () => number): Melhoria[] {
  const restantes = [...ofertas];
  const opcoes: Melhoria[] = [];
  while (opcoes.length < OPCOES) {
    opcoes.push(...restantes.splice(Math.floor(sortear() * restantes.length), 1));
  }
  return opcoes;
}
