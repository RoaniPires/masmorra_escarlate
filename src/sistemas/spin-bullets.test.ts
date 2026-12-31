import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { spinBulletsSystem } from "./spin-bullets";

test("a whirlwind bullet moves away from the center and turns sideways", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ bullet: true, position: { x: 1, z: 0 }, velocity, spiral: { x: 0, z: 0, outwardSpeed: 4, spinSpeed: 2.5 } });
  spinBulletsSystem(world);
  expect(velocity.x).toBeCloseTo(4);
  expect(velocity.z).toBeCloseTo(2.5);
});

test("far from the center, it spins and moves away at the same pace", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ bullet: true, position: { x: 3, z: 9 }, velocity, spiral: { x: 3, z: 1, outwardSpeed: 4, spinSpeed: 2.5 } });
  spinBulletsSystem(world);
  expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(Math.hypot(4, 2.5));
});
