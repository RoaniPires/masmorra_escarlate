import { vezDoLorde } from "../calculo/chefe";
import { criarChefe, criarLorde } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** O Coração da Tormenta bate: se o tempo acabar antes de ele ser destruído, o chefe que o deixou volta com metade da vida. */
export function sistemaBater(world: GameWorld, { dt }: Frame): void {
  for (const coracao of [...world.with("stormHeart", "position")]) {
    const { stormHeart, position } = coracao;
    stormHeart.remaining -= dt;
    if (stormHeart.remaining > 0) continue;
    const lugar = { x: position.x, z: position.z };
    world.remove(coracao);
    const voltar = vezDoLorde(stormHeart.lap) ? criarLorde : criarChefe;
    voltar(world, lugar, stormHeart.lap, Math.ceil(stormHeart.total / 2), stormHeart.total);
    avisar(world, { kind: "revive" }, lugar);
  }
}
