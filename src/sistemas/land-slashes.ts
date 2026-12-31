import { LORD } from "../calculo/boss";
import type { Position } from "../componentes/components";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const IMMUNITY_SECONDS = 1;

/** The slashes come down: whoever is in the cone ahead at that instant loses health. */
export function landSlashesSystem(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position", "health").first;
  for (const slasher of [...world.with("slash", "position")]) {
    const { slash, position } = slasher;
    slash.timeLeft -= dt;
    if (slash.timeLeft > 0) continue;
    announce(world, { kind: "slash" }, position);
    world.remove(slasher);
    if (!player || player.health.immunity > 0 || !isInCone(position, slash.angle, player.position)) continue;
    player.health.remaining -= 1;
    player.health.immunity = IMMUNITY_SECONDS;
    announce(world, { kind: "hurt" }, player.position);
    if (player.health.remaining <= 0) {
      announce(world, { kind: "gameOver" }, player.position);
      world.remove(player);
    }
  }
}

/** Tells whether the point is inside the cone that leaves "origin" in the direction "angle". */
function isInCone(origin: Position, angle: number, point: Position): boolean {
  const x = point.x - origin.x;
  const z = point.z - origin.z;
  if (Math.hypot(x, z) > LORD.slash.range) return false;
  const deflection = Math.atan2(z, x) - angle;
  return Math.abs(Math.atan2(Math.sin(deflection), Math.cos(deflection))) <= LORD.slash.halfAngle;
}
