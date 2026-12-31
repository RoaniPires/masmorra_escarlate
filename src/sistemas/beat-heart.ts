import { isLordTurn } from "../calculo/boss";
import { createGuardian, createLord } from "../entidades/boss";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/**
 * The Storm Heart beats: if time runs out before it is destroyed, the boss that left it comes back with
 * half of its health.
 */
export function beatHeartSystem(world: GameWorld, { dt }: Frame): void {
  for (const heart of [...world.with("stormHeart", "position")]) {
    const { stormHeart, position } = heart;
    stormHeart.remaining -= dt;
    if (stormHeart.remaining > 0) continue;
    const place = { x: position.x, z: position.z };
    world.remove(heart);
    const comeBack = isLordTurn(stormHeart.lap) ? createLord : createGuardian;
    comeBack(world, place, stormHeart.lap, Math.ceil(stormHeart.total / 2), stormHeart.total);
    announce(world, { kind: "revive" }, place);
  }
}
