import { GLACIAL_PULSE } from "../calculo/glacial-pulse";
import { isWithin } from "../calculo/geometry";
import type { Components, Position } from "../componentes/components";
import { hurtEnemy } from "../entidades/damage";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/**
 * The Glacial Pulse blizzard: whoever is inside chills, slower and slower, until frozen, and loses health
 * little by little. Outside, they thaw slowly. The boss only slows down. Runs before moving.
 */
export function chillInBlizzardSystem(world: GameWorld, { dt, random }: Frame): void {
  const [arcanist] = world.with("player", "weapon", "position");
  const blizzard = arcanist?.weapon.pulse ? arcanist : undefined;
  const blizzardRadius = blizzard?.weapon.pulseRadius ?? GLACIAL_PULSE.radius;
  const timeToFreeze = blizzard?.weapon.timeToFreeze ?? GLACIAL_PULSE.timeToFreeze;

  for (const enemy of [...world.with("chase", "position", "radius")]) {
    const inside = blizzard !== undefined && isInBlizzard(blizzard.position, enemy.position, enemy.radius, blizzardRadius);
    const before = enemy.cold?.level ?? 0;
    const level = inside ? Math.min(1, before + dt / timeToFreeze + 1e-9) : Math.max(0, before - dt / GLACIAL_PULSE.thaw);
    // When it starts to thaw it is released at once; only the slowness fades gradually.
    if (before >= 1 && level < 1 && enemy.paralyzed) world.removeComponent(enemy, "paralyzed");
    if (level <= 0) {
      if (enemy.cold) world.removeComponent(enemy, "cold");
      continue;
    }
    if (enemy.cold) enemy.cold.level = level;
    else world.addComponent(enemy, "cold", { level });
    chill(world, enemy, level);
  }

  if (!blizzard) return;
  // Damage comes in chunks, so the hit does not flash on every frame.
  blizzard.weapon.timeLeft -= dt;
  if (blizzard.weapon.timeLeft > 1e-9) return;
  blizzard.weapon.timeLeft += GLACIAL_PULSE.tick;
  const damage = GLACIAL_PULSE.damage * (blizzard.weapon.damage ?? 1) * GLACIAL_PULSE.tick;
  for (const enemy of [...world.with("chase", "position", "radius")]) {
    if (isInBlizzard(blizzard.position, enemy.position, enemy.radius, blizzardRadius)) hurtEnemy(world, enemy, damage, random);
  }
}

function isInBlizzard(center: Position, position: Position, radius: number, blizzardRadius: number): boolean {
  return isWithin(position, center, blizzardRadius + radius);
}

/** Takes speed away according to the cold. Fully chilled, it freezes; the boss only goes down to half speed. */
function chill(world: GameWorld, enemy: Partial<Components>, level: number): void {
  const frozen = level >= 1 && !enemy.boss;
  const remaining = enemy.boss ? 1 - level * GLACIAL_PULSE.bossSlowdown : 1 - level;
  if (enemy.velocity) {
    enemy.velocity.x = frozen ? 0 : enemy.velocity.x * remaining;
    enemy.velocity.z = frozen ? 0 : enemy.velocity.z * remaining;
  }
  if (!frozen) return;
  // Paralysis is renewed while it stays frozen.
  if (enemy.paralyzed) enemy.paralyzed.remaining = Math.max(enemy.paralyzed.remaining, 0.1);
  else world.addComponent(enemy, "paralyzed", { remaining: 0.1 });
}
