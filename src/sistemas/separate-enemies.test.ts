import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { separateEnemiesSystem } from "./separate-enemies";

function separate(a: { x: number; z: number }, b: { x: number; z: number }) {
  const world = createWorld();
  world.add({ chase: 2, radius: 0.4, position: a });
  world.add({ chase: 2, radius: 0.4, position: b });
  separateEnemiesSystem(world);
  return Math.hypot(a.x - b.x, a.z - b.z);
}

test("two enemies do not share the same space", () => {
  expect(separate({ x: 0, z: 0 }, { x: 0.5, z: 0 })).toBeCloseTo(0.9);
});

test("separates even those at exactly the same point", () => {
  expect(separate({ x: 1, z: 1 }, { x: 1, z: 1 })).toBeCloseTo(0.9);
});

test("does not move whoever is far away", () => {
  expect(separate({ x: 0, z: 0 }, { x: 5, z: 0 })).toBe(5);
});

test("a solid body does not let the player walk through it", () => {
  const world = createWorld();
  const solidBody = { x: 0.3, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  world.add({ chase: 5, radius: 0.85, position: solidBody, solid: true });
  separateEnemiesSystem(world);
  expect(Math.hypot(solidBody.x, solidBody.z)).toBeGreaterThanOrEqual(0.85 + 0.4);
});
