import type { Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

export function criarCoracao(world: GameWorld, posicao: Position): void {
  world.add({ position: posicao, velocity: { x: 0, z: 0 }, heart: true, appearance: "heart" });
}
