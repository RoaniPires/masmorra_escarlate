import type { Mundo } from "../mundo/mundo";

const RAPIDEZ = 6;

export function criarJogador(mundo: Mundo): void {
  mundo.add({
    posicao: { x: 0, z: 0 },
    velocidade: { x: 0, z: 0 },
    jogador: { rapidez: RAPIDEZ },
    arma: { falta: 0, intervalo: 0.4 },
    vida: { resta: 5, protecao: 0 },
    aparencia: "heroi",
  });
}
