import { ENTRADA_DO_CHEFE } from "../calculo/arena";
import { vezDoLorde } from "../calculo/chefe";
import { criarChefe, criarLorde } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Quantas casas para o lado do jogador ele sai: com a parede empurrando, ainda fica dentro de DISTANCIA_DO_CHEFE. */
const AFASTAMENTO = 8;

/** Conta o tempo da partida e traz o chefe na hora dele, de novo a cada vez que ele cai. */
export function sistemaChamarChefe(world: GameWorld, { dt }: Frame): void {
  for (const { clock } of world.with("clock")) {
    clock.seconds += dt;
    if (world.with("boss").size > 0 || clock.seconds < clock.nextBossAt) continue;

    // O próximo só é marcado quando este cair (sistemaVencer).
    clock.nextBossAt = Infinity;
    const player = world.with("player", "position").first?.position;
    // Sai ao lado do jogador, para o lado do centro, e nunca perto demais da parede.
    const { x, z } = player ?? { x: 0, z: 0 };
    const dentro = (valor: number) => Math.min(ENTRADA_DO_CHEFE, Math.max(-ENTRADA_DO_CHEFE, valor));
    const lugar = { x: dentro(x + (x > 0 ? -AFASTAMENTO : AFASTAMENTO)), z: dentro(z) };
    // Revezam: o Guardião nas voltas pares, o Lorde do Instante nas ímpares.
    if (vezDoLorde(clock.bosses)) criarLorde(world, lugar, clock.bosses);
    else criarChefe(world, lugar, clock.bosses);
    clock.bosses += 1;
    avisar(world, { kind: "boss" }, lugar);
  }
}
