import type { GameWorld } from "../mundo/world";

/** Clears the previous frame's events. */
export function clearEventsSystem(world: GameWorld): void {
  for (const notice of world.with("event")) world.remove(notice);
}
