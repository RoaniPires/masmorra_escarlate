import { SOWER } from "../calculo/enemies";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Makes sowers spit blobs at the place where the player will be when they land. */
export function sowSystem(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position").first;
  if (!player) return;
  const playerVelocity = player.velocity ?? { x: 0, z: 0 };

  for (const { seeding, position } of world.with("seeding", "position").without("paralyzed")) {
    seeding.timeLeft -= dt;
    if (seeding.timeLeft > 0) continue;
    seeding.timeLeft += seeding.interval;

    const { flight } = SOWER;
    world.add({
      blob: { x: position.x, z: position.z, timeLeft: flight, total: flight },
      position: { x: player.position.x + playerVelocity.x * flight, z: player.position.z + playerVelocity.z * flight },
    });
    announce(world, { kind: "seed" }, position);
  }
}
