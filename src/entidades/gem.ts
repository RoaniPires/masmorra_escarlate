import type { Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

export function createGem(world: GameWorld, position: Position): void {
  world.add({ position, velocity: { x: 0, z: 0 }, gem: true, appearance: "gem" });
}
