import { distanceBetween } from "../calculo/geometry";
import { MIND_DAGGER } from "../calculo/mind-dagger";
import type { Components, Position } from "../componentes/components";
import { createShot } from "../entidades/shot";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** How many tiles the weapon reaches. */
const RANGE = 9;
const SHOT_SPEED = 16;
/** Angle between two shots that leave for the same enemy, in radians: they curve towards it. */
const SPREAD = 0.75;
/** The widest the whole fan opens for a single enemy, in radians. */
const MAX_FAN = 2.4;
/** Several shots start on a ring around the arcanist, at this distance from her, and not all at the same point. */
const RING_RADIUS = 0.9;
/**
 * The smallest angle between two neighboring shots on the ring; with too many shots for that, they share
 * it equally.
 */
const MIN_GAP = 0.4;

/**
 * Shoots the enemies nearest to whoever has a weapon: each shot at a different enemy, from nearest to
 * farthest; leftover shots start again from the nearest. With the Storm Heart within reach, half of the
 * shots go to it, otherwise the horde would take them all.
 */
export function shootSystem(world: GameWorld, { dt }: Frame): void {
  for (const { weapon, position } of world.with("weapon", "position")) {
    // With the Glacial Pulse, the blizzard does the attacking.
    if (weapon.pulse) continue;
    weapon.timeLeft = Math.max(0, weapon.timeLeft - dt);
    if (weapon.timeLeft > 0) continue;

    const targets = pickTargets(nearestEnemies(world, position), weapon.shots);
    if (targets.length === 0) continue;

    const bounces = (weapon.bounces ?? 0) + (weapon.dagger ? MIND_DAGGER.bounces : 0);
    const speed = weapon.dagger ? MIND_DAGGER.speed : SHOT_SPEED;
    const launches = aimShots(position, targets, weapon.shots);
    for (const { target, distance, angle } of launches) {
      // An enemy already touching her must not end up inside the ring.
      const radius = weapon.shots === 1 ? 0 : Math.min(RING_RADIUS, distance / 2);
      const x = Math.cos(angle);
      const z = Math.sin(angle);
      createShot(
        world,
        { x: position.x + x * radius, z: position.z + z * radius },
        { x: x * speed, z: z * speed },
        { dagger: weapon.dagger, target, damage: weapon.damage, bounces },
      );
    }
    announce(world, { kind: "shot" }, position);
    weapon.timeLeft = weapon.interval;
  }
}

interface Launch {
  readonly target: Partial<Components> | undefined;
  /** From the shooter to the target, in tiles. */
  readonly distance: number;
  angle: number;
}

/** The angle at which each shot leaves, so that no two leave on top of each other. */
function aimShots(position: Position, targets: readonly Partial<Components>[], shots: number): Launch[] {
  const launches: Launch[] = [];
  for (let i = 0; i < shots; i++) {
    const target = targets[i % targets.length];
    const destination = target?.position ?? position;
    const aim = Math.atan2(destination.z - position.z, destination.x - position.x);
    // Shots at the same enemy leave spread around it (with 3, offsets -1, 0 and 1) and close in on it.
    const onSameTarget = Math.ceil((shots - (i % targets.length)) / targets.length);
    const order = Math.floor(i / targets.length);
    const spread = Math.min(SPREAD, MAX_FAN / Math.max(1, onSameTarget - 1));
    launches.push({ target, distance: distanceBetween(destination, position), angle: aim + (order - (onSameTarget - 1) / 2) * spread });
  }
  spreadOut(launches);
  return launches;
}

/** One target per shot, from nearest to farthest; the Storm Heart takes every other one. */
function pickTargets(near: Partial<Components>[], shots: number): Partial<Components>[] {
  const heart = near.find((enemy) => enemy.stormHeart);
  const others = near.filter((enemy) => enemy !== heart);
  if (!heart || others.length === 0) return near.slice(0, shots);
  return Array.from({ length: shots }, (_, i) => (i % 2 === 0 ? heart : others[((i - 1) / 2) % others.length] ?? heart));
}

/**
 * Pushes neighboring angles on the ring until no shot leaves on top of another, moving each as little as
 * possible.
 */
function spreadOut(launches: Launch[]): void {
  if (launches.length < 2) return;
  const fullTurn = Math.PI * 2;
  for (const launch of launches) launch.angle = ((launch.angle % fullTurn) + fullTurn) % fullTurn;
  if (launches.length * MIN_GAP > fullTurn * 0.8) {
    // The ring is full: each one gets an equal slice, in the same order.
    launches.sort((a, b) => a.angle - b.angle);
    const start = launches[0]?.angle ?? 0;
    launches.forEach((launch, i) => (launch.angle = start + (i / launches.length) * fullTurn));
    return;
  }
  for (let pass = 0; pass < 40; pass++) {
    launches.sort((a, b) => a.angle - b.angle);
    let moved = false;
    launches.forEach((launch, i) => {
      const next = launches[(i + 1) % launches.length];
      if (!next) return;
      const missing = MIN_GAP - (next.angle + (i + 1 === launches.length ? fullTurn : 0) - launch.angle);
      if (missing < 1e-3) return;
      launch.angle -= missing / 2;
      next.angle += missing / 2;
      moved = true;
    });
    if (!moved) return;
  }
}

/** The enemies within reach, from nearest to farthest. */
function nearestEnemies(world: GameWorld, origin: Position): Partial<Components>[] {
  const near: { enemy: Partial<Components>; distance: number }[] = [];
  for (const enemy of world.with("chase", "position")) {
    const distance = distanceBetween(enemy.position, origin);
    if (distance <= RANGE) near.push({ enemy, distance });
  }
  return near.sort((a, b) => a.distance - b.distance).map(({ enemy }) => enemy);
}
