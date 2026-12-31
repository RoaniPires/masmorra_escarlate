import { EMPURRAO } from "../calculo/chefe";
import { ESCARAVELHO } from "../calculo/inimigos";
import type { Posicao } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** A que distância da borda do inimigo o jogador é ferido, em casas. */
const FOLGA = 0.6;
/** Distância, em casas, em que a bala do chefe atinge o jogador. */
const ALCANCE_DA_BALA = 0.6;
const SEGUNDOS_DE_PROTECAO = 1;

/**
 * Tira vida do jogador tocado por um inimigo, por uma bala ou por uma poça e, sem vida, tira o jogador do jogo.
 * Quem encosta no chefe é jogado para trás, mesmo protegido.
 */
export function sistemaFerirJogador(mundo: Mundo, { dt }: Quadro): void {
  for (const jogador of mundo.with("jogador", "posicao", "vida")) {
    const { vida, posicao } = jogador;
    vida.protecao = Math.max(0, vida.protecao - dt);
    if (jogador.empurrao) repelir(mundo, posicao, jogador.empurrao);
    const levouBala = gastarBalas(mundo, posicao);
    if (vida.protecao > 0 || !(levouBala || pisouNumaPoca(mundo, posicao) || temInimigoEncostado(mundo, posicao))) continue;

    vida.resta -= 1;
    vida.protecao = SEGUNDOS_DE_PROTECAO;
    avisar(mundo, { tipo: "dor" }, posicao);
    if (vida.resta <= 0) {
      avisar(mundo, { tipo: "fim" }, posicao);
      mundo.remove(jogador);
    }
  }
}

/** Se o jogador encostou no chefe ou na pá de um escaravelho, joga-o para longe do centro dele. */
function repelir(mundo: Mundo, lugar: Posicao, empurrao: { x: number; z: number }): void {
  for (const { posicao, raio, chefe, pa } of mundo.with("posicao", "raio")) {
    const forca = chefe ? EMPURRAO : pa ? ESCARAVELHO.empurrao : 0;
    if (forca === 0) continue;
    const x = lugar.x - posicao.x;
    const z = lugar.z - posicao.z;
    const distancia = Math.hypot(x, z);
    if (distancia > FOLGA + raio) continue;
    // Bem no centro não há "para longe": joga para baixo na tela.
    empurrao.x = distancia > 0 ? (x / distancia) * forca : 0;
    empurrao.z = distancia > 0 ? (z / distancia) * forca : forca;
    avisar(mundo, { tipo: "repulsa" }, lugar);
  }
}

/** Tira do jogo as balas que atingiram o jogador e diz se houve alguma. */
function gastarBalas(mundo: Mundo, lugar: Posicao): boolean {
  let atingiu = false;
  for (const bala of mundo.with("bala", "posicao")) {
    if (Math.hypot(bala.posicao.x - lugar.x, bala.posicao.z - lugar.z) > ALCANCE_DA_BALA) continue;
    mundo.remove(bala);
    atingiu = true;
  }
  return atingiu;
}

/** Diz se o jogador está dentro de alguma poça de matéria vermelha. */
function pisouNumaPoca(mundo: Mundo, lugar: Posicao): boolean {
  for (const { poca, posicao } of mundo.with("poca", "posicao")) {
    if (Math.hypot(posicao.x - lugar.x, posicao.z - lugar.z) <= poca.raio) return true;
  }
  return false;
}

function temInimigoEncostado(mundo: Mundo, lugar: Posicao): boolean {
  for (const { posicao, raio, aguaViva, pa, paralisado, chefe } of mundo.with("persegue", "posicao", "raio")) {
    // A água-viva não fere no toque: o perigo dela é o veneno. O escaravelho com a pá só empurra.
    if (aguaViva || pa) continue;
    // Paralisado ou congelado, o monstro não ataca. O chefe é perigoso sempre.
    if (paralisado && !chefe) continue;
    if (Math.hypot(posicao.x - lugar.x, posicao.z - lugar.z) <= FOLGA + raio) return true;
  }
  return false;
}
