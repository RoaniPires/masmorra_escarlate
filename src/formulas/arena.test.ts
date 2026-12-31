import { expect, test } from "vitest";
import { BOSS_LIMIT, PLAYABLE_LIMIT, ARENA_HALF_SIZE } from "./arena";

test("the arena is 96 tiles wide", () => {
  expect(ARENA_HALF_SIZE * 2).toBe(96);
});

test("the player stops half a tile before the wall, and the boss appears well away from it", () => {
  expect(PLAYABLE_LIMIT).toBe(ARENA_HALF_SIZE - 0.5);
  expect(BOSS_LIMIT).toBeLessThan(PLAYABLE_LIMIT - 4);
});
