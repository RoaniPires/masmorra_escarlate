import { expect, test } from "vitest";
import type { Weapon } from "../componentes/components";
import { STORM_HEART } from "./boss";
import { damagePerSecond, weaponPower, STARTING_INTERVAL, hordeInterval, bossPace, bossHealth, stormHeartHealth } from "./power";

const starting: Weapon = { timeLeft: 0, interval: STARTING_INTERVAL, shots: 1 };
const strong: Weapon = { ...starting, shots: 4, damage: 3, interval: STARTING_INTERVAL / 2 };
const monstrous: Weapon = { ...starting, shots: 12, damage: 8, interval: STARTING_INTERVAL / 10 };
const blizzard: Weapon = { ...starting, pulse: true };

/** How many seconds of attack without missing the boss can take. */
const durationOf = (weapon: Weapon, lap = 0) => bossHealth(weapon, lap) / damagePerSecond(weapon);

test("power combines shots, damage and fire rate, and starts at 1", () => {
  expect(weaponPower(starting)).toBeCloseTo(1);
  expect(weaponPower(undefined)).toBeCloseTo(1);
  expect(weaponPower(strong)).toBeCloseTo(24);
});

test("with the blizzard, power is its damage, and fire rate and shots do not count", () => {
  expect(damagePerSecond(blizzard)).toBeCloseTo(1.5);
  expect(damagePerSecond({ ...blizzard, damage: 2, shots: 5, interval: 0.1 })).toBeCloseTo(3);
});

test("the stronger the player, the more health the boss has, but it still falls sooner", () => {
  expect(bossHealth(strong, 0)).toBeGreaterThan(5 * bossHealth(starting, 0));
  expect(durationOf(strong)).toBeLessThan(durationOf(starting));
});

test("not even the strongest player takes the boss down in an instant", () => {
  expect(durationOf(monstrous)).toBeGreaterThanOrEqual(19);
});

test("whoever is weaker than at the start does not fight for longer", () => {
  expect(durationOf(blizzard)).toBeCloseTo(durationOf(starting), 0);
});

test("the boss lasts longer each lap, up to a limit", () => {
  expect(durationOf(starting, 1)).toBeGreaterThan(durationOf(starting, 0));
  expect(durationOf(starting, 40)).toBeLessThanOrEqual(2 * durationOf(starting, 0));
});

test.each([starting, strong, monstrous, blizzard])("there is always time to destroy the Storm Heart (%o)", (weapon) => {
  const seconds = stormHeartHealth(weapon) / damagePerSecond(weapon);
  expect(seconds).toBeGreaterThan(STORM_HEART.duration / 4);
  expect(seconds).toBeLessThanOrEqual(STORM_HEART.duration / 2);
});

test("against a strong player the boss attacks more often, up to a limit; against a weak one, at the normal pace", () => {
  expect(bossPace(starting)).toBeCloseTo(1);
  expect(bossPace(blizzard)).toBe(1);
  expect(bossPace(strong)).toBeLessThan(0.8);
  expect(bossPace(monstrous)).toBeGreaterThanOrEqual(0.6);
});

test("the stronger the player, the more monsters the horde brings, up to a limit", () => {
  expect(hordeInterval(starting)).toBeCloseTo(STORM_HEART.horde.weak);
  expect(hordeInterval(blizzard)).toBeCloseTo(STORM_HEART.horde.weak);
  expect(hordeInterval(strong)).toBeLessThan(STORM_HEART.horde.weak);
  expect(hordeInterval(monstrous)).toBe(STORM_HEART.horde.strong);
});
