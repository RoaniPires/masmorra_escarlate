import type { GameEvent, Position } from "../components/components";
import type { GameWorld } from "../world/world";

export function announce(world: GameWorld, event: GameEvent, { x, z }: Position): void {
  world.add({ event, position: { x, z } });
}
