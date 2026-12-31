import { CORACAO } from "../calculo/chefe";
import { raiva } from "../calculo/dificuldade";
import type { Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** A que distância da própria borda, em casas, o inimigo considera que encostou. */
const FOLGA = 0.5;

/** Aponta cada inimigo para o jogador. Quem está paralisado fica parado. */
export function sistemaPerseguirJogador(world: GameWorld): void {
  const alvo = world.with("player", "position").first?.position;

  const extra = raiva(world.with("spawner").first?.spawner.spawned ?? 0);
  const pressa = world.with("stormHeart").size > 0 ? CORACAO.pressa : 1;

  for (const inimigo of world.with("chase", "radius", "position", "velocity").without("paralyzed")) {
    const { chase, radius, position, velocity } = inimigo;
    const x = alvo ? alvo.x - position.x : 0;
    const z = alvo ? alvo.z - position.z : 0;
    const distancia = Math.hypot(x, z);
    // A partida e o Coração da Tormenta aceleram os monstros comuns; o chefe anda sempre no ritmo dele.
    const rapidez = inimigo.boss ? chase : (chase + extra) * pressa;
    if (inimigo.orbit && alvo) {
      girarEmVolta(position, velocity, alvo, inimigo.orbit.distance, rapidez);
      continue;
    }
    const anda = distancia > FOLGA + radius;
    velocity.x = anda ? (x / distancia) * rapidez : 0;
    velocity.z = anda ? (z / distancia) * rapidez : 0;
  }
}

/** Quanto, em voltas de círculo, quem gira mira adiante de onde está: é o que o faz andar de lado. */
const AVANCO = 0.5;

/** Leva quem gira para um ponto do círculo em volta do jogador, um pouco à frente de onde está. */
function girarEmVolta(posicao: Position, velocidade: Position, alvo: Position, distancia: number, rapidez: number): void {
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
