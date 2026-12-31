import { SEMEADOR } from "../calculo/inimigos";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Faz quem semeia cuspir bolotas no lugar onde o jogador vai estar quando elas caírem. */
export function sistemaSemear(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position").first;
  if (!player) return;
  const rumo = player.velocity ?? { x: 0, z: 0 };

  for (const { seeding, position } of world.with("seeding", "position").without("paralyzed")) {
    seeding.timeLeft -= dt;
    if (seeding.timeLeft > 0) continue;
    seeding.timeLeft += seeding.interval;

    const { voo } = SEMEADOR;
    world.add({
      blob: { x: position.x, z: position.z, timeLeft: voo, total: voo },
      position: { x: player.position.x + rumo.x * voo, z: player.position.z + rumo.z * voo },
    });
    avisar(world, { kind: "seed" }, position);
  }
}
