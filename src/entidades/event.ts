import type { GameEvent, Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

export function announce(world: GameWorld, event: GameEvent, { x, z }: Position): void {
  world.add({ event, position: { x, z } });
}
