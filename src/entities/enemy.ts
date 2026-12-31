import { toughness } from "../formulas/difficulty";
import { SCARAB, ENEMY_STATS, toughnessOf, SOWER, jellyfishShape, type EnemyKind } from "../formulas/enemies";
import type { Position } from "../components/components";
import type { GameWorld } from "../world/world";

/** How much the enemy can take depends on how many have been called in this run. */
export function createEnemy(world: GameWorld, position: Position, kind: EnemyKind, spawned: number): void {
  if (kind === "jellyfish") {
    createJellyfish(world, position, 0, toughnessOf("jellyfish", spawned));
    return;
  }
  const { speed, radius, reward } = ENEMY_STATS[kind];
  const enemy = world.add({
    position,
    velocity: { x: 0, z: 0 },
    chase: speed,
    radius,
    reward,
    health: { remaining: toughnessOf(kind, spawned), immunity: 0 },
    appearance: kind,
  });
  if (kind === "scarab") {
    // Walks where it is facing and carries the shovel, which sends back shots from the front.
    const shovel = SCARAB.shovel * toughness(spawned);
    world.addComponent(enemy, "scarab", { heading: 0 });
    world.addComponent(enemy, "shovel", { remaining: shovel, total: shovel });
    return;
  }
  if (kind !== "sower") return;
  // The sower circles the player, spits blobs and has a solid body.
  world.addComponent(enemy, "orbit", { distance: SOWER.distance });
  world.addComponent(enemy, "seeding", { timeLeft: SOWER.interval * 1.5, interval: SOWER.interval });
  world.addComponent(enemy, "solid", true);
}

/** A jellyfish of the given size (0 is the largest); "strength" is how much the largest could take. */
export function createJellyfish(world: GameWorld, position: Position, size: number, strength: number): void {
  const { scale, speed } = jellyfishShape(size);
  world.add({
    position,
    velocity: { x: 0, z: 0 },
    chase: speed,
    radius: ENEMY_STATS.jellyfish.radius * scale,
    reward: size === 0 ? ENEMY_STATS.jellyfish.reward : 1,
    // Daughters share the mother's strength: the smaller they are, the less they can take.
    health: { remaining: Math.max(1, Math.round(strength * scale * scale)), immunity: 0 },
    appearance: "jellyfish",
    jellyfish: { size, strength },
  });
}
