import type { GameWorld } from "../world/world";

/** Clears the previous frame's events. */
export function clearEventsSystem(world: GameWorld): void {
  for (const event of world.with("event")) world.remove(event);
}
