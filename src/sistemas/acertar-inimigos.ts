import { criarGema } from "../entidades/gema";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";

/** Do centro do tiro até a borda, em casas. */
const RAIO_DO_TIRO = 0.25;

/** Gasta o tiro que encostou, fere o inimigo e, se ele morrer, conta o ponto e deixa as gemas. */
export function sistemaAcertarInimigos(mundo: Mundo): void {
  for (const tiro of mundo.with("tiro", "posicao")) {
    for (const inimigo of mundo.with("persegue", "posicao", "raio")) {
      const x = inimigo.posicao.x - tiro.posicao.x;
      const z = inimigo.posicao.z - tiro.posicao.z;
      if (Math.hypot(x, z) > RAIO_DO_TIRO + inimigo.raio) continue;

      mundo.remove(tiro);
      if (inimigo.vida && inimigo.vida.resta > 1) {
        inimigo.vida.resta -= 1;
        avisar(mundo, { tipo: "acerto" }, inimigo.posicao);
        break;
      }
      const { x: gemaX, z: gemaZ } = inimigo.posicao;
      for (let i = 0; i < (inimigo.recompensa ?? 1); i++) criarGema(mundo, { x: gemaX + i * 0.3, z: gemaZ });
      avisar(mundo, { tipo: "morte", quem: inimigo.aparencia }, inimigo.posicao);
      mundo.remove(inimigo);
      for (const { placar } of mundo.with("placar")) placar.mortos += 1;
      break;
    }
  }
}
