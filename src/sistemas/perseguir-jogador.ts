import { DISTANCIA_DE_LUTA } from "../calculo/chefe";
import { raiva } from "../calculo/dificuldade";
import type { Mundo } from "../mundo/mundo";

/** A que distância da própria borda, em casas, o inimigo considera que encostou. */
const FOLGA = 0.5;

/** Aponta cada inimigo para o jogador; o chefe só até a distância de luta, e recua se o jogador chega perto. */
export function sistemaPerseguirJogador(mundo: Mundo): void {
  const alvo = mundo.with("jogador", "posicao").first?.posicao;

  const extra = raiva(mundo.with("ninho").first?.ninho.chamados ?? 0);

  for (const inimigo of mundo.with("persegue", "raio", "posicao", "velocidade")) {
    const { persegue, raio, posicao, velocidade } = inimigo;
    const x = alvo ? alvo.x - posicao.x : 0;
    const z = alvo ? alvo.z - posicao.z : 0;
    const distancia = Math.hypot(x, z);
    const rapidez = persegue + extra;
    // 1 vem, -1 recua, 0 fica.
    let sentido = distancia > FOLGA + raio ? 1 : 0;
    if (inimigo.chefe && distancia > 0) {
      if (distancia > DISTANCIA_DE_LUTA.longe) sentido = 1;
      else if (distancia < DISTANCIA_DE_LUTA.perto) sentido = -1;
      else sentido = 0;
    }
    velocidade.x = sentido === 0 ? 0 : (x / distancia) * rapidez * sentido;
    velocidade.z = sentido === 0 ? 0 : (z / distancia) * rapidez * sentido;
  }
}
