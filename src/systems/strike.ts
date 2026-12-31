import { LORD } from "../formulas/boss";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/**
 * The Lord strikes every so often towards the player: one slash now and its echo, from the same place, a
 * moment later.
 */
export function strikeSystem(world: GameWorld, { dt }: Frame): void {
  const target = world.with("player", "position").first?.position;
  if (!target) return;
  for (const { strike, position } of world.with("strike", "position").without("paralyzed")) {
    strike.timeLeft -= dt;
    if (strike.timeLeft > 0) continue;
    strike.timeLeft += strike.interval;
    const angle = Math.atan2(target.z - position.z, target.x - position.x);
    for (const echo of [false, true]) {
      world.add({ position: { x: position.x, z: position.z }, slash: { angle, timeLeft: LORD.slash.windup + (echo ? LORD.echoDelay : 0), echo } });
    }
  }
}
