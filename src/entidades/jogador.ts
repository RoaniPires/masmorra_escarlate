import { INTERVALO_INICIAL } from "../calculo/forca";
import { metaDoNivel } from "../calculo/niveis";
import type { Mundo } from "../mundo/mundo";

const RAPIDEZ = 6;

export function criarJogador(mundo: Mundo): void {
  mundo.add({
    posicao: { x: 0, z: 0 },
    velocidade: { x: 0, z: 0 },
    jogador: { rapidez: RAPIDEZ },
    empurrao: { x: 0, z: 0 },
    arma: { falta: 0, intervalo: INTERVALO_INICIAL, tiros: 1 },
    vida: { resta: 5, protecao: 0, maximo: 5 },
    veneno: { tempo: 0, fora: 0, estagio: 0 },
    coleta: { alcance: 2.5 },
    experiencia: { nivel: 1, pontos: 0, meta: metaDoNivel(1) },
    aparencia: "heroi",
  });
}
