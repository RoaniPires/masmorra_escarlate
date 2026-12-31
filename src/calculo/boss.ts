import type { Attack } from "../componentes/components";

/** How long the boss's arrival lasts, in seconds. */
export const ARRIVAL_SECONDS = 5.6;

/** Seconds until the first boss, and between one falling and the next one arriving. */
export const BOSS_DELAY = 120;

/** Speed, in tiles per second, at which the boss throws back whoever touches it. */
export const KNOCKBACK_SPEED = 14;

/** How much of the knockback fades per second: with 6 it lasts about 0.4 s and carries the player about 2 tiles. */
export const KNOCKBACK_DAMPING = 6;

/** The whirlwind: arms of bullets that come out little by little, spinning, and move away curving sideways. */
export const WHIRLWIND = { arms: 3, volleys: 12, interval: 0.1, step: 0.35, outwardSpeed: 4, spinSpeed: 2.5 };

/** The attacks of each boss lap (0 is the first), taking turns. */
export function attacksOfLap(lap: number): readonly Attack[] {
  return lap >= 1 ? ["wheel", "whirlwind"] : ["wheel"];
}

/**
 * Seconds between one attack and the next: 15% less each lap, and even less against a strong player
 * (pace), never below 1.2.
 */
export function spitInterval(lap: number, pace = 1): number {
  return Math.max(1.2, 2.2 * 0.85 ** lap * pace);
}

/**
 * The Lord of the Instant, the second boss: comes on odd laps, alternating with the Guardian. It strikes
 * with its scythes in a cone ahead, and an echo repeats the same strike, from the same place, a moment
 * later.
 */
export const LORD = {
  /** The slash: range in tiles, half of the cone's angle in radians and how long it takes to come down. */
  slash: { range: 4, halfAngle: 0.9, windup: 0.45 },
  /** Seconds between the strike and its echo. */
  echoDelay: 1,
};

/**
 * The Storm Heart: takes the place of every fallen boss. If it is not destroyed in time, the boss comes
 * back. While it beats, it calls a horde and makes common monsters faster and tougher.
 */
export const STORM_HEART = {
  /** How many seconds it gives the player and how much it can take, as a fraction of the boss's health. */
  duration: 20,
  healthFraction: 0.4,
  /**
   * Seconds between one horde monster and the next: against the starting weapon and, at most, against the
   * strongest.
   */
  horde: { weak: 0.12, strong: 0.04 },
  /** How many times faster and tougher common monsters become. */
  haste: 1.3,
  armor: 1.5,
};

/** Tells whether the boss with this index (0 is the first) is the Lord. */
export function isLordTurn(spawned: number): boolean {
  return spawned % 2 === 1;
}

/**
 * Seconds between one Lord strike and the next: 12% less each lap, and even less against a strong player
 * (pace), never below 1.4.
 */
export function strikeInterval(lap: number, pace = 1): number {
  return Math.max(1.4, 2.6 * 0.88 ** lap * pace);
}
