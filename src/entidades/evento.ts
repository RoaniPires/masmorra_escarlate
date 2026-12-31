import type { GameEvent, Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

export function avisar(world: GameWorld, evento: GameEvent, { x, z }: Position): void {
  world.add({ event: evento, position: { x, z } });
}
