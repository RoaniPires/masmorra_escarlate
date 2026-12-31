import { KNOCKBACK_DAMPING } from "../formulas/boss";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/** Turns the pressed direction into the player's velocity, adding the knockback, which fades away. */
export function controlPlayerSystem(world: GameWorld, { input, dt }: Frame): void {
  // On the diagonal the length goes past 1; dividing by it avoids walking faster.
  const length = Math.max(1, Math.hypot(input.x, input.z));

  for (const { player, velocity, knockback } of world.with("player", "velocity")) {
    velocity.x = (input.x / length) * player.speed + (knockback?.x ?? 0);
    velocity.z = (input.z / length) * player.speed + (knockback?.z ?? 0);
    if (!knockback) continue;
    const remaining = Math.max(0, 1 - dt * KNOCKBACK_DAMPING);
    knockback.x *= remaining;
    knockback.z *= remaining;
  }
}
