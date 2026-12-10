import type { Posicao } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** A que distância da borda do inimigo o jogador é ferido, em casas. */
const FOLGA = 0.6;
const SEGUNDOS_DE_PROTECAO = 1;

/** Tira vida do jogador tocado por um inimigo e, sem vida, tira o jogador do jogo. */
export function sistemaFerirJogador(mundo: Mundo, { dt }: Quadro): void {
  for (const jogador of mundo.with("jogador", "posicao", "vida")) {
    const { vida, posicao } = jogador;
    vida.protecao = Math.max(0, vida.protecao - dt);
    if (vida.protecao > 0 || !temInimigoEncostado(mundo, posicao)) continue;

    vida.resta -= 1;
    vida.protecao = SEGUNDOS_DE_PROTECAO;
    avisar(mundo, { tipo: "dor" }, posicao);
    if (vida.resta <= 0) {
      avisar(mundo, { tipo: "fim" }, posicao);
      mundo.remove(jogador);
    }
  }
}

function temInimigoEncostado(mundo: Mundo, lugar: Posicao): boolean {
  for (const { posicao, raio } of mundo.with("persegue", "posicao", "raio")) {
    if (Math.hypot(posicao.x - lugar.x, posicao.z - lugar.z) <= FOLGA + raio) return true;
  }
  return false;
}
