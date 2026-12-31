import { HORA_DO_CHEFE } from "../calculo/chefe";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";

/** Conta a vitória quando o chefe cai e marca quando vem o próximo. A partida segue. */
export function sistemaVencer(world: GameWorld): void {
  const player = world.with("player", "position").first;
  if (!player || world.with("boss").size > 0) return;

  for (const { clock } of world.with("clock")) {
    if (clock.defeated >= clock.bosses) continue;
    clock.defeated = clock.bosses;
    clock.nextBossAt = clock.seconds + HORA_DO_CHEFE;
    avisar(world, { kind: "victory" }, player.position);
  }
}
