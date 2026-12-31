import { turnTowards } from "../formulas/geometry";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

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
    const aim = Math.atan2(target.position.z - position.z, target.position.x - position.x);
    const newHeading = turnTowards(heading, aim, (STARTING_TURN + TURN_GROWTH * homing.age) * dt);
    velocity.x = Math.cos(newHeading) * speed;
    velocity.z = Math.sin(newHeading) * speed;
  }
}
