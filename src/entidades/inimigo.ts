import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

const RAPIDEZ = 2.5;

export function criarInimigo(mundo: Mundo, posicao: Posicao, resistencia: number): void {
  mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: RAPIDEZ,
    raio: 0.4,
    vida: { resta: resistencia, protecao: 0 },
    aparencia: "inimigo",
  });
}
