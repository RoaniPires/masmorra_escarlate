import type { GameWorld } from "../world/world";

/** Makes the whirlwind bullets move away from the center while circling it. */
export function spinBulletsSystem(world: GameWorld): void {
  for (const { spiral, position, velocity } of world.with("spiral", "position", "velocity")) {
    const x = position.x - spiral.x;
    const z = position.z - spiral.z;
    const distance = Math.hypot(x, z);
    if (distance === 0) continue;
    const outward = { x: x / distance, z: z / distance };
    // Sideways is "outward" rotated a quarter turn.
    velocity.x = outward.x * spiral.outwardSpeed - outward.z * spiral.spinSpeed;
    velocity.z = outward.z * spiral.outwardSpeed + outward.x * spiral.spinSpeed;
  }
}
