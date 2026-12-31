import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { beatHeartSystem } from "./beat-heart";

function setUp(remaining: number) {
  const world = createWorld();
  world.add({ position: { x: 3, z: 4 }, radius: 1, chase: 0, health: { remaining: 30, immunity: 0 }, boss: { total: 40 }, stormHeart: { remaining, total: 100, lap: 1 } });
  const advance = (dt: number) => beatHeartSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { world, advance };
}

test("while there is time, the heart only beats", () => {
  const { world, advance } = setUp(5);
  advance(1);
  expect(world.with("stormHeart").size).toBe(1);
  expect(world.with("lord").size).toBe(0);
});

test("if time runs out, the Lord comes back in the heart's place with half of its health", () => {
  const { world, advance } = setUp(0.5);
  advance(1);
  expect(world.with("stormHeart").size).toBe(0);
  const lord = world.with("lord", "health", "position", "boss").first;
  expect(lord?.health.remaining).toBe(50);
  expect(lord?.boss.total).toBe(100);
  expect(lord?.position).toEqual({ x: 3, z: 4 });
  expect([...world.with("event")].map((e) => e.event.kind)).toContain("revive");
});

test("if the heart was the Guardian's, the Guardian comes back, already fighting", () => {
  const world = createWorld();
  world.add({ position: { x: 3, z: 4 }, radius: 1, chase: 0, health: { remaining: 30, immunity: 0 }, boss: { total: 40 }, stormHeart: { remaining: 0.5, total: 100, lap: 2 } });
  beatHeartSystem(world, { dt: 1, input: { x: 0, z: 0 }, random: () => 0.5 });
  expect(world.with("lord").size).toBe(0);
  const guardian = world.with("spit", "health", "boss").first;
  expect(guardian?.health.remaining).toBe(50);
  expect(guardian?.boss.total).toBe(100);
  expect(guardian?.arriving).toBeUndefined();
});
