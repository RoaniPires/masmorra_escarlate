/**
 * The Glacial Pulse, a card that swaps the arcanist's star for a blizzard around her: whoever is inside
 * chills, slower and slower, until frozen, and loses health little by little. The boss only slows down; it
 * never freezes.
 */
export const GLACIAL_PULSE = {
  /** Tiles from the arcanist's center to the blizzard's edge. */
  radius: 3.5,
  /** Seconds in a row inside the blizzard until frozen. */
  timeToFreeze: 1.2,
  /** Seconds outside the blizzard to thaw completely. */
  thaw: 2,
  /** Health per second the blizzard takes from whoever is inside: one and a half stars per second. */
  damage: 1.5,
  /** How often the damage is dealt, in seconds. */
  tick: 0.5,
  /** Upgrade cards: Bigger Blizzard grows the radius; Biting Cold shortens the time to freeze. */
  biggerFactor: 1.15,
  bitingFactor: 0.85,
  /** The most speed a fully chilled boss loses. */
  bossSlowdown: 0.5,
};
