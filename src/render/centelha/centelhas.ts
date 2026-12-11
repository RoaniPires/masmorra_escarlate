import type { Scene, Texture } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import type { Particulas } from "../disparos/particulas";
import { criarGemas, type Gema } from "./gemas";

/** Desenha as gemas como a Centelha. Devolve a função que as atualiza a cada quadro. */
export function criarCentelhas(cena: Scene, ambiente: Texture, brilho: Particulas): (mundo: MundoLeitura, dt: number) => void {
  const desenhar = criarGemas(cena, ambiente, brilho);
  let quem: object | undefined;

  return (mundo, dt) => {
    const [jogador] = mundo.with("jogador");
    // Partida nova: as gemas da anterior somem sem estourar.
    const recomecou = jogador !== quem;
    quem = jogador;
    const gemas: Gema[] = [];
    if (!recomecou) {
      for (const entidade of mundo.with("gema", "posicao", "velocidade")) {
        const { posicao, velocidade } = entidade;
        gemas.push({ id: entidade, x: posicao.x, z: posicao.z, vx: velocidade.x, vz: velocidade.z });
      }
    }
    desenhar(gemas, dt, recomecou);
  };
}
