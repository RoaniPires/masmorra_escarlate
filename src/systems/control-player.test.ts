import { expect, test } from "vitest";
import { KNOCKBACK_DAMPING } from "../formulas/boss";
import { createWorld } from "../world/world";
import { controlPlayerSystem } from "./control-player";

function velocityWith(x: number, z: number) {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, velocity });
  controlPlayerSystem(world, { dt: 0.1, input: { x, z }, random: () => 0 });
  return velocity;
}

test("pressing right walks right", () => {
  expect(velocityWith(1, 0)).toEqual({ x: 6, z: 0 });
});

test("without a key, stops", () => {
  expect(velocityWith(0, 0)).toEqual({ x: 0, z: 0 });
});

test("walking diagonally is not faster", () => {
  const { x, z } = velocityWith(1, 1);
  expect(Math.hypot(x, z)).toBeCloseTo(6);
});

test("does not control whoever is not the player", () => {
  const world = createWorld();
  const velocity = { x: 2, z: 0 };
  world.add({ velocity });
  controlPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 1 }, random: () => 0 });
  expect(velocity).toEqual({ x: 2, z: 0 });
});

test("the knockback adds to walking and fades away", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  const knockback = { x: 10, z: 0 };
  world.add({ player: { speed: 6 }, velocity, knockback });
  controlPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 1 }, random: () => 0 });
  expect(velocity).toEqual({ x: 10, z: 6 });
  expect(knockback.x).toBeCloseTo(10 * (1 - 0.1 * KNOCKBACK_DAMPING));
});
