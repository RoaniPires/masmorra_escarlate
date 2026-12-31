import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** How much a homing shot turns right after leaving, in radians per second. */
const STARTING_TURN = 5;
/**
 * How much the turning grows per second of flight: the curve tightens and the shot does not keep circling
 * the target.
 */
const TURN_GROWTH = 25;

/**
 * Turns a homing shot little by little towards its enemy, without changing its speed. If the enemy is
 * gone, stops being a target or the shovel returns the shot, it flies straight on.
 */
export function steerShotsSystem(world: GameWorld, { dt }: Frame): void {
  for (const shot of [...world.with("homing", "position", "velocity")]) {
    const { homing, position, velocity } = shot;
    const { target } = homing;
    if (shot.reflected || target.chase === undefined || !target.position || !world.has(target)) {
      world.removeComponent(shot, "homing");
      continue;
    }
    homing.age += dt;
    const speed = Math.hypot(velocity.x, velocity.z);
    const heading = Math.atan2(velocity.z, velocity.x);
    const turn = Math.atan2(target.position.z - position.z, target.position.x - position.x) - heading;
    // The angle difference between -π and π, to turn the shorter way.
    const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
    const limit = (STARTING_TURN + TURN_GROWTH * homing.age) * dt;
    const newHeading = heading + Math.max(-limit, Math.min(limit, shortest));
    velocity.x = Math.cos(newHeading) * speed;
    velocity.z = Math.sin(newHeading) * speed;
  }
}
