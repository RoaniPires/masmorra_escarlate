import { attacksOfLap, ARRIVAL_SECONDS, spitInterval, strikeInterval, WHIRLWIND } from "../calculo/boss";
import { bossPace, bossHealth } from "../calculo/power";
import type { Weapon, Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** The player's weapon when the boss arrives: the boss sets its own health and pace by it. */
function playerWeapon(world: GameWorld): Weapon | undefined {
  return world.with("player", "weapon").first?.weapon;
}

/**
 * The Crimson Guardian. "lap": 0 for the first boss, 1 for the second, and so on. When it comes back from
 * the heart, it brings the health it has left and its full health.
 */
export function createGuardian(world: GameWorld, position: Position, lap = 0, remaining?: number, fullHealth?: number): void {
  const weapon = playerWeapon(world);
  const total = fullHealth ?? bossHealth(weapon, lap);
  const guardian = world.add({
    position,
    velocity: { x: 0, z: 0 },
    chase: 1.6,
    radius: 1.5,
    reward: 0,
    health: { remaining: remaining ?? total, immunity: 0 },
    boss: { total },
    spit: { timeLeft: 2, interval: spitInterval(lap, bossPace(weapon)), attacks: attacksOfLap(lap), turn: 0 },
    appearance: "boss",
  });
  // A boss that comes back from the heart has no arrival: it shows up already fighting.
  if (remaining === undefined) world.addComponent(guardian, "arriving", { timeLeft: ARRIVAL_SECONDS });
}

/**
 * The Lord of the Instant. "lap" is the boss's number (the same count as the Guardian's laps). When it
 * comes back from the heart, it brings the health it has left and its full health.
 */
export function createLord(world: GameWorld, position: Position, lap: number, remaining?: number, fullHealth?: number): void {
  const weapon = playerWeapon(world);
  const total = fullHealth ?? bossHealth(weapon, lap);
  const lord = world.add({
    position,
    velocity: { x: 0, z: 0 },
    chase: 1.6,
    radius: 1.4,
    reward: 0,
    health: { remaining: remaining ?? total, immunity: 0 },
    boss: { total },
    lord: { lap },
    strike: { timeLeft: 2, interval: strikeInterval(lap, bossPace(weapon)) },
    appearance: "lord",
  });
  // A boss that comes back from the heart has no arrival: it shows up already fighting.
  if (remaining === undefined) world.addComponent(lord, "arriving", { timeLeft: ARRIVAL_SECONDS });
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
