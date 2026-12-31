import { LORD } from "../calculo/boss";
import { isWithin, wrapAngle } from "../calculo/geometry";
import type { Position } from "../componentes/components";
import { announce } from "../entidades/event";
import { strikePlayer } from "../entidades/player-damage";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** The slashes come down: whoever is in the cone ahead at that instant loses health. */
export function landSlashesSystem(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position", "health").first;
  for (const slasher of [...world.with("slash", "position")]) {
    const { slash, position } = slasher;
    slash.timeLeft -= dt;
    if (slash.timeLeft > 0) continue;
    announce(world, { kind: "slash" }, position);
    world.remove(slasher);
    if (!player || player.health.immunity > 0) continue;
    if (isInCone(position, slash.angle, player.position)) strikePlayer(world, player);
  }
}

/** Tells whether the point is inside the cone that leaves "origin" in the direction "angle". */
function isInCone(origin: Position, angle: number, point: Position): boolean {
  if (!isWithin(point, origin, LORD.slash.range)) return false;
  const direction = Math.atan2(point.z - origin.z, point.x - origin.x);
  return Math.abs(wrapAngle(direction - angle)) <= LORD.slash.halfAngle;
}
