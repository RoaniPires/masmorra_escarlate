import { raiva } from "../calculo/dificuldade";
import type { Mundo } from "../mundo/mundo";

/** A que distância da própria borda, em casas, o inimigo considera que encostou. */
const FOLGA = 0.5;

/** Aponta cada inimigo para o jogador. */
export function sistemaPerseguirJogador(mundo: Mundo): void {
  const alvo = mundo.with("jogador", "posicao").first?.posicao;

  const extra = raiva(mundo.with("ninho").first?.ninho.chamados ?? 0);

  for (const inimigo of mundo.with("persegue", "raio", "posicao", "velocidade")) {
    const { persegue, raio, posicao, velocidade } = inimigo;
    const x = alvo ? alvo.x - posicao.x : 0;
    const z = alvo ? alvo.z - posicao.z : 0;
    const distancia = Math.hypot(x, z);
    // A partida acelera os monstros comuns; o chefe anda sempre no ritmo dele.
    const rapidez = persegue + (inimigo.chefe ? 0 : extra);
    const anda = distancia > FOLGA + raio;
    velocidade.x = anda ? (x / distancia) * rapidez : 0;
    velocidade.z = anda ? (z / distancia) * rapidez : 0;
  }
}
