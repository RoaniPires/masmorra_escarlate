import { AGUA_VIVA, CHANCE_DE_CORACAO, ULTIMO_TAMANHO } from "../calculo/inimigos";
import { criarCoracao } from "../entidades/coracao";
import { criarGema } from "../entidades/gema";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Do centro do tiro até a borda, em casas. */
const RAIO_DO_TIRO = 0.25;

/**
 * Gasta o tiro que encostou, fere o inimigo e, se ele morrer, conta o ponto e deixa as gemas.
 * Faltando vida ao jogador, raramente deixa um coração no lugar delas, um por vez no chão.
 */
export function sistemaAcertarInimigos(mundo: Mundo, { sortear }: Quadro): void {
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
      if (podeCair(mundo) && sortear() < CHANCE_DE_CORACAO) criarCoracao(mundo, { x: gemaX, z: gemaZ });
      else for (let i = 0; i < (inimigo.recompensa ?? 1); i++) criarGema(mundo, { x: gemaX + i * 0.3, z: gemaZ });
      avisar(mundo, { tipo: "morte", quem: inimigo.aparencia }, inimigo.posicao);
      // A água-viva não some: para e se divide. Sem "persegue", ninguém mais a acerta.
      if (inimigo.aguaViva && inimigo.aguaViva.tamanho < ULTIMO_TAMANHO) {
        mundo.removeComponent(inimigo, "persegue");
        mundo.addComponent(inimigo, "mitose", { resta: AGUA_VIVA.mitose });
      } else mundo.remove(inimigo);
      for (const { placar } of mundo.with("placar")) placar.mortos += 1;
      break;
    }
  }
}

/** Só cai coração se falta vida ao jogador e não há outro no chão. */
function podeCair(mundo: Mundo): boolean {
  const vida = mundo.with("jogador", "vida").first?.vida;
  if (vida?.maximo === undefined || vida.resta >= vida.maximo) return false;
  return mundo.with("coracao").size === 0;
}
