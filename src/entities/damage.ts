import { STORM_HEART } from "../formulas/boss";
import { stormHeartHealth } from "../formulas/power";
import { JELLYFISH, HEART_CHANCE, HEART_COOLDOWN, SMALLEST_SIZE } from "../formulas/enemies";
import type { Components, Position } from "../components/components";
import type { GameWorld } from "../world/world";
import { createHeart } from "./heart";
import { announce } from "./event";
import { createGem } from "./gem";
import { playerWeapon } from "./player";

/**
 * Takes health from the enemy and tells whether it survived. If it dies, scores the point and leaves the
 * gems; when the player is missing health, it rarely leaves a heart instead, one at a time on the floor.
 */
export function hurtEnemy(world: GameWorld, enemy: Partial<Components>, damage: number, random: () => number): boolean {
  const position = enemy.position ?? { x: 0, z: 0 };
  // While the Storm Heart beats, common monsters can take more.
  const armor = !enemy.boss && world.with("stormHeart").size > 0 ? STORM_HEART.armor : 1;
  // Rounding keeps three thirds from leaving a remainder.
  const left = enemy.health ? Math.round((enemy.health.remaining - damage / armor) * 1e6) / 1e6 : 0;
  if (enemy.health && left > 0.001) {
    enemy.health.remaining = left;
    announce(world, { kind: "hit" }, position);
    return true;
  }
  dropLoot(world, position, enemy.reward ?? 1, random);
  announce(world, { kind: "death", who: enemy.appearance }, position);
  // A fallen boss leaves the Storm Heart in its place, which holds the fight until it is destroyed.
  if (enemy.boss && !enemy.stormHeart) leaveStormHeart(world, position, enemy.boss.total, enemy.lord?.lap ?? currentLap(world));
  // The jellyfish does not vanish: it stops and splits. Without "chase", nobody hits it any more.
  if (enemy.jellyfish && enemy.jellyfish.size < SMALLEST_SIZE) {
    world.removeComponent(enemy, "chase");
    world.addComponent(enemy, "mitosis", { remaining: JELLYFISH.mitosis });
  } else world.remove(enemy);
  for (const { score } of world.with("score")) score.kills += 1;
  return false;
}

/** Leaves the gems or, rarely, a heart in their place. */
function dropLoot(world: GameWorld, { x, z }: Position, reward: number, random: () => number): void {
  if (!canDropHeart(world) || random() >= HEART_CHANCE) {
    for (let i = 0; i < reward; i++) createGem(world, { x: x + i * 0.3, z });
    return;
  }
  createHeart(world, { x, z });
  const clock = world.with("clock").first?.clock;
  if (clock) clock.lastHeartAt = clock.seconds;
}

/** Which boss lap the run is in: 0 while fighting the first one. */
function currentLap(world: GameWorld): number {
  return Math.max(0, (world.with("clock").first?.clock.bosses ?? 1) - 1);
}

/** Puts the Storm Heart where the boss fell. */
function leaveStormHeart(world: GameWorld, { x, z }: Position, total: number, lap: number): void {
  const full = Math.round(total * STORM_HEART.healthFraction);
  const weapon = playerWeapon(world);
  // It has a deadline: it cannot take more than the player's weapon can destroy in time.
  const toughness = weapon ? Math.min(full, stormHeartHealth(weapon)) : full;
  world.add({
    position: { x, z },
    velocity: { x: 0, z: 0 },
    chase: 0,
    radius: 1,
    reward: 0,
    health: { remaining: toughness, immunity: 0 },
    boss: { total: toughness },
    stormHeart: { remaining: STORM_HEART.duration, total, lap },
    appearance: "stormHeart",
  });
}

/**
 * A heart only drops if the player is missing health, there is no other on the floor and the cooldown
 * since the last one is over.
 */
function canDropHeart(world: GameWorld): boolean {
  const health = world.with("player", "health").first?.health;
  if (health?.max === undefined || health.remaining >= health.max) return false;
  const clock = world.with("clock").first?.clock;
  if (clock?.lastHeartAt !== undefined && clock.seconds - clock.lastHeartAt < HEART_COOLDOWN) return false;
  return world.with("heart").size === 0;
}
