import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { finishArrivalSystem } from "./finish-arrival";

test("when the arrival time ends, the game moves again", () => {
  const world = createWorld();
  world.add({ boss: { total: 10 }, arriving: { timeLeft: 1 } });
  const advance = (dt: number) => finishArrivalSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  advance(0.6);
  expect(world.with("arriving").size).toBe(1);
  advance(0.6);
  expect(world.with("arriving").size).toBe(0);
  expect(world.with("boss").size).toBe(1);
});
