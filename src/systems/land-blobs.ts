import { SOWER } from "../formulas/enemies";
import { announce } from "../entities/event";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/** Dries the puddles and lands the blobs, which become puddles where they fall. */
export function landBlobsSystem(world: GameWorld, { dt }: Frame): void {
  for (const puddle of world.with("puddle")) {
    puddle.puddle.remaining -= dt;
    if (puddle.puddle.remaining <= 0) world.remove(puddle);
  }

  for (const blob of world.with("blob", "position")) {
    blob.blob.timeLeft -= dt;
    if (blob.blob.timeLeft > 0) continue;
    world.remove(blob);
    const { x, z } = blob.position;
    world.add({ puddle: { radius: SOWER.puddle.radius, remaining: SOWER.puddle.duration }, position: { x, z } });
    announce(world, { kind: "splash" }, { x, z });
  }
}
