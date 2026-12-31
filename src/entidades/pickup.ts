import { distanceBetween } from "../calculo/geometry";
import type { Position, Velocity } from "../componentes/components";

/** Distance, in tiles, at which an item is picked up. */
const TOUCH_DISTANCE = 0.7;
const PULL_SPEED = 12;

/** Pulls the item within range towards the place and tells whether it has already arrived. */
export function pullItem(item: { readonly position: Position; readonly velocity: Velocity }, place: Position, range: number): boolean {
  const distance = distanceBetween(place, item.position);
  if (distance <= TOUCH_DISTANCE) return true;
  const pulled = distance <= range;
  item.velocity.x = pulled ? ((place.x - item.position.x) / distance) * PULL_SPEED : 0;
  item.velocity.z = pulled ? ((place.z - item.position.z) / distance) * PULL_SPEED : 0;
  return false;
}
