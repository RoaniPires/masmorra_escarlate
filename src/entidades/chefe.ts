import { CHEGADA } from "../calculo/chefe";
import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

const RESISTENCIA = 240;
/** Cada volta do chefe tem 75% da vida do primeiro a mais. */
const REFORCO = 0.75;

/** "volta": 0 no primeiro chefe, 1 no segundo, e assim por diante. */
export function criarChefe(mundo: Mundo, posicao: Posicao, volta = 0): void {
  const resistencia = Math.round(RESISTENCIA * (1 + REFORCO * volta));
  mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: 1.6,
    raio: 1.5,
    recompensa: 0,
    vida: { resta: resistencia, protecao: 0 },
    chefe: { total: resistencia },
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
