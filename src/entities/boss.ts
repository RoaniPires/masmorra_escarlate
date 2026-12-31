import { attacksOfLap, ARRIVAL_SECONDS, spitInterval, strikeInterval, WHIRLWIND } from "../formulas/boss";
import { bossPace, bossHealth } from "../formulas/power";
import type { Weapon, Position } from "../components/components";
import type { GameWorld } from "../world/world";
import { playerWeapon } from "./player";

/**
 * What every boss has in common. When it comes back from the Storm Heart, it brings the health it has left
 * and its full health, and has no arrival: it shows up already fighting.
 */
function bossBase(weapon: Weapon | undefined, position: Position, lap: number, remaining?: number, fullHealth?: number) {
  const total = fullHealth ?? bossHealth(weapon, lap);
  const base = {
    position,
    velocity: { x: 0, z: 0 },
    chase: 1.6,
    reward: 0,
    health: { remaining: remaining ?? total, immunity: 0 },
    boss: { total },
  };
  return remaining === undefined ? { ...base, arriving: { timeLeft: ARRIVAL_SECONDS } } : base;
}

/** The Crimson Guardian. "lap": 0 for the first boss, 1 for the second, and so on. */
export function createGuardian(world: GameWorld, position: Position, lap = 0, remaining?: number, fullHealth?: number): void {
  const weapon = playerWeapon(world);
  world.add({
    ...bossBase(weapon, position, lap, remaining, fullHealth),
    radius: 1.5,
    spit: { timeLeft: 2, interval: spitInterval(lap, bossPace(weapon)), attacks: attacksOfLap(lap), turn: 0 },
    appearance: "boss",
  });
}

/** The Lord of the Instant. "lap" is the boss's number (the same count as the Guardian's laps). */
export function createLord(world: GameWorld, position: Position, lap: number, remaining?: number, fullHealth?: number): void {
  const weapon = playerWeapon(world);
  world.add({
    ...bossBase(weapon, position, lap, remaining, fullHealth),
    radius: 1.4,
    lord: { lap },
    strike: { timeLeft: 2, interval: strikeInterval(lap, bossPace(weapon)) },
    appearance: "lord",
  });
}

export function createBullet(world: GameWorld, { x, z }: Position, angle: number): void {
  const speed = 5;
  world.add({
    position: { x, z },
    velocity: { x: Math.cos(angle) * speed, z: Math.sin(angle) * speed },
    bullet: true,
    appearance: "bullet",
  });
}

/** A whirlwind bullet: leaves the center and circles it while moving away. */
export function createSpiralBullet(world: GameWorld, center: Position, angle: number): void {
  const { outwardSpeed, spinSpeed } = WHIRLWIND;
  world.add({
    position: { x: center.x, z: center.z },
    velocity: { x: Math.cos(angle) * outwardSpeed, z: Math.sin(angle) * outwardSpeed },
    spiral: { x: center.x, z: center.z, outwardSpeed, spinSpeed },
    bullet: true,
    appearance: "bullet",
  });
}
