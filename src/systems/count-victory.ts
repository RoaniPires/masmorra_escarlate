import { BOSS_DELAY } from "../formulas/boss";
import { announce } from "../entities/event";
import type { GameWorld } from "../world/world";

/** Counts the victory when the boss falls and schedules the next one. The run goes on. */
export function countVictorySystem(world: GameWorld): void {
  const player = world.with("player", "position").first;
  if (!player || world.with("boss").size > 0) return;

  for (const { clock } of world.with("clock")) {
    if (clock.defeated >= clock.bosses) continue;
    clock.defeated = clock.bosses;
    clock.nextBossAt = clock.seconds + BOSS_DELAY;
    announce(world, { kind: "victory" }, player.position);
  }
}
