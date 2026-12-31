import { CORACAO } from "../calculo/chefe";
import { raiva } from "../calculo/dificuldade";
import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** A que distância da própria borda, em casas, o inimigo considera que encostou. */
const FOLGA = 0.5;

/** Aponta cada inimigo para o jogador. Quem está paralisado fica parado. */
export function sistemaPerseguirJogador(mundo: Mundo): void {
  const alvo = mundo.with("jogador", "posicao").first?.posicao;

  const extra = raiva(mundo.with("ninho").first?.ninho.chamados ?? 0);
  const pressa = mundo.with("coracaoTormenta").size > 0 ? CORACAO.pressa : 1;

  for (const inimigo of mundo.with("persegue", "raio", "posicao", "velocidade").without("paralisado")) {
    const { persegue, raio, posicao, velocidade } = inimigo;
    const x = alvo ? alvo.x - posicao.x : 0;
    const z = alvo ? alvo.z - posicao.z : 0;
    const distancia = Math.hypot(x, z);
    // A partida e o Coração da Tormenta aceleram os monstros comuns; o chefe anda sempre no ritmo dele.
    const rapidez = inimigo.chefe ? persegue : (persegue + extra) * pressa;
    if (inimigo.orbita && alvo) {
      girarEmVolta(posicao, velocidade, alvo, inimigo.orbita.distancia, rapidez);
      continue;
    }
    const anda = distancia > FOLGA + raio;
    velocidade.x = anda ? (x / distancia) * rapidez : 0;
    velocidade.z = anda ? (z / distancia) * rapidez : 0;
  }
}

/** Quanto, em voltas de círculo, quem gira mira adiante de onde está: é o que o faz andar de lado. */
const AVANCO = 0.5;

/** Leva quem gira para um ponto do círculo em volta do jogador, um pouco à frente de onde está. */
function girarEmVolta(posicao: Posicao, velocidade: Posicao, alvo: Posicao, distancia: number, rapidez: number): void {
  const x = posicao.x - alvo.x;
  const z = posicao.z - alvo.z;
  const longe = Math.hypot(x, z);
  const fora = longe > 0 ? { x: x / longe, z: z / longe } : { x: 1, z: 0 };
  const cos = Math.cos(AVANCO);
  const sen = Math.sin(AVANCO);
  const pontoX = alvo.x + (fora.x * cos - fora.z * sen) * distancia;
  const pontoZ = alvo.z + (fora.x * sen + fora.z * cos) * distancia;
  const ateX = pontoX - posicao.x;
  const ateZ = pontoZ - posicao.z;
  const ate = Math.hypot(ateX, ateZ);
  velocidade.x = ate > 0 ? (ateX / ate) * rapidez : 0;
  velocidade.z = ate > 0 ? (ateZ / ate) * rapidez : 0;
}
