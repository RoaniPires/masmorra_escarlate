import { STORM_HEART } from "../formulas/boss";
import { rage } from "../formulas/difficulty";
import type { Position } from "../components/components";
import type { GameWorld } from "../world/world";

/** How far from its own edge, in tiles, an enemy considers itself touching. */
const TOUCH_MARGIN = 0.5;

/** Points each enemy at the player. Whoever is paralyzed stays still. */
export function chasePlayerSystem(world: GameWorld): void {
  const target = world.with("player", "position").first?.position;

  const extraSpeed = rage(world.with("spawner").first?.spawner.spawned ?? 0);
  const haste = world.with("stormHeart").size > 0 ? STORM_HEART.haste : 1;

  for (const enemy of world.with("chase", "radius", "position", "velocity").without("paralyzed")) {
    const { chase, radius, position, velocity } = enemy;
    const x = target ? target.x - position.x : 0;
    const z = target ? target.z - position.z : 0;
    const distance = Math.hypot(x, z);
    // The run and the Storm Heart speed up common monsters; the boss always walks at its own pace.
    const speed = enemy.boss ? chase : (chase + extraSpeed) * haste;
    if (enemy.orbit && target) {
      circleAround(position, velocity, target, enemy.orbit.distance, speed);
      continue;
    }
    const walks = distance > TOUCH_MARGIN + radius;
    velocity.x = walks ? (x / distance) * speed : 0;
    velocity.z = walks ? (z / distance) * speed : 0;
  }
}

/**
 * How far ahead of itself, in radians around the circle, a circling enemy aims: it is what makes it walk
 * sideways.
 */
const LEAD = 0.5;

/** Takes a circling enemy to a point on the circle around the player, a little ahead of where it is. */
function circleAround(position: Position, velocity: Position, target: Position, distance: number, speed: number): void {
  const x = position.x - target.x;
  const z = position.z - target.z;
  const currentDistance = Math.hypot(x, z);
  const outward = currentDistance > 0 ? { x: x / currentDistance, z: z / currentDistance } : { x: 1, z: 0 };
  const cos = Math.cos(LEAD);
  const sin = Math.sin(LEAD);
  const pointX = target.x + (outward.x * cos - outward.z * sin) * distance;
  const pointZ = target.z + (outward.x * sin + outward.z * cos) * distance;
  const toX = pointX - position.x;
  const toZ = pointZ - position.z;
  const length = Math.hypot(toX, toZ);
  velocity.x = length > 0 ? (toX / length) * speed : 0;
  velocity.z = length > 0 ? (toZ / length) * speed : 0;
}
