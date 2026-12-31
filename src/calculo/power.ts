import type { Weapon } from "../componentes/components";
import { STORM_HEART } from "./boss";
import { GLACIAL_PULSE } from "./glacial-pulse";

/** Seconds between one shot and the next at the start of a run. */
export const STARTING_INTERVAL = 0.33;

/**
 * The tuning of the bosses, separate from that of common monsters: their health is measured in seconds of
 * the player's attack without missing. That keeps the fight dangerous for the strong and short for the
 * weak.
 */
const DUEL = {
  /** How long the first boss lasts against the starting weapon. */
  seconds: 50,
  /** How much longer it lasts each lap, and the maximum. */
  perLap: 0.12,
  maxLapFactor: 1.6,
  /** The part of the power the boss does not follow: it is what makes a good card worth taking. */
  advantage: 0.15,
  /** However strong the player is, the fight never shrinks below this fraction. */
  minFactor: 0.4,
  /** Each time the power doubles, the boss waits this fraction less between attacks. */
  paceStep: 0.08,
  minPace: 0.6,
};

/** How much health the weapon takes from a single enemy per second without missing. */
export function damagePerSecond(weapon: Weapon | undefined): number {
  if (!weapon) return 1 / STARTING_INTERVAL;
  const damage = weapon.damage ?? 1;
  return weapon.pulse ? GLACIAL_PULSE.damage * damage : (weapon.shots * damage) / weapon.interval;
}

/** How many starting weapons the player's current weapon is worth. */
export function weaponPower(weapon: Weapon | undefined): number {
  return damagePerSecond(weapon) * STARTING_INTERVAL;
}

/** The health the boss arrives with, given the player's weapon and the lap (0 is the first boss). */
export function bossHealth(weapon: Weapon | undefined, lap: number): number {
  const shortening = Math.max(DUEL.minFactor, Math.max(1, weaponPower(weapon)) ** -DUEL.advantage);
  const lengthening = Math.min(DUEL.maxLapFactor, 1 + DUEL.perLap * lap);
  return Math.round(damagePerSecond(weapon) * DUEL.seconds * shortening * lengthening);
}

/** The most the Storm Heart can take: a third of its time, because the horde absorbs a good part of the shots. */
export function stormHeartHealth(weapon: Weapon | undefined): number {
  return Math.floor((damagePerSecond(weapon) * STORM_HEART.duration) / 3);
}

/**
 * Seconds between one monster of the Storm Heart's horde and the next: the stronger the player, the more
 * monsters.
 */
export function hordeInterval(weapon: Weapon | undefined): number {
  return Math.max(STORM_HEART.horde.strong, STORM_HEART.horde.weak / Math.max(1, weaponPower(weapon)) ** 0.35);
}

/** What the wait between the boss's attacks is multiplied by: 1 at the start, less against the strong. */
export function bossPace(weapon: Weapon | undefined): number {
  return Math.max(DUEL.minPace, 1 - DUEL.paceStep * Math.log2(Math.max(1, weaponPower(weapon))));
}
