import type { GameWorld } from "../mundo/world";

/** Free space, in tiles, between the edges of two enemies. */
const GAP = 0.1;
/** From the player's center to the edge, in tiles, for solid bodies. */
const PLAYER_RADIUS = 0.4;

/** Moves apart enemies that are on top of each other, and pushes solid bodies out of the player. */
export function separateEnemiesSystem(world: GameWorld): void {
  const enemies = [...world.with("chase", "position", "radius")];

  for (const [i, { position: a, radius: radiusA }] of enemies.entries()) {
    for (const { position: b, radius: radiusB } of enemies.slice(i + 1)) {
      const x = b.x - a.x;
      const z = b.z - a.z;
      const distance = Math.hypot(x, z);
      const space = radiusA + radiusB + GAP;
      if (distance >= space) continue;

      // Each one backs off half of what is missing. At the same point there is no direction, so they go
      // sideways.
      const retreat = (space - distance) / 2;
      const towardsX = distance > 0 ? x / distance : 1;
      const towardsZ = distance > 0 ? z / distance : 0;
      a.x -= towardsX * retreat;
      a.z -= towardsZ * retreat;
      b.x += towardsX * retreat;
      b.z += towardsZ * retreat;
    }
  }

  const player = world.with("player", "position").first?.position;
  if (!player) return;
  for (const { position, radius } of world.with("solid", "position", "radius")) {
    const x = position.x - player.x;
    const z = position.z - player.z;
    const distance = Math.hypot(x, z);
    const space = radius + PLAYER_RADIUS;
    if (distance >= space) continue;
    position.x = player.x + (distance > 0 ? x / distance : 1) * space;
    position.z = player.z + (distance > 0 ? z / distance : 0) * space;
  }
}
