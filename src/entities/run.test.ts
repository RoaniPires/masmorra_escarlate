import { expect, test } from "vitest";
import { createRun } from "./run";

test("a run starts with full health, no enemies and a score of zero", () => {
  const world = createRun();
  expect(world.with("player", "health").first?.health).toEqual({ remaining: 5, immunity: 0, max: 5 });
  expect(world.with("score").first?.score).toEqual({ kills: 0 });
  expect(world.with("spawner").size).toBe(1);
  expect(world.with("chase").size).toBe(0);
});

test("a run inherits nothing from the previous one", () => {
  const previous = createRun();
  for (const { health } of previous.with("health")) health.remaining = 1;
  for (const { score } of previous.with("score")) score.kills = 99;

  const fresh = createRun();
  expect(fresh.with("health").first?.health.remaining).toBe(5);
  expect(fresh.with("score").first?.score.kills).toBe(0);
});
