import { SCARAB } from "../calculo/enemies";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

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
    const x = target.x - position.x;
    const z = target.z - position.z;
    const turn = Math.atan2(Math.sin(Math.atan2(x, z) - scarab.heading), Math.cos(Math.atan2(x, z) - scarab.heading));
    const step = SCARAB.turnSpeed * dt;
    scarab.heading += Math.max(-step, Math.min(step, turn));
    const walks = Math.hypot(x, z) > TOUCH_MARGIN + radius;
    velocity.x = walks ? Math.sin(scarab.heading) * chase : 0;
    velocity.z = walks ? Math.cos(scarab.heading) * chase : 0;
  }
}
