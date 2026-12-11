import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";

/** Distância, em casas, em que o coração é pego. */
const ENCOSTADO = 0.7;
const RAPIDEZ_DO_CORACAO = 12;

/** Puxa o coração próximo, como as gemas, e, encostado, devolve 1 de vida, sem passar do máximo. */
export function sistemaColetarCoracoes(mundo: Mundo): void {
  for (const { posicao, coleta, vida } of mundo.with("jogador", "posicao", "coleta", "vida")) {
    for (const coracao of mundo.with("coracao", "posicao", "velocidade")) {
      const x = posicao.x - coracao.posicao.x;
      const z = posicao.z - coracao.posicao.z;
      const distancia = Math.hypot(x, z);
      if (distancia <= ENCOSTADO) {
        mundo.remove(coracao);
        vida.resta = Math.min(vida.maximo ?? Infinity, vida.resta + 1);
        avisar(mundo, { tipo: "cura" }, posicao);
        continue;
      }
      const vem = distancia <= coleta.alcance;
      coracao.velocidade.x = vem ? (x / distancia) * RAPIDEZ_DO_CORACAO : 0;
      coracao.velocidade.z = vem ? (z / distancia) * RAPIDEZ_DO_CORACAO : 0;
    }
  }
}
