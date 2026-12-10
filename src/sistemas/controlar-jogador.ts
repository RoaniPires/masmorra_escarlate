import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Transforma a direção apertada na velocidade do jogador. */
export function sistemaControlarJogador(mundo: Mundo, { entrada }: Quadro): void {
  // Na diagonal o comprimento passa de 1; dividir por ele evita andar mais rápido.
  const comprimento = Math.max(1, Math.hypot(entrada.x, entrada.z));

  for (const { jogador, velocidade } of mundo.with("jogador", "velocidade")) {
    velocidade.x = (entrada.x / comprimento) * jogador.rapidez;
    velocidade.z = (entrada.z / comprimento) * jogador.rapidez;
  }
}
