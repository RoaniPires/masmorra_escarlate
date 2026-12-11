import type { Scene, Texture } from "three";
import type { MundoLeitura } from "../../mundo/mundo";
import type { Particulas } from "../disparos/particulas";
import { type Coracao, criarCoracoes } from "./coracoes";

/** Desenha o coração caído de um monstro. Devolve a função que o atualiza a cada quadro. */
export function criarCoracaoCaido(cena: Scene, ambiente: Texture, brilho: Particulas): (mundo: MundoLeitura, dt: number) => void {
  const desenhar = criarCoracoes(cena, ambiente, brilho);
  let quem: object | undefined;

  return (mundo, dt) => {
    const [jogador] = mundo.with("jogador");
    // Partida nova: o coração da anterior some sem estourar.
    const recomecou = jogador !== quem;
    quem = jogador;
    const coracoes: Coracao[] = [];
    if (!recomecou) {
      for (const entidade of mundo.with("coracao", "posicao", "velocidade")) {
        const { posicao, velocidade } = entidade;
        coracoes.push({ id: entidade, x: posicao.x, z: posicao.z, vx: velocidade.x, vz: velocidade.z });
      }
    }
    desenhar(coracoes, dt, recomecou);
  };
}
