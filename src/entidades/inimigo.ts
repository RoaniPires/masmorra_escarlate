import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

const RAPIDEZ = 2.5;

export function criarInimigo(mundo: Mundo, posicao: Posicao): void {
  mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: RAPIDEZ,
    aparencia: "inimigo",
  });
}
