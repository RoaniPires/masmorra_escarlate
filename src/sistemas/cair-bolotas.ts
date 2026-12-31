import { SEMEADOR } from "../calculo/inimigos";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Faz as poças secarem e as bolotas caírem, virando poças onde caem. */
export function sistemaCairBolotas(world: GameWorld, { dt }: Frame): void {
  for (const poca of world.with("puddle")) {
    poca.puddle.remaining -= dt;
    if (poca.puddle.remaining <= 0) world.remove(poca);
  }

  for (const bolota of world.with("blob", "position")) {
    bolota.blob.timeLeft -= dt;
    if (bolota.blob.timeLeft > 0) continue;
    world.remove(bolota);
    const { x, z } = bolota.position;
    world.add({ puddle: { radius: SEMEADOR.poca.raio, remaining: SEMEADOR.poca.dura }, position: { x, z } });
    avisar(world, { kind: "splash" }, { x, z });
  }
}
