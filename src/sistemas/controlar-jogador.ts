import { AMORTECIMENTO } from "../calculo/chefe";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Transforma a direção apertada na velocidade do jogador, somando o empurrão, que vai sumindo. */
export function sistemaControlarJogador(mundo: Mundo, { entrada, dt }: Quadro): void {
  // Na diagonal o comprimento passa de 1; dividir por ele evita andar mais rápido.
  const comprimento = Math.max(1, Math.hypot(entrada.x, entrada.z));

  for (const { jogador, velocidade, empurrao } of mundo.with("jogador", "velocidade")) {
    velocidade.x = (entrada.x / comprimento) * jogador.rapidez + (empurrao?.x ?? 0);
    velocidade.z = (entrada.z / comprimento) * jogador.rapidez + (empurrao?.z ?? 0);
    if (!empurrao) continue;
    const resta = Math.max(0, 1 - dt * AMORTECIMENTO);
    empurrao.x *= resta;
    empurrao.z *= resta;
  }
}
