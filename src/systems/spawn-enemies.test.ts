import { expect, test } from "vitest";
import { PLAYABLE_LIMIT, SPAWN_FAR, SPAWN_NEAR } from "../formulas/arena";
import { STORM_HEART } from "../formulas/boss";
import { JELLYFISH, DUEL_RUNNER_INTERVAL, SCARAB, SOWER } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { spawnEnemiesSystem } from "./spawn-enemies";

function setUp(timeLeft: number, player = { x: 0, z: 0 }) {
  const world = createWorld();
  const spawner = { timeLeft, interval: 1, spawned: 0 };
  world.add({ spawner });
  world.add({ player: { speed: 6 }, position: player });
  const advance = (dt: number, roll = 0.5) =>
    spawnEnemiesSystem(world, { dt, input: { x: 0, z: 0 }, random: () => roll });
  return { spawner, advance, enemies: world.with("chase", "position") };
}

test("nobody spawns before its time", () => {
  const { advance, enemies } = setUp(1);
  advance(0.5);
  expect(enemies.size).toBe(0);
});

test("one spawns at the right time", () => {
  const { advance, enemies } = setUp(1);
  advance(0.5);
  advance(0.5);
  expect(enemies.size).toBe(1);
});

function distance(enemies: ReturnType<typeof setUp>["enemies"], player = { x: 0, z: 0 }) {
  const [enemy] = enemies;
  const { x, z } = enemy?.position ?? player;
  return Math.hypot(x - player.x, z - player.z);
}

test.each([0.3, 0.5, 0.99])("most spawn near, just out of sight (roll %d)", (roll) => {
  const { advance, enemies } = setUp(0);
  advance(0.1, roll);
  expect(distance(enemies)).toBeGreaterThanOrEqual(SPAWN_NEAR.from);
  expect(distance(enemies)).toBeLessThanOrEqual(SPAWN_NEAR.to);
});

test.each([0, 0.15, 0.29])("some spawn far away (roll %d)", (roll) => {
  const { advance, enemies } = setUp(0);
  advance(0.1, roll);
  expect(distance(enemies)).toBeGreaterThanOrEqual(SPAWN_FAR.from);
  expect(distance(enemies)).toBeLessThanOrEqual(SPAWN_FAR.to);
});

test.each([0, 0.3, 0.6, 0.99])("with the player in a corner, they spawn inside the arena and out of sight (roll %d)", (roll) => {
  const corner = { x: PLAYABLE_LIMIT, z: PLAYABLE_LIMIT };
  const { advance, enemies } = setUp(0, corner);
  advance(0.1, roll);
  const [enemy] = enemies;
  const { x, z } = enemy?.position ?? corner;
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(PLAYABLE_LIMIT);
  expect(distance(enemies, corner)).toBeGreaterThanOrEqual(SPAWN_NEAR.from);
});

test("they spawn faster and faster, down to a minimum", () => {
  const { spawner, advance } = setUp(0);
  advance(0.1);
  expect(spawner.interval).toBeLessThan(1);
  for (let i = 0; i < 500; i++) advance(1);
  expect(spawner.interval).toBe(0.15);
});

test("they stop spawning with the arena full", () => {
  const { advance, enemies } = setUp(0);
  for (let i = 0; i < 500; i++) advance(1);
  expect(enemies.size).toBe(120);
});

test("whoever spawns later is tougher", () => {
  const { spawner, advance, enemies } = setUp(0);
  advance(1);
  spawner.spawned = 500;
  advance(1);
  const [first, second] = [...enemies].map((i) => i.health?.remaining ?? 0).sort((a, b) => a - b);
  expect(second).toBeGreaterThan(first ?? 0);
});

test("the difficulty rises even with the arena full", () => {
  const { spawner, advance } = setUp(0);
  for (let i = 0; i < 200; i++) advance(1);
  expect(spawner.spawned).toBe(200);
});

test("late in the run the brute also spawns", () => {
  const { spawner, advance, enemies } = setUp(0);
  spawner.spawned = 60;
  advance(1, 0);
  expect(enemies.first?.appearance).toBe("brute");
});

function duel() {
  const world = createWorld();
  const spawner = { timeLeft: 0, interval: 1, spawned: 100 };
  world.add({ spawner });
  world.add({ boss: { total: 10 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  const advance = (dt: number) => spawnEnemiesSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { spawner, advance, enemies: world.with("chase", "appearance") };
}

test("with the boss in the arena, only runners spawn", () => {
  const { advance, enemies } = duel();
  for (let i = 0; i < 30; i++) advance(0.1);
  expect(enemies.size).toBeGreaterThan(0);
  expect([...enemies].every((i) => i.appearance === "runner")).toBe(true);
});

test("with the boss in the arena, runners spawn at the duel's pace", () => {
  const { advance, enemies } = duel();
  for (let i = 0; i < 60; i++) advance(0.1);
  const expected = 6 / DUEL_RUNNER_INTERVAL;
  expect(enemies.size).toBeGreaterThanOrEqual(expected - 1);
  expect(enemies.size).toBeLessThanOrEqual(expected + 1);
});

test("during the duel, the difficulty does not rise", () => {
  const { spawner, advance } = duel();
  for (let i = 0; i < 60; i++) advance(0.1);
  expect(spawner.interval).toBe(1);
  expect(spawner.spawned).toBe(100);
});

function afterBoss(livingSowers: number) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 1, defeated: 1, nextBossAt: 400 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  for (let i = 0; i < livingSowers; i++) world.add({ chase: 5, radius: 0.85, position: { x: 30, z: i }, appearance: "sower" });
  spawnEnemiesSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 1 - SOWER.chance / 2 });
  return [...world.with("chase", "appearance")].filter((i) => i.appearance === "sower").length;
}

test("after the boss falls, sowers spawn", () => {
  expect(afterBoss(0)).toBe(1);
});

test("there are never more living sowers than the maximum", () => {
  expect(afterBoss(SOWER.max)).toBe(SOWER.max);
});

function jellyfishAfterBoss(large: number) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 1, defeated: 1, nextBossAt: 400 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  for (let i = 0; i < large; i++) world.add({ chase: 2, radius: 0.8, position: { x: 30, z: i }, jellyfish: { size: 0, strength: 9 } });
  spawnEnemiesSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 1 - SOWER.chance - JELLYFISH.chance / 2 });
  return world.with("jellyfish").size;
}

test("after the boss falls, jellyfish spawn", () => {
  expect(jellyfishAfterBoss(0)).toBe(1);
});

test("there are never more large jellyfish than the maximum", () => {
  expect(jellyfishAfterBoss(JELLYFISH.max)).toBe(JELLYFISH.max);
});

function scarabsAfterBoss(alive: number) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 1, defeated: 1, nextBossAt: 400 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  for (let i = 0; i < alive; i++) world.add({ chase: 2, radius: 1.1, position: { x: 30, z: i }, scarab: { heading: 0 } });
  spawnEnemiesSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 1 - SOWER.chance - JELLYFISH.chance - SCARAB.chance / 2 });
  return world.with("scarab").size;
}

test("after the boss falls, scarabs spawn", () => {
  expect(scarabsAfterBoss(0)).toBe(1);
});

test("there are never more scarabs than the maximum", () => {
  expect(scarabsAfterBoss(SCARAB.max)).toBe(SCARAB.max);
});

function horde(roll: number, dt = 0.05) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 2, defeated: 1, nextBossAt: Infinity } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  world.add({ boss: { total: 40 }, stormHeart: { remaining: 20, total: 100, lap: 1 } });
  for (let t = 0; t < 5; t += dt) spawnEnemiesSystem(world, { dt, input: { x: 0, z: 0 }, random: () => roll });
  return [...world.with("chase", "appearance")].map((i) => i.appearance);
}

test.each([0.02, 0.05, 0.5])("while the Storm Heart beats, a horde spawns, even with slow frames (%d s)", (dt) => {
  expect(horde(0.5, dt).length).toBeGreaterThanOrEqual(5 / STORM_HEART.horde.weak - 2);
  expect(horde(0.5, dt).length).toBeGreaterThan(4 * (5 / DUEL_RUNNER_INTERVAL));
});

test("the horde brings neither sowers nor scarabs", () => {
  expect(new Set(horde(1 - SOWER.chance / 2))).toEqual(new Set(["common"]));
  expect(new Set(horde(1 - SOWER.chance - JELLYFISH.chance - SCARAB.chance / 2))).toEqual(new Set(["common"]));
});
