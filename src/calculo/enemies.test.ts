import { expect, test } from "vitest";
import { JELLYFISH, SCARAB, ENEMY_STATS, toughnessOf, SOWER, rollKind, jellyfishShape } from "./enemies";

test("at first only common enemies come", () => {
  expect([0, 0.2, 0.5, 0.99].map((s) => rollKind(0, s))).toEqual(["common", "common", "common", "common"]);
});

test("then the runner appears, and only later the brute", () => {
  const kinds = (spawned: number) => new Set([0, 0.2, 0.5, 0.99].map((s) => rollKind(spawned, s)));
  expect(kinds(20)).toEqual(new Set(["common", "runner"]));
  expect(kinds(60)).toEqual(new Set(["common", "runner", "brute"]));
});

test("the runner is the fastest and the brute the slowest", () => {
  expect(ENEMY_STATS.runner.speed).toBeGreaterThan(ENEMY_STATS.common.speed);
  expect(ENEMY_STATS.brute.speed).toBeLessThan(ENEMY_STATS.common.speed);
});

test("the brute can take more, and the runner always dies to one shot", () => {
  expect(toughnessOf("brute", 0)).toBeGreaterThan(toughnessOf("common", 0));
  expect(toughnessOf("runner", 1000)).toBe(1);
  expect(toughnessOf("brute", 1000)).toBeGreaterThan(toughnessOf("brute", 0));
});

test("before the first boss falls, the sower never appears", () => {
  expect([0, 0.5, 0.95, 0.999].map((s) => rollKind(500, s, 0))).not.toContain("sower");
});

test("after the first boss falls, the sower appears, rarely", () => {
  expect(rollKind(500, 1 - SOWER.chance / 2, 1)).toBe("sower");
  expect(rollKind(500, 0.5, 1)).not.toBe("sower");
});

test("the sower is fast and can take much more than a common enemy", () => {
  expect(ENEMY_STATS.sower.speed).toBeGreaterThan(ENEMY_STATS.runner.speed);
  expect(toughnessOf("sower", 0)).toBeGreaterThanOrEqual(4 * toughnessOf("common", 0));
});

test("after the first boss falls, the jellyfish appears, rarely", () => {
  const roll = 1 - SOWER.chance - JELLYFISH.chance / 2;
  expect(rollKind(500, roll, 1)).toBe("jellyfish");
  expect(rollKind(500, roll, 0)).not.toBe("jellyfish");
  expect(rollKind(500, 0.5, 1)).not.toBe("jellyfish");
});

test("each split makes the jellyfish smaller and faster", () => {
  expect(jellyfishShape(1).scale).toBeLessThan(jellyfishShape(0).scale);
  expect(jellyfishShape(2).speed).toBeGreaterThan(jellyfishShape(1).speed);
});

test("the jellyfish can take much more than a common enemy", () => {
  expect(toughnessOf("jellyfish", 0)).toBeGreaterThanOrEqual(3 * toughnessOf("common", 0));
});

test("after the first boss falls, the scarab appears, rarely", () => {
  const roll = 1 - SOWER.chance - JELLYFISH.chance - SCARAB.chance / 2;
  expect(rollKind(500, roll, 1)).toBe("scarab");
  expect(rollKind(500, roll, 0)).not.toBe("scarab");
});

test("the scarab can take a lot more than a common enemy", () => {
  expect(toughnessOf("scarab", 0)).toBeGreaterThanOrEqual(6 * toughnessOf("common", 0));
});
