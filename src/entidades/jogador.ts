import type { Mundo } from "../mundo/mundo";

const RAPIDEZ = 6;

export function criarJogador(mundo: Mundo): void {
  mundo.add({
    posicao: { x: 0, z: 0 },
    velocidade: { x: 0, z: 0 },
    jogador: RAPIDEZ,
    aparencia: "heroi",
  });
}
