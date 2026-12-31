import type { Arma, Melhoria } from "../componentes/componentes";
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
    const ofertas = MELHORIAS.filter((m) => cabe(m, entidade.arma));
    mundo.addComponent(entidade, "escolha", { opcoes: sortearMelhorias(ofertas, sortear) });
  }
}

/**
 * A Adaga Mental e o Pulso Glacial trocam a estrela: valem uma vez, e um exclui o outro. Com o
 * Pulso, que não atira, tiros, cadência e ricochete não servem para nada; sem ele, as cartas da nevasca também não.
 */
function cabe(melhoria: Melhoria, arma: Arma | undefined): boolean {
  const trocou = arma?.adaga === true || arma?.pulso === true;
  if (melhoria === "adaga" || melhoria === "pulso") return !trocou;
  if (melhoria === "tiros" || melhoria === "cadencia" || melhoria === "salto") return arma?.pulso !== true;
  if (melhoria === "area" || melhoria === "frio") return arma?.pulso === true;
  return true;
}

function sortearMelhorias(ofertas: readonly Melhoria[], sortear: () => number): Melhoria[] {
  const restantes = [...ofertas];
  const opcoes: Melhoria[] = [];
  while (opcoes.length < OPCOES) {
    opcoes.push(...restantes.splice(Math.floor(sortear() * restantes.length), 1));
  }
  return opcoes;
}
