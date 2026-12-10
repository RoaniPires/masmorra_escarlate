import { CHEGADA } from "../calculo/chefe";
import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

const RESISTENCIA = 240;

export function criarChefe(mundo: Mundo, posicao: Posicao): void {
  mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: 1.6,
    raio: 1.5,
    recompensa: 0,
    vida: { resta: RESISTENCIA, protecao: 0 },
    chefe: { total: RESISTENCIA },
    chegando: { falta: CHEGADA },
    cuspe: { falta: 2, intervalo: 2.2 },
    aparencia: "chefe",
  });
}

export function criarBala(mundo: Mundo, { x, z }: Posicao, angulo: number): void {
  const rapidez = 5;
  mundo.add({
    posicao: { x, z },
    velocidade: { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
    bala: true,
    aparencia: "bala",
  });
}
