import { BOSS_DELAY } from "../formulas/boss";
import { createWorld, type GameWorld } from "../world/world";
import { createPlayer } from "./player";
import { createSpawner } from "./spawner";

/** Builds a new world, ready to play. */
export function createRun(): GameWorld {
  const world = createWorld();
  createPlayer(world);
  createSpawner(world);
  world.add({ score: { kills: 0 } });
  world.add({ clock: { seconds: 0, bosses: 0, defeated: 0, nextBossAt: BOSS_DELAY } });
  return world;
}
