import { SCARAB } from "../formulas/enemies";
import { isWithin, turnTowards } from "../formulas/geometry";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/** How far from its own edge, in tiles, it considers itself touching. */
const TOUCH_MARGIN = 0.5;

/**
 * The scarab turns slowly towards the player and walks where it is facing, like a cart: whoever runs
 * around it reaches its back before it finishes turning.
 */
export function driveScarabsSystem(world: GameWorld, { dt }: Frame): void {
  const target = world.with("player", "position").first?.position;
  if (!target) return;
  for (const { scarab, position, velocity, chase, radius } of world.with("scarab", "position", "velocity", "chase", "radius").without("paralyzed")) {
    const aim = Math.atan2(target.x - position.x, target.z - position.z);
    scarab.heading = turnTowards(scarab.heading, aim, SCARAB.turnSpeed * dt);
    const walks = !isWithin(position, target, TOUCH_MARGIN + radius);
    velocity.x = walks ? Math.sin(scarab.heading) * chase : 0;
    velocity.z = walks ? Math.cos(scarab.heading) * chase : 0;
  }
}
