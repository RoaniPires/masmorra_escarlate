import { expect, test } from "vitest";
import { SOWER } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { landBlobsSystem } from "./land-blobs";

function setUp(timeLeft: number) {
  const world = createWorld();
  world.add({ blob: { x: 7, z: 0, timeLeft, total: SOWER.flight }, position: { x: 2, z: 1 } });
  const advance = (dt: number) => landBlobsSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { advance, blobs: world.with("blob"), puddles: world.with("puddle", "position"), world };
}

test("in the air, the blob has not done anything yet", () => {
  const { advance, blobs, puddles } = setUp(0.5);
  advance(0.1);
  expect(blobs.size).toBe(1);
  expect(puddles.size).toBe(0);
});

test("on landing, the blob becomes a puddle where it fell", () => {
  const { advance, blobs, puddles, world } = setUp(0.05);
  advance(0.1);
  expect(blobs.size).toBe(0);
  expect(puddles.first?.position).toEqual({ x: 2, z: 1 });
  expect(puddles.first?.puddle.radius).toBe(SOWER.puddle.radius);
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["splash"]);
});

test("the puddle dries up and disappears over time", () => {
  const { advance, puddles } = setUp(0.05);
  advance(0.1);
  for (let i = 0; i < SOWER.puddle.duration * 10 + 2; i++) advance(0.1);
  expect(puddles.size).toBe(0);
});
