import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { collectHeartsSystem } from "./collect-hearts";

function setUp(distance: number, remaining: number) {
  const world = createWorld();
  const health = { remaining, immunity: 0, max: 5 };
  const velocity = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, pickup: { range: 2 }, health });
  world.add({ heart: true, position: { x: distance, z: 0 }, velocity });
  collectHeartsSystem(world);
  const events = [...world.with("event")].map((e) => e.event.kind);
  return { health, velocity, hearts: world.with("heart").size, events };
}

test("a heart that touches is picked up and restores 1 health", () => {
  const { health, hearts, events } = setUp(0.3, 3);
  expect(hearts).toBe(0);
  expect(health.remaining).toBe(4);
  expect(events).toEqual(["heal"]);
});

test("health does not go past the maximum", () => {
  const { health, hearts } = setUp(0.3, 5);
  expect(hearts).toBe(0);
  expect(health.remaining).toBe(5);
});

test("a nearby heart comes towards the player", () => {
  const { velocity, hearts } = setUp(1.5, 3);
  expect(hearts).toBe(1);
  expect(velocity.x).toBeLessThan(0);
});
