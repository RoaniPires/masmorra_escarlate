import { distanceBetween, isWithin } from "../calculo/geometry";
import type { Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** Free space, in tiles, between the edges of two enemies. */
const GAP = 0.1;
/** From the player's center to the edge, in tiles, for solid bodies. */
const PLAYER_RADIUS = 0.4;

interface Body {
  readonly position: Position;
  readonly radius: number;
}

/** Moves apart enemies that are on top of each other, and pushes solid bodies out of the player. */
export function separateEnemiesSystem(world: GameWorld): void {
  // Plain bodies, all of the same shape: reading them is several times faster than reading the entities,
  // and this pair loop is the hottest one in the game.
  const enemies: Body[] = [];
  for (const { position, radius } of world.with("chase", "position", "radius")) enemies.push({ position, radius });

  for (const [i, enemy] of enemies.entries()) {
    for (let j = i + 1; j < enemies.length; j++) {
      const other = enemies[j];
      if (other) separate(enemy, other);
    }
  }

  const player = world.with("player", "position").first?.position;
  if (player) pushSolidsAway(world, player);
}

/** Each one backs off half of what is missing. At the same point there is no direction, so they go sideways. */
function separate({ position: a, radius: radiusA }: Body, { position: b, radius: radiusB }: Body): void {
  const space = radiusA + radiusB + GAP;
  if (!isWithin(a, b, space)) return;
  const distance = distanceBetween(b, a);
  const retreat = (space - distance) / 2;
  const towardsX = distance > 0 ? (b.x - a.x) / distance : 1;
  const towardsZ = distance > 0 ? (b.z - a.z) / distance : 0;
  a.x -= towardsX * retreat;
  a.z -= towardsZ * retreat;
  b.x += towardsX * retreat;
  b.z += towardsZ * retreat;
}

function pushSolidsAway(world: GameWorld, player: Position): void {
  for (const { position, radius } of world.with("solid", "position", "radius")) {
    const space = radius + PLAYER_RADIUS;
    if (!isWithin(position, player, space)) continue;
    const x = position.x - player.x;
    const z = position.z - player.z;
    const distance = Math.hypot(x, z);
    position.x = player.x + (distance > 0 ? x / distance : 1) * space;
    position.z = player.z + (distance > 0 ? z / distance : 0) * space;
  }
}
