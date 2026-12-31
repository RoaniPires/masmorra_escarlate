import { expect, test } from "vitest";
import { SOWER } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { sowSystem } from "./sow";

function setUp(timeLeft: number) {
  const world = createWorld();
  const sows = { timeLeft, interval: SOWER.interval };
  world.add({ seeding: sows, position: { x: 7, z: 0 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, velocity: { x: 5, z: 0 } });
  const advance = (dt: number) => sowSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { seeding: sows, advance, blobs: world.with("blob", "position"), world };
}

test("does not spit before its time", () => {
  const { advance, blobs } = setUp(0.5);
  advance(0.1);
  expect(blobs.size).toBe(0);
});

test("when its time comes, spits a blob that lands where the player will be", () => {
  const { advance, blobs, world } = setUp(0.05);
  advance(0.1);
  expect(blobs.size).toBe(1);
  expect(blobs.first?.position.x).toBeCloseTo(5 * SOWER.flight);
  expect(blobs.first?.position.z).toBeCloseTo(0);
  expect(blobs.first?.blob).toMatchObject({ x: 7, z: 0, total: SOWER.flight });
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["seed"]);
});

test("spits once per interval", () => {
  const { advance, blobs } = setUp(0.05);
  for (let i = 0; i < 30; i++) advance(0.1);
  expect(blobs.size).toBe(3);
});

test("a paralyzed sower does not spit blobs, and the timer waits", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const sower = world.add({ seeding: { timeLeft: 0.05, interval: 2 }, position: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  sowSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("blob").size).toBe(0);
  expect(sower.seeding.timeLeft).toBe(0.05);
});
