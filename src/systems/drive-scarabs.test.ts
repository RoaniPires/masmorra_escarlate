import { expect, test } from "vitest";
import { SCARAB } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { driveScarabsSystem } from "./drive-scarabs";

function setUp(heading: number, player = { x: 0, z: 10 }) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: player });
  const scarab = world.add({ chase: 2, radius: 1.1, position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 }, scarab: { heading } });
  const advance = (dt: number) => driveScarabsSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { scarab, advance };
}

test("walks where it is facing, not straight at the player", () => {
  const { scarab, advance } = setUp(Math.PI / 2);
  advance(0.01);
  expect(scarab.velocity.x).toBeGreaterThan(1.9);
  expect(Math.abs(scarab.velocity.z)).toBeLessThan(0.2);
});

test("turns slowly towards the player", () => {
  const { scarab, advance } = setUp(Math.PI / 2);
  advance(0.5);
  expect(scarab.scarab.heading).toBeCloseTo(Math.PI / 2 - SCARAB.turnSpeed * 0.5);
});

test("already facing the player, stays that way", () => {
  const { scarab, advance } = setUp(0.02);
  advance(0.5);
  expect(scarab.scarab.heading).toBeCloseTo(0);
});

test("touching the player, stops walking", () => {
  const { scarab, advance } = setUp(0, { x: 0, z: 1.2 });
  advance(0.1);
  expect(Math.hypot(scarab.velocity.x, scarab.velocity.z)).toBe(0);
});

test("a paralyzed scarab neither turns nor walks", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const beast = world.add({ scarab: { heading: 0 }, position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 }, chase: 2, radius: 1, paralyzed: { remaining: 0.5 } });
  driveScarabsSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(beast.scarab.heading).toBe(0);
  expect(beast.velocity).toEqual({ x: 0, z: 0 });
});
