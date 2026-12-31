import { toughness } from "./difficulty";

export type EnemyKind = "common" | "runner" | "brute" | "sower" | "jellyfish" | "scarab";

export interface EnemyStats {
  /** Tiles per second. */
  speed: number;
  /** From the center to the edge, in tiles. */
  radius: number;
  /** How many gems it leaves when it dies. */
  reward: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  common: { speed: 2.5, radius: 0.4, reward: 1 },
  runner: { speed: 3.6, radius: 0.28, reward: 1 },
  brute: { speed: 1.4, radius: 0.75, reward: 3 },
  sower: { speed: 5, radius: 0.85, reward: 4 },
  jellyfish: { speed: 1.8, radius: 0.8, reward: 2 },
  scarab: { speed: 1.8, radius: 1.1, reward: 6 },
};

/** After how many enemies each kind starts to appear, and with what chance. */
const RUNNER = { after: 15, chance: 0.2 };
const BRUTE = { after: 40, chance: 0.12 };

/**
 * The Sower: only after the first boss has fallen. It circles the player and spits blobs that fall where
 * the player is going to be and leave puddles that hurt.
 */
export const SOWER = {
  /** The fraction of enemies that are sowers. */
  chance: 0.08,
  /** How many can be alive at the same time. */
  max: 3,
  /** How many tiles from the player it circles. */
  distance: 7,
  /** Seconds between one blob and the next. */
  interval: 1,
  /** Seconds the blob takes to fall. */
  flight: 0.6,
  /** The puddle: radius in tiles and how many seconds it lasts. */
  puddle: { radius: 1.3, duration: 4 },
};

/**
 * The Crimson Jellyfish: only after the first boss has fallen. It floats to the player and poisons whoever
 * stays near it; touching it does not hurt. When it dies it splits into two smaller ones, down to the
 * third size.
 */
export const JELLYFISH = {
  /** The fraction of enemies that are jellyfish. */
  chance: 0.06,
  /** How many large ones can be alive at the same time. */
  max: 2,
  /** From largest to smallest: body size and tiles per second. */
  sizes: [
    { scale: 1, speed: 1.8 },
    { scale: 0.62, speed: 2.8 },
    { scale: 0.38, speed: 4.2 },
  ],
  /** How many tiles the poison reaches for the largest; smaller ones reach less, in the same proportion. */
  range: 2.2,
  /** Seconds the split takes, and how many tiles, for the largest, each daughter is born away from the mother. */
  mitosis: 0.8,
  daughterOffset: 0.95,
  /**
   * The poison, in seconds near it: the heart blinks, loses half and is gone. Away for "clearAfter", it
   * wears off.
   */
  poison: { blink: 1, half: 2, strike: 3, clearAfter: 1.2 },
};

/** The jellyfish's size: 0 is the largest. */
export function jellyfishShape(size: number) {
  const { sizes } = JELLYFISH;
  return sizes[Math.min(sizes.length - 1, Math.max(0, size))] ?? { scale: 1, speed: 1.8 };
}

/** The smallest one no longer splits. */
export const SMALLEST_SIZE = 2;

/**
 * The Crimson Scarab: only after the first boss has fallen. It does not hurt: it pushes the player,
 * preferably onto the others. The shovel in front of its head sends back shots that come from the front,
 * deflected; once it breaks, the scarab slows down and starts hurting on touch.
 */
export const SCARAB = {
  /** The fraction of enemies that are scarabs. */
  chance: 0.05,
  /** How many can be alive at the same time. */
  max: 2,
  /** How much it turns per second, in radians: slowly, so the player can get around it. */
  turnSpeed: 1.6,
  /** The knockback, in tiles per second. */
  knockback: 12,
  /** The shovel can take this many times the toughness of a common enemy. */
  shovel: 4,
  /** Speed once the shovel is broken. */
  brokenSpeed: 1,
  /** How far, in radians, a returned shot strays from the perfect mirror. */
  deflection: 0.52,
};

/** Chance of a dead monster leaving a heart instead of gems, if the player is missing health. */
export const HEART_CHANCE = 0.03;

/** Seconds of play between one heart and the next: they never drop in a row. */
export const HEART_COOLDOWN = 20;

/** During a boss fight, seconds between one runner and the next. */
export const DUEL_RUNNER_INTERVAL = 0.6;

/** Picks the kind of the next enemy. The roll goes from 0 to 1; "defeated" is how many bosses have fallen. */
export function rollKind(spawned: number, roll: number, defeated = 0): EnemyKind {
  // The sower takes the end of the roll, so the others keep their chances.
  if (defeated >= 1 && roll >= 1 - SOWER.chance) return "sower";
  // The jellyfish comes right before the sower, also at the end of the roll.
  if (defeated >= 1 && roll >= 1 - SOWER.chance - JELLYFISH.chance) return "jellyfish";
  if (defeated >= 1 && roll >= 1 - SOWER.chance - JELLYFISH.chance - SCARAB.chance) return "scarab";
  if (spawned >= BRUTE.after && roll < BRUTE.chance) return "brute";
  if (spawned >= RUNNER.after && roll < BRUTE.chance + RUNNER.chance) return "runner";
  return "common";
}

/** How many shots the enemy can take. */
export function toughnessOf(kind: EnemyKind, spawned: number): number {
  if (kind === "runner") return 1;
  const normal = toughness(spawned);
  if (kind === "sower") return normal * 4;
  if (kind === "jellyfish") return normal * 3;
  if (kind === "scarab") return normal * 6;
  return kind === "brute" ? 2 + normal * 2 : normal;
}
