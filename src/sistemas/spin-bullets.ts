import type { GameWorld } from "../mundo/world";

/** Makes the whirlwind bullets move away from the center while circling it. */
export function spinBulletsSystem(world: GameWorld): void {
  for (const { spiral, position, velocity } of world.with("spiral", "position", "velocity")) {
    const x = position.x - spiral.x;
    const z = position.z - spiral.z;
    const distance = Math.hypot(x, z);
    if (distance === 0) continue;
    const outside = { x: x / distance, z: z / distance };
    // Sideways is "outward" rotated a quarter turn.
    velocity.x = outside.x * spiral.outwardSpeed - outside.z * spiral.spinSpeed;
    velocity.z = outside.z * spiral.outwardSpeed + outside.x * spiral.spinSpeed;
  }
}
