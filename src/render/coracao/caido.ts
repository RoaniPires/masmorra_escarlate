import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import type { Particulas } from "../disparos/particulas";
import { type Coracao, criarCoracoes } from "./coracoes";

/** Desenha o coração caído de um monstro. Devolve a função que o atualiza a cada quadro. */
export function criarCoracaoCaido(cena: Scene, ambiente: Texture, brilho: Particulas): (world: ReadonlyWorld, dt: number) => void {
  const desenhar = criarCoracoes(cena, ambiente, brilho);
  let quem: object | undefined;

  return (world, dt) => {
    const [player] = world.with("player");
    // Partida nova: o coração da anterior some sem estourar.
    const recomecou = player !== quem;
    quem = player;
    const coracoes: Coracao[] = [];
    if (!recomecou) {
      for (const entidade of world.with("heart", "position", "velocity")) {
        const { position, velocity } = entidade;
        coracoes.push({ id: entidade, x: position.x, z: position.z, vx: velocity.x, vz: velocity.z });
      }
    }
    desenhar(coracoes, dt, recomecou);
  };
}
