import { expect, test } from "vitest";
import { STORM_HEART } from "../formulas/boss";
import { createWorld } from "../world/world";
import { chasePlayerSystem } from "./chase-player";

function enemyVelocity(position: { x: number; z: number }, player?: { x: number; z: number }) {
  const world = createWorld();
  const velocity = { x: 9, z: 9 };
  world.add({ position, velocity, chase: 2, radius: 0.4 });
  if (player) world.add({ player: { speed: 6 }, position: player });
  chasePlayerSystem(world);
  return velocity;
}

test("walks towards the player at its own speed", () => {
  const { x, z } = enemyVelocity({ x: 0, z: 0 }, { x: 3, z: 4 });
  expect(x).toBeCloseTo(1.2);
  expect(z).toBeCloseTo(1.6);
});

test("stops when it touches", () => {
  expect(enemyVelocity({ x: 0, z: 0 }, { x: 0.5, z: 0 })).toEqual({ x: 0, z: 0 });
});

test("without a player, stays still", () => {
  expect(enemyVelocity({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
});

test("everyone gets faster as the run goes on", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ position: { x: 0, z: 0 }, velocity, chase: 2, radius: 0.4 });
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  chasePlayerSystem(world);
  expect(velocity.x).toBeGreaterThan(2);
});

function bossVelocity(distance: number) {
  const world = createWorld();
  const velocity = { x: 9, z: 9 };
  world.add({ position: { x: distance, z: 0 }, velocity, chase: 2, radius: 1.5, boss: { total: 10 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  chasePlayerSystem(world);
  return velocity;
}

test.each([20, 6, 3])("the boss keeps coming (from %d tiles)", (distance) => {
  expect(bossVelocity(distance).x).toBeLessThan(0);
});

test("the boss always walks at its own pace, however long the run", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ spawner: { timeLeft: 1, interval: 1, spawned: 2000 } });
  world.add({ position: { x: 20, z: 0 }, velocity, chase: 1.6, radius: 1.5, boss: { total: 10 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  chasePlayerSystem(world);
  expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(1.6);
});

function circlingVelocity(x: number, z: number) {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ position: { x, z }, velocity, chase: 5, radius: 0.85, orbit: { distance: 7 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  chasePlayerSystem(world);
  return velocity;
}

test("a circling enemy, when far, comes closer to the player", () => {
  expect(circlingVelocity(20, 0).x).toBeLessThan(0);
});

test("a circling enemy, at its distance, keeps walking sideways around the player", () => {
  const { x, z } = circlingVelocity(7, 0);
  expect(Math.hypot(x, z)).toBeCloseTo(5);
  expect(Math.abs(z)).toBeGreaterThan(Math.abs(x) * 2);
});

test("a circling enemy, when too close, moves away", () => {
  expect(circlingVelocity(2, 0).x).toBeGreaterThan(0);
});

test("a paralyzed enemy does not run after the player", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  const enemy = world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 }, velocity: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  chasePlayerSystem(world);
  expect(enemy.velocity).toEqual({ x: 0, z: 0 });
});

test("while the Storm Heart beats, common monsters run faster", () => {
  const world = createWorld();
  const velocity = { x: 0, z: 0 };
  world.add({ position: { x: 0, z: 0 }, velocity, chase: 2, radius: 0.4 });
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const heart = world.add({ stormHeart: { remaining: 5, total: 100, lap: 0 } });
  chasePlayerSystem(world);
  expect(velocity.x).toBeCloseTo(2 * STORM_HEART.haste);
  world.remove(heart);
  chasePlayerSystem(world);
  expect(velocity.x).toBeCloseTo(2);
});
