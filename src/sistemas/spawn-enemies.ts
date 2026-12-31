import type { Position } from "../componentes/components";
import { hordeInterval } from "../calculo/power";
import { FAR_SPAWN_CHANCE, PLAYABLE_LIMIT, SPAWN_FAR, SPAWN_NEAR } from "../calculo/arena";
import { JELLYFISH, DUEL_RUNNER_INTERVAL, SCARAB, SOWER, rollKind, type EnemyKind } from "../calculo/enemies";
import { createEnemy } from "../entidades/enemy";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const MAX_ENEMIES = 120;
const MIN_INTERVAL = 0.15;
/** With each enemy, the wait gets 1.5% shorter. */
const ACCELERATION = 0.985;

/** Spawns enemies around the player, faster and stronger as the run goes on. */
export function spawnEnemiesSystem(world: GameWorld, { dt, random }: Frame): void {
  // During a boss fight the enemies already there stay and only runners spawn, at a fixed pace.
  // While the Storm Heart beats a horde comes, without shooters and without the scarab.
  const horde = world.with("stormHeart").size > 0;
  const duel = world.with("boss").size > 0;
  const player = world.with("player", "position").first?.position ?? { x: 0, z: 0 };

  for (const { spawner } of world.with("spawner")) {
    spawner.timeLeft -= dt;
    if (spawner.timeLeft > 0) continue;

    if (horde) {
      const interval = hordeInterval(world.with("player", "weapon").first?.weapon);
      // A slow frame may fit more than one.
      while (spawner.timeLeft <= 0) {
        spawner.timeLeft += interval;
        if (world.with("chase").size < MAX_ENEMIES) createEnemy(world, pickPlace(random, player), pickHordeKind(world, spawner.spawned, random()), spawner.spawned);
      }
      continue;
    }
    if (duel) {
      // The difficulty is frozen until the boss falls.
      spawner.timeLeft = DUEL_RUNNER_INTERVAL;
      if (world.with("chase").size < MAX_ENEMIES) createEnemy(world, pickPlace(random, player), "runner", spawner.spawned);
      continue;
    }

    spawner.interval = Math.max(MIN_INTERVAL, spawner.interval * ACCELERATION);
    spawner.timeLeft = spawner.interval;

    if (world.with("chase").size < MAX_ENEMIES) {
      const place = pickPlace(random, player);
      createEnemy(world, place, pickKind(world, spawner.spawned, random()), spawner.spawned);
    }
    // Counts even with the arena full, otherwise running away would stop the game from getting harder.
    spawner.spawned += 1;
  }
}

/**
 * Picks where the enemy spawns: almost always near, just out of sight, sometimes far. If the place falls
 * outside the arena, tries the other side of the player; if it still does, uses the wall.
 */
function pickPlace(random: () => number, player: Position): Position {
  const band = random() < FAR_SPAWN_CHANCE ? SPAWN_FAR : SPAWN_NEAR;
  const angle = random() * Math.PI * 2;
  const distance = band.from + random() * (band.to - band.from);
  const placeAt = (direction: number): Position => ({
    x: player.x + Math.cos(angle) * distance * direction,
    z: player.z + Math.sin(angle) * distance * direction,
  });
  const isInside = ({ x, z }: Position) => Math.max(Math.abs(x), Math.abs(z)) <= PLAYABLE_LIMIT;
  const place = [placeAt(1), placeAt(-1)].find(isInside) ?? placeAt(-1);
  return { x: Math.min(PLAYABLE_LIMIT, Math.max(-PLAYABLE_LIMIT, place.x)), z: Math.min(PLAYABLE_LIMIT, Math.max(-PLAYABLE_LIMIT, place.z)) };
}

/** In the horde, whoever would be a sower or a scarab comes as a common enemy. */
function pickHordeKind(world: GameWorld, spawned: number, roll: number): EnemyKind {
  const kind = pickKind(world, spawned, roll);
  return kind === "sower" || kind === "scarab" ? "common" : kind;
}

/**
 * Picks the kind; the sower, the jellyfish and the scarab only come after the first boss has fallen, and
 * never exceed their maximum.
 */
function pickKind(world: GameWorld, spawned: number, roll: number): EnemyKind {
  const defeated = world.with("clock").first?.clock.defeated ?? 0;
  const kind = rollKind(spawned, roll, defeated);
  if (kind === "jellyfish") {
    const large = [...world.with("jellyfish")].filter(({ jellyfish }) => jellyfish.size === 0).length;
    return large < JELLYFISH.max ? kind : "common";
  }
  if (kind === "scarab") return world.with("scarab").size < SCARAB.max ? kind : "common";
  if (kind !== "sower") return kind;
  const alive = [...world.with("appearance", "chase")].filter((i) => i.appearance === "sower").length;
  return alive < SOWER.max ? kind : "common";
}
