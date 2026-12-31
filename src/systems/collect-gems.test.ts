import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { collectGemsSystem } from "./collect-gems";

function setUp(distance: number) {
  const world = createWorld();
  const experience = { level: 1, points: 0, goal: 4 };
  const velocity = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, pickup: { range: 2 }, experience });
  world.add({ gem: true, position: { x: distance, z: 0 }, velocity });
  collectGemsSystem(world);
  return { experience, velocity, gems: world.with("gem").size };
}

test("a gem that touches is collected and becomes experience", () => {
  const { experience, gems } = setUp(0.3);
  expect(gems).toBe(0);
  expect(experience.points).toBe(1);
});

test("a nearby gem comes towards the player", () => {
  const { velocity, gems } = setUp(1.5);
  expect(gems).toBe(1);
  expect(velocity.x).toBeLessThan(0);
});

test("a distant gem stays still", () => {
  const { velocity, experience } = setUp(3);
  expect(velocity.x).toBe(0);
  expect(experience.points).toBe(0);
});

test("announces when it collects", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, pickup: { range: 2 }, experience: { level: 1, points: 0, goal: 4 } });
  world.add({ gem: true, position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } });
  collectGemsSystem(world);
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["gem"]);
});

test("a gem pulled by the Magnet comes from any distance", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ position: { x: 0, z: 0 }, pickup: { range: 2 }, experience: { level: 1, points: 0, goal: 4 } });
  world.add({ gem: true, pulled: true, position: { x: 40, z: 0 }, velocity });
  collectGemsSystem(world);
  expect(velocity.x).toBeLessThan(0);
});
