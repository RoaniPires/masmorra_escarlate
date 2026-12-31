import type { Position } from "../components/components";
import type { GameWorld } from "../world/world";

export function createHeart(world: GameWorld, position: Position): void {
  world.add({ position, velocity: { x: 0, z: 0 }, heart: true, appearance: "heart" });
}
