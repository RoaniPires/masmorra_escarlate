import { expect, test } from "vitest";
import { KNOCKBACK_SPEED } from "../formulas/boss";
import { SCARAB } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { hurtPlayerSystem } from "./hurt-player";

function setUp(distance: number, remaining = 5) {
  const world = createWorld();
  const health = { remaining, immunity: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health });
  world.add({ chase: 2, radius: 0.4, position: { x: distance, z: 0 } });
  const advance = (dt: number) =>
    hurtPlayerSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { world, health, advance };
}

test("an enemy that touches takes one health", () => {
  const { health, advance } = setUp(0.9);
  advance(0.1);
  expect(health.remaining).toBe(4);
});

test("a distant enemy does not hurt", () => {
  const { health, advance } = setUp(1.5);
  advance(0.1);
  expect(health.remaining).toBe(5);
});

test("after a hit, there is one second without another", () => {
  const { health, advance } = setUp(0.9);
  advance(0.1);
  advance(0.5);
  expect(health.remaining).toBe(4);
  advance(0.5);
  expect(health.remaining).toBe(3);
});

test("surrounded by several, takes one hit at a time", () => {
  const { world, health, advance } = setUp(0.9);
  world.add({ chase: 2, radius: 0.4, position: { x: -0.9, z: 0 } });
  advance(0.1);
  expect(health.remaining).toBe(4);
});

test("with no health, the player leaves the game", () => {
  const { world, advance } = setUp(0.9, 1);
  advance(0.1);
  expect(world.with("player").size).toBe(0);
});

test("announces the pain and the end", () => {
  const events = (remaining: number) => {
    const { world, advance } = setUp(0.9, remaining);
    advance(0.1);
    return [...world.with("event")].map((e) => e.event.kind);
  };
  expect(events(5)).toEqual(["hurt"]);
  expect(events(1).sort()).toEqual(["gameOver", "hurt"]);
});

test("a boss bullet hurts and disappears", () => {
  const { world, health, advance } = setUp(5);
  world.add({ bullet: true, position: { x: 0.4, z: 0 } });
  world.add({ bullet: true, position: { x: 4, z: 0 } });
  advance(0.1);
  expect(health.remaining).toBe(4);
  expect(world.with("bullet").size).toBe(1);
});

function touchBoss(immunity: number) {
  const world = createWorld();
  const health = { remaining: 5, immunity };
  const knockback = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health, knockback });
  world.add({ chase: 2, radius: 1.5, position: { x: 1.5, z: 0 }, boss: { total: 10 } });
  hurtPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return { health, knockback, events: [...world.with("event")].map((e) => e.event.kind) };
}

test("touching the boss throws the player back and hurts", () => {
  const { health, knockback, events } = touchBoss(0);
  expect(knockback.x).toBeCloseTo(-KNOCKBACK_SPEED);
  expect(knockback.z).toBeCloseTo(0);
  expect(health.remaining).toBe(4);
  expect(events).toContain("knockback");
});

test("even while immune, the boss pushes but does not hurt", () => {
  const { health, knockback } = touchBoss(0.5);
  expect(knockback.x).toBeCloseTo(-KNOCKBACK_SPEED);
  expect(health.remaining).toBe(5);
});

function stepOn(distance: number) {
  const world = createWorld();
  const health = { remaining: 5, immunity: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health });
  world.add({ puddle: { radius: 1.3, remaining: 2 }, position: { x: distance, z: 0 } });
  hurtPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return health.remaining;
}

test("stepping on a puddle hurts", () => expect(stepOn(1)).toBe(4));
test("outside the puddle, nothing happens", () => expect(stepOn(2)).toBe(5));

test("touching the jellyfish does not hurt: its danger is the poison", () => {
  const world = createWorld();
  const health = { remaining: 5, immunity: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health });
  world.add({ chase: 2, radius: 0.8, position: { x: 0.5, z: 0 }, jellyfish: { size: 0, strength: 9 } });
  hurtPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(health.remaining).toBe(5);
});

function touchScarab(withShovel: boolean) {
  const world = createWorld();
  const health = { remaining: 5, immunity: 0 };
  const knockback = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health, knockback });
  const scarab = world.add({ chase: 1.8, radius: 1.1, position: { x: 1.5, z: 0 }, scarab: { heading: 0 } });
  if (withShovel) world.addComponent(scarab, "shovel", { remaining: 5, total: 5 });
  hurtPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return { health, knockback };
}

test("a scarab with its shovel pushes away without hurting", () => {
  const { health, knockback } = touchScarab(true);
  expect(health.remaining).toBe(5);
  expect(knockback.x).toBeCloseTo(-SCARAB.knockback);
});

test("without its shovel, the scarab hurts on touch and does not push", () => {
  const { health, knockback } = touchScarab(false);
  expect(health.remaining).toBe(4);
  expect(knockback.x).toBe(0);
});

test("a paralyzed or frozen monster does not hurt on touch", () => {
  const { world, health, advance } = setUp(0.9);
  for (const enemy of [...world.with("chase")]) world.addComponent(enemy, "paralyzed", { remaining: 1 });
  advance(0.1);
  expect(health.remaining).toBe(5);
});

test("a paralyzed boss still hurts whoever touches it", () => {
  const { world, health, advance } = setUp(0.9);
  for (const enemy of [...world.with("chase")]) {
    world.addComponent(enemy, "boss", { total: 9 });
    world.addComponent(enemy, "paralyzed", { remaining: 1 });
  }
  advance(0.1);
  expect(health.remaining).toBe(4);
});
