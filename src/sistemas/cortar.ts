import { LORDE } from "../calculo/chefe";
import type { Posicao } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const SEGUNDOS_DE_PROTECAO = 1;

/** Os cortes descem: quem estiver no leque à frente, no instante do corte, perde vida. */
export function sistemaCortar(mundo: Mundo, { dt }: Quadro): void {
  const jogador = mundo.with("jogador", "posicao", "vida").first;
  for (const quem of [...mundo.with("corte", "posicao")]) {
    const { corte, posicao } = quem;
    corte.falta -= dt;
    if (corte.falta > 0) continue;
    avisar(mundo, { tipo: "corte" }, posicao);
    mundo.remove(quem);
    if (!jogador || jogador.vida.protecao > 0 || !noLeque(posicao, corte.angulo, jogador.posicao)) continue;
    jogador.vida.resta -= 1;
    jogador.vida.protecao = SEGUNDOS_DE_PROTECAO;
    avisar(mundo, { tipo: "dor" }, jogador.posicao);
    if (jogador.vida.resta <= 0) {
      avisar(mundo, { tipo: "fim" }, jogador.posicao);
      mundo.remove(jogador);
    }
  }
}

/** Diz se o ponto está dentro do leque que sai de "origem" na direção "angulo". */
function noLeque(origem: Posicao, angulo: number, ponto: Posicao): boolean {
  const x = ponto.x - origem.x;
  const z = ponto.z - origem.z;
  if (Math.hypot(x, z) > LORDE.corte.alcance) return false;
  const desvio = Math.atan2(z, x) - angulo;
  return Math.abs(Math.atan2(Math.sin(desvio), Math.cos(desvio))) <= LORDE.corte.abertura;
}
