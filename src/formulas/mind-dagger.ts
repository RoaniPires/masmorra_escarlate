/**
 * The Mind Dagger, a card that swaps the arcanist's star for daggers: slower, but they bounce to another
 * enemy and paralyze whoever survives them. On bosses, paralysis only lands on a natural 20 on a d20.
 */
export const MIND_DAGGER = {
  /** Tiles per second. */
  speed: 10,
  /** How many times it bounces, not counting Ricochet cards. */
  bounces: 1,
  /** Seconds of paralysis. */
  paralysis: 0.8,
  /** Chance of paralyzing a boss on each hit: only the 20 on a d20. */
  bossChance: 1 / 20,
};
