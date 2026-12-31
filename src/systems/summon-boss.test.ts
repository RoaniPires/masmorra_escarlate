import { expect, test } from "vitest";
import { BOSS_DISTANCE, BOSS_LIMIT } from "../formulas/arena";
import { createWorld } from "../world/world";
import { summonBossSystem } from "./summon-boss";

function setUp(seconds: number, player = { x: 5, z: 0 }) {
  const world = createWorld();
  const clock = { seconds, bosses: 0, defeated: 0, nextBossAt: 120 };
  world.add({ clock });
  world.add({ player: { speed: 6 }, position: player });
  const advance = (dt: number) => summonBossSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { world, clock, advance, bosses: world.with("boss", "position", "health") };
}

test("the clock counts the run's time", () => {
  const { clock, advance, bosses } = setUp(0);
  advance(0.5);
  expect(clock.seconds).toBe(0.5);
  expect(bosses.size).toBe(0);
});

test("at 2 minutes a single boss comes, announced", () => {
  const { world, advance, bosses } = setUp(119.9);
  advance(0.2);
  advance(0.2);
  expect(bosses.size).toBe(1);
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["boss"]);
});

test("the boss enters on the side opposite to the player", () => {
  const right = setUp(120, { x: 5, z: 0 });
  right.advance(0.1);
  expect(right.bosses.first?.position.x).toBeLessThan(0);
  const leftSide = setUp(120, { x: -5, z: 0 });
  leftSide.advance(0.1);
  expect(leftSide.bosses.first?.position.x).toBeGreaterThan(0);
});

test.each([{ x: 20, z: -15 }, { x: -18, z: 19 }, { x: 0, z: 0 }])("the boss comes out of the floor near the player, away from the wall (%o)", (player) => {
  const { advance, bosses } = setUp(120, player);
  advance(0.1);
  const { x, z } = bosses.first?.position ?? { x: 99, z: 99 };
  expect(Math.hypot(x - player.x, z - player.z)).toBeLessThanOrEqual(BOSS_DISTANCE);
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(BOSS_LIMIT);
});

test("the boss enters arriving, with the game standing still", () => {
  const { world, advance } = setUp(120);
  advance(0.1);
  expect(world.with("boss", "arriving").size).toBe(1);
});

test("while a boss lives, no other comes", () => {
  const { world, clock, advance, bosses } = setUp(400);
  clock.nextBossAt = 240;
  world.add({ boss: { total: 10 }, position: { x: 0, z: 0 }, health: { remaining: 10, immunity: 0 } });
  advance(0.1);
  expect(bosses.size).toBe(1);
});

test("once the boss is called, the next is only scheduled when it falls", () => {
  const { world, clock, advance, bosses } = setUp(120);
  advance(0.1);
  for (const boss of [...bosses]) world.remove(boss);
  advance(1000);
  expect(clock.bosses).toBe(1);
  expect(bosses.size).toBe(0);
});

test("a returning boss is stronger", () => {
  const first = setUp(120);
  first.advance(0.1);
  const third = setUp(120);
  third.clock.bosses = 2;
  third.advance(0.1);
  expect(third.bosses.first?.boss.total ?? 0).toBeGreaterThan(first.bosses.first?.boss.total ?? 0);
  expect(third.clock.bosses).toBe(3);
});

test("the second boss is the Lord of the Instant; the third, the Guardian again", () => {
  const second = setUp(120);
  second.clock.bosses = 1;
  second.advance(0.1);
  expect(second.world.with("lord").size).toBe(1);
  const third = setUp(120);
  third.clock.bosses = 2;
  third.advance(0.1);
  expect(third.world.with("lord").size).toBe(0);
  expect(third.world.with("spit").size).toBe(1);
});
