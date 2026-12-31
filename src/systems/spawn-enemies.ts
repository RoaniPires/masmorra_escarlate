import type { Position } from "../components/components";
import { hordeInterval } from "../formulas/power";
import { FAR_SPAWN_CHANCE, PLAYABLE_LIMIT, SPAWN_FAR, SPAWN_NEAR } from "../formulas/arena";
import { JELLYFISH, DUEL_RUNNER_INTERVAL, SCARAB, SOWER, rollKind, type EnemyKind } from "../formulas/enemies";
import { clamp } from "../formulas/geometry";
import { createEnemy } from "../entities/enemy";
import { playerWeapon } from "../entities/player";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

const MAX_ENEMIES = 120;
const MIN_INTERVAL = 0.15;
/** With each enemy, the wait gets 1.5% shorter. */
const ACCELERATION = 0.985;

/** Spawns enemies around the player, faster and stronger as the run goes on. */
export function spawnEnemiesSystem(world: GameWorld, { dt, random }: Frame): void {
  const player = world.with("player", "position").first?.position ?? { x: 0, z: 0 };
  const spawn = (chooseKind: () => EnemyKind, spawned: number) => {
    if (world.with("chase").size < MAX_ENEMIES) createEnemy(world, pickPlace(random, player), chooseKind(), spawned);
  };

  for (const { spawner } of world.with("spawner")) {
    spawner.timeLeft -= dt;
    if (spawner.timeLeft > 0) continue;

    // While the Storm Heart beats a horde comes, without shooters and without the scarab.
    if (world.with("stormHeart").size > 0) {
      const interval = hordeInterval(playerWeapon(world));
      // A slow frame may fit more than one.
      while (spawner.timeLeft <= 0) {
        spawner.timeLeft += interval;
        spawn(() => pickHordeKind(world, spawner.spawned, random()), spawner.spawned);
      }
      continue;
    }
    // During a boss fight the enemies already there stay and only runners spawn, at a fixed pace. The
    // difficulty is frozen until the boss falls.
    if (world.with("boss").size > 0) {
      spawner.timeLeft = DUEL_RUNNER_INTERVAL;
      spawn(() => "runner", spawner.spawned);
      continue;
    }

    spawner.interval = Math.max(MIN_INTERVAL, spawner.interval * ACCELERATION);
    spawner.timeLeft = spawner.interval;
    spawn(() => pickKind(world, spawner.spawned, random()), spawner.spawned);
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
  return { x: clamp(place.x, -PLAYABLE_LIMIT, PLAYABLE_LIMIT), z: clamp(place.z, -PLAYABLE_LIMIT, PLAYABLE_LIMIT) };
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
  const alive = [...world.with("appearance", "chase")].filter(({ appearance }) => appearance === "sower").length;
  return alive < SOWER.max ? kind : "common";
}
