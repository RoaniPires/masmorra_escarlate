import { KNOCKBACK_SPEED } from "../formulas/boss";
import { SCARAB } from "../formulas/enemies";
import { isWithin } from "../formulas/geometry";
import type { Position } from "../components/components";
import { announce } from "../entities/event";
import { strikePlayer } from "../entities/player-damage";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/** How far from the enemy's edge the player gets hurt, in tiles. */
const TOUCH_MARGIN = 0.6;
/** Distance, in tiles, at which a boss bullet hits the player. */
const BULLET_RANGE = 0.6;

/**
 * Takes health from a player touched by an enemy, a bullet or a puddle and, with no health left, removes
 * the player from the game. Whoever touches the boss is thrown back, even while immune.
 */
export function hurtPlayerSystem(world: GameWorld, { dt }: Frame): void {
  for (const player of world.with("player", "position", "health")) {
    const { health, position } = player;
    health.immunity = Math.max(0, health.immunity - dt);
    if (player.knockback) repel(world, position, player.knockback);
    const hitByBullet = consumeBullets(world, position);
    if (health.immunity > 0) continue;
    if (hitByBullet || isOnPuddle(world, position) || isTouchedByEnemy(world, position)) strikePlayer(world, player);
  }
}

/** If the player touched the boss or a scarab's shovel, throws them away from its center. */
function repel(world: GameWorld, place: Position, knockback: { x: number; z: number }): void {
  for (const { position, radius, boss, shovel } of world.with("position", "radius")) {
    const strength = boss ? KNOCKBACK_SPEED : shovel ? SCARAB.knockback : 0;
    if (strength === 0) continue;
    const x = place.x - position.x;
    const z = place.z - position.z;
    const distance = Math.hypot(x, z);
    if (distance > TOUCH_MARGIN + radius) continue;
    // Right at the center there is no "away": throws towards the bottom of the screen.
    knockback.x = distance > 0 ? (x / distance) * strength : 0;
    knockback.z = distance > 0 ? (z / distance) * strength : strength;
    announce(world, { kind: "knockback" }, place);
  }
}

/** Removes the bullets that hit the player and tells whether there were any. */
function consumeBullets(world: GameWorld, place: Position): boolean {
  let anyHit = false;
  for (const bullet of world.with("bullet", "position")) {
    if (!isWithin(bullet.position, place, BULLET_RANGE)) continue;
    world.remove(bullet);
    anyHit = true;
  }
  return anyHit;
}

/** Tells whether the player is inside a puddle of red matter. */
function isOnPuddle(world: GameWorld, place: Position): boolean {
  for (const { puddle, position } of world.with("puddle", "position")) {
    if (isWithin(position, place, puddle.radius)) return true;
  }
  return false;
}

function isTouchedByEnemy(world: GameWorld, place: Position): boolean {
  for (const { position, radius, jellyfish, shovel, paralyzed, boss } of world.with("chase", "position", "radius")) {
    // The jellyfish does not hurt on touch: its danger is the poison. A scarab with its shovel only
    // pushes.
    if (jellyfish || shovel) continue;
    // Paralyzed or frozen, a monster does not attack. The boss is always dangerous.
    if (paralyzed && !boss) continue;
    if (isWithin(position, place, TOUCH_MARGIN + radius)) return true;
  }
  return false;
}
