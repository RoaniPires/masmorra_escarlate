import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { releaseParalyzedSystem } from "./release-paralyzed";

const frame = (dt: number) => ({ dt, input: { x: 0, z: 0 }, random: () => 0 });

test("paralysis wears off over time and, when it ends, the enemy is free", () => {
  const world = createWorld();
  const enemy = world.add({ chase: 2, paralyzed: { remaining: 0.5 } });
  releaseParalyzedSystem(world, frame(0.3));
  expect(enemy.paralyzed?.remaining).toBeCloseTo(0.2);
  releaseParalyzedSystem(world, frame(0.3));
  expect(enemy.paralyzed).toBeUndefined();
});
