import { criarGema } from "../entidades/gema";
import type { Mundo } from "../mundo/mundo";

/** Distância, em casas, em que o tiro encosta no inimigo. */
const ENCOSTADO = 0.65;

/** Tira do jogo o inimigo atingido e o tiro que o atingiu, conta o ponto e deixa uma gema. */
export function sistemaAcertarInimigos(mundo: Mundo): void {
  for (const tiro of mundo.with("tiro", "posicao")) {
    for (const inimigo of mundo.with("persegue", "posicao")) {
      const x = inimigo.posicao.x - tiro.posicao.x;
      const z = inimigo.posicao.z - tiro.posicao.z;
      if (Math.hypot(x, z) > ENCOSTADO) continue;

      criarGema(mundo, inimigo.posicao);
      mundo.remove(inimigo);
      mundo.remove(tiro);
      for (const { placar } of mundo.with("placar")) placar.mortos += 1;
      break;
    }
  }
}
