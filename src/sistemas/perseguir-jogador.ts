import { raiva } from "../calculo/dificuldade";
import type { Mundo } from "../mundo/mundo";

/** A esta distância, em casas, o inimigo já está encostado. */
const ENCOSTADO = 0.9;

/** Aponta cada inimigo para o jogador. */
export function sistemaPerseguirJogador(mundo: Mundo): void {
  const alvo = mundo.with("jogador", "posicao").first?.posicao;

  const extra = raiva(mundo.with("ninho").first?.ninho.chamados ?? 0);

  for (const { persegue, posicao, velocidade } of mundo.with("persegue", "posicao", "velocidade")) {
    const x = alvo ? alvo.x - posicao.x : 0;
    const z = alvo ? alvo.z - posicao.z : 0;
    const distancia = Math.hypot(x, z);
    const rapidez = persegue + extra;
    const anda = distancia > ENCOSTADO;
    velocidade.x = anda ? (x / distancia) * rapidez : 0;
    velocidade.z = anda ? (z / distancia) * rapidez : 0;
  }
}
