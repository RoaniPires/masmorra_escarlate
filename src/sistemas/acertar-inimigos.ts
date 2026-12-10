import { criarGema } from "../entidades/gema";
import type { Mundo } from "../mundo/mundo";

/** Distância, em casas, em que o tiro encosta no inimigo. */
const ENCOSTADO = 0.65;

/** Gasta o tiro que encostou, fere o inimigo e, se ele morrer, conta o ponto e deixa uma gema. */
export function sistemaAcertarInimigos(mundo: Mundo): void {
  for (const tiro of mundo.with("tiro", "posicao")) {
    for (const inimigo of mundo.with("persegue", "posicao")) {
      const x = inimigo.posicao.x - tiro.posicao.x;
      const z = inimigo.posicao.z - tiro.posicao.z;
      if (Math.hypot(x, z) > ENCOSTADO) continue;

      mundo.remove(tiro);
      if (inimigo.vida && inimigo.vida.resta > 1) {
        inimigo.vida.resta -= 1;
        break;
      }
      criarGema(mundo, inimigo.posicao);
      mundo.remove(inimigo);
      for (const { placar } of mundo.with("placar")) placar.mortos += 1;
      break;
    }
  }
}
