import type { Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

export function createHeart(world: GameWorld, position: Position): void {
  world.add({ position, velocity: { x: 0, z: 0 }, heart: true, appearance: "heart" });
}
