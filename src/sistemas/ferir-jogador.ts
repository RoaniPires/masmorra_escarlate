import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Distância, em casas, em que o inimigo alcança o jogador. */
const ENCOSTADO = 1;
const SEGUNDOS_DE_PROTECAO = 1;

/** Tira vida do jogador tocado por um inimigo e, sem vida, tira o jogador do jogo. */
export function sistemaFerirJogador(mundo: Mundo, { dt }: Quadro): void {
  for (const jogador of mundo.with("jogador", "posicao", "vida")) {
    const { vida, posicao } = jogador;
    vida.protecao = Math.max(0, vida.protecao - dt);
    if (vida.protecao > 0 || !temInimigoEncostado(mundo, posicao)) continue;

    vida.resta -= 1;
    vida.protecao = SEGUNDOS_DE_PROTECAO;
    if (vida.resta <= 0) mundo.remove(jogador);
  }
}

function temInimigoEncostado(mundo: Mundo, lugar: Posicao): boolean {
  for (const { posicao } of mundo.with("persegue", "posicao")) {
    if (Math.hypot(posicao.x - lugar.x, posicao.z - lugar.z) <= ENCOSTADO) return true;
  }
  return false;
}
