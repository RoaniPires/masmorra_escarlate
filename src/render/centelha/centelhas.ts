import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import type { Particulas } from "../disparos/particulas";
import { criarGemas, type Gema } from "./gemas";

/** Desenha as gemas como a Centelha. Devolve a função que as atualiza a cada quadro. */
export function criarCentelhas(cena: Scene, ambiente: Texture, brilho: Particulas): (world: ReadonlyWorld, dt: number) => void {
  const desenhar = criarGemas(cena, ambiente, brilho);
  let quem: object | undefined;

  return (world, dt) => {
    const [player] = world.with("player");
    // Partida nova: as gemas da anterior somem sem estourar.
    const recomecou = player !== quem;
    quem = player;
    const gemas: Gema[] = [];
    if (!recomecou) {
      for (const entidade of world.with("gem", "position", "velocity")) {
        const { position, velocity } = entidade;
        gemas.push({ id: entidade, x: position.x, z: position.z, vx: velocity.x, vz: velocity.z });
      }
    }
    desenhar(gemas, dt, recomecou);
  };
}
