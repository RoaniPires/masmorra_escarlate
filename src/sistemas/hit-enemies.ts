import { distanceBetween, isWithin } from "../calculo/geometry";
import { MIND_DAGGER } from "../calculo/mind-dagger";
import { SCARAB } from "../calculo/enemies";
import type { Components, Position } from "../componentes/components";
import { announce } from "../entidades/event";
import { hurtEnemy } from "../entidades/damage";
import { createShot } from "../entidades/shot";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** From the shot's center to its edge, in tiles. */
const SHOT_RADIUS = 0.25;
/** How many tiles from the enemy it hit a shot can bounce. */
const BOUNCE_RANGE = 6;

/**
 * Spends the shot that touched an enemy and hurts that enemy; death and what it leaves behind belong to
 * hurtEnemy.
 */
export function hitEnemiesSystem(world: GameWorld, { random }: Frame): void {
  const enemies = world.with("chase", "position", "radius");
  for (const shot of world.with("shot", "position")) {
    for (const enemy of enemies) {
      if (!isWithin(enemy.position, shot.position, SHOT_RADIUS + enemy.radius)) continue;
      if (shot.bounce?.wounded.includes(enemy)) continue;
      // A shot returned by the shovel goes through scarabs; it hits the others.
      if (shot.reflected && enemy.scarab) continue;
      if (enemy.shovel && enemy.scarab && isInFront(enemy.scarab.heading, enemy.position, shot.position)) {
        reflectShot(world, shot, enemy.scarab.heading, random());
        wearShovel(world, enemy);
        break;
      }

      world.remove(shot);
      // Where it bounces from: death may take the enemy out of the world.
      const { x: fromX, z: fromZ } = enemy.position;
      if (hurtEnemy(world, enemy, shot.damage ?? 1, random) && shot.dagger) paralyze(world, enemy, random);
      bounceShot(world, shot, enemy, { x: fromX, z: fromZ });
      break;
    }
  }
}

/** Sends the shot to the enemy nearest to the one it hit, never repeating anyone. */
function bounceShot(world: GameWorld, shot: Partial<Components>, hitEnemy: Partial<Components>, from: Position): void {
  const { bounce, position, velocity, dagger, damage } = shot;
  if (!bounce || bounce.remaining <= 0 || !position || !velocity || shot.reflected) return;
  const wounded = [...bounce.wounded, hitEnemy];
  let target: Partial<Components> | undefined;
  let destination = position;
  let nearest = BOUNCE_RANGE;
  for (const enemy of world.with("chase", "position")) {
    const distance = distanceBetween(enemy.position, from);
    if (distance > nearest || wounded.includes(enemy)) continue;
    nearest = distance;
    target = enemy;
    destination = enemy.position;
  }
  if (!target) return;
  const speed = Math.hypot(velocity.x, velocity.z);
  const angle = Math.atan2(destination.z - position.z, destination.x - position.x);
  createShot(
    world,
    { x: position.x, z: position.z },
    { x: Math.cos(angle) * speed, z: Math.sin(angle) * speed },
    { dagger, target, damage, bounces: bounce.remaining - 1, wounded },
  );
}

/**
 * The dagger paralyzes whoever is not paralyzed yet; paralysis is not renewed. On a boss, only with a 20
 * on a d20. A paralyzed enemy stops at once.
 */
function paralyze(world: GameWorld, enemy: Partial<Components>, random: () => number): void {
  if (enemy.paralyzed) return;
  if (enemy.boss && random() < 1 - MIND_DAGGER.bossChance) return;
  world.addComponent(enemy, "paralyzed", { remaining: MIND_DAGGER.paralysis });
  if (enemy.velocity) {
    enemy.velocity.x = 0;
    enemy.velocity.z = 0;
  }
}

/** Tells whether the point is on the side the scarab is facing. */
function isInFront(heading: number, scarab: Position, point: Position): boolean {
  return Math.sin(heading) * (point.x - scarab.x) + Math.cos(heading) * (point.z - scarab.z) > 0;
}

/** Mirrors the shot on the shovel and deflects it a little, to either side. */
function reflectShot(world: GameWorld, shot: Partial<Components>, heading: number, roll: number): void {
  const facing = { x: Math.sin(heading), z: Math.cos(heading) };
  if (shot.velocity) {
    const { x, z } = shot.velocity;
    const against = Math.min(0, x * facing.x + z * facing.z);
    const mirroredX = x - 2 * against * facing.x;
    const mirroredZ = z - 2 * against * facing.z;
    const deflection = (roll * 2 - 1) * SCARAB.deflection;
    shot.velocity.x = mirroredX * Math.cos(deflection) - mirroredZ * Math.sin(deflection);
    shot.velocity.z = mirroredX * Math.sin(deflection) + mirroredZ * Math.cos(deflection);
  }
  world.addComponent(shot, "reflected", true);
  if (shot.position) announce(world, { kind: "reflection" }, shot.position);
}

/** Each returned shot wears the shovel; once it breaks, the scarab slows down. */
function wearShovel(world: GameWorld, enemy: Partial<Components>): void {
  if (!enemy.shovel) return;
  enemy.shovel.remaining -= 1;
  if (enemy.shovel.remaining > 0) return;
  world.removeComponent(enemy, "shovel");
  enemy.chase = SCARAB.brokenSpeed;
}
