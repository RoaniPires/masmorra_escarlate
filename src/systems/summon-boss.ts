import { BOSS_LIMIT } from "../formulas/arena";
import { isLordTurn } from "../formulas/boss";
import { clamp } from "../formulas/geometry";
import { createGuardian, createLord } from "../entities/boss";
import { announce } from "../entities/event";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/**
 * How many tiles to the side of the player it comes out: even pushed by the wall, it stays within
 * BOSS_DISTANCE.
 */
const SIDE_DISTANCE = 8;

/** Counts the run's time and brings the boss when its time comes, again each time it falls. */
export function summonBossSystem(world: GameWorld, { dt }: Frame): void {
  for (const { clock } of world.with("clock")) {
    clock.seconds += dt;
    if (world.with("boss").size > 0 || clock.seconds < clock.nextBossAt) continue;

    // The next one is only scheduled when this one falls (countVictorySystem).
    clock.nextBossAt = Infinity;
    const player = world.with("player", "position").first?.position;
    // Comes out beside the player, on the side of the center, and never too close to the wall.
    const { x, z } = player ?? { x: 0, z: 0 };
    const inside = (value: number) => clamp(value, -BOSS_LIMIT, BOSS_LIMIT);
    const place = { x: inside(x + (x > 0 ? -SIDE_DISTANCE : SIDE_DISTANCE)), z: inside(z) };
    // They alternate: the Guardian on even laps, the Lord of the Instant on odd ones.
    if (isLordTurn(clock.bosses)) createLord(world, place, clock.bosses);
    else createGuardian(world, place, clock.bosses);
    clock.bosses += 1;
    announce(world, { kind: "boss" }, place);
  }
}
