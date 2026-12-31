import { expect, test } from "vitest";
import { GLACIAL_PULSE } from "../formulas/glacial-pulse";
import type { Components } from "../components/components";
import { createWorld } from "../world/world";
import { chillInBlizzardSystem } from "./chill-in-blizzard";

const INSIDE = { x: GLACIAL_PULSE.radius + 0.3, z: 0 };
const OUTSIDE = { x: 0, z: GLACIAL_PULSE.radius + 0.5 };

function blizzard(enemy: Partial<Components>, pulse = true) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: GLACIAL_PULSE.tick, interval: 0.4, shots: 1, pulse } });
  const target = world.add({ chase: 2, radius: 0.4, position: { ...INSIDE }, velocity: { x: 0, z: 0 }, health: { remaining: 9, immunity: 0 }, ...enemy });
  /** Lets seconds pass in frames of 0.1 s; on each frame the chase restores the full speed. */
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-6; t += 0.1) {
      target.velocity.x = -2;
      chillInBlizzardSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0.5 });
    }
  };
  return { world, target, advance };
}

test("whoever stays inside the blizzard gets slower", () => {
  const { target, advance } = blizzard({});
  advance(0.5);
  const before = target.velocity.x;
  advance(0.5);
  expect(before).toBeLessThan(0);
  expect(before).toBeGreaterThan(-2);
  expect(target.velocity.x).toBeGreaterThan(before);
  expect(target.paralyzed).toBeUndefined();
});

test("after enough time in a row inside, it freezes and stops completely", () => {
  const { target, advance } = blizzard({});
  advance(GLACIAL_PULSE.timeToFreeze);
  expect(target.paralyzed).toBeDefined();
  expect(target.velocity.x).toBe(0);
});

test("once frozen, it stays still while inside", () => {
  const { target, advance } = blizzard({ health: { remaining: 99, immunity: 0 } });
  advance(GLACIAL_PULSE.timeToFreeze + 3);
  expect(target.paralyzed).toBeDefined();
});

test("outside the blizzard, it thaws slowly and walks again", () => {
  const { target, advance } = blizzard({ health: { remaining: 99, immunity: 0 } });
  advance(GLACIAL_PULSE.timeToFreeze);
  target.position.x = OUTSIDE.x;
  target.position.z = OUTSIDE.z;
  advance(0.5);
  expect(target.velocity.x).toBeGreaterThan(-2);
  advance(GLACIAL_PULSE.thaw + 0.5);
  expect(target.paralyzed).toBeUndefined();
  expect(target.cold).toBeUndefined();
  expect(target.velocity.x).toBe(-2);
});

test("the blizzard takes 1.5 health per second from whoever is inside", () => {
  const { target, advance } = blizzard({});
  advance(2);
  expect(target.health?.remaining).toBe(6);
});

test("whoever the blizzard kills disappears and leaves a gem", () => {
  const { world, advance } = blizzard({ health: { remaining: 1, immunity: 0 } });
  advance(1);
  expect(world.with("chase").size).toBe(0);
  expect(world.with("gem").size).toBe(1);
});

test("whoever is outside neither chills nor loses health", () => {
  const { target, advance } = blizzard({ position: { ...OUTSIDE } });
  advance(2);
  expect(target.velocity.x).toBe(-2);
  expect(target.health?.remaining).toBe(9);
});

test("the boss gets at most 50% slower and never freezes", () => {
  const { target, advance } = blizzard({ boss: { total: 99 }, health: { remaining: 99, immunity: 0 } });
  advance(GLACIAL_PULSE.timeToFreeze + 1);
  expect(target.paralyzed).toBeUndefined();
  expect(target.velocity.x).toBeCloseTo(-2 * (1 - GLACIAL_PULSE.bossSlowdown));
});

test("without the card, there is no blizzard", () => {
  const { target, advance } = blizzard({}, false);
  advance(2);
  expect(target.velocity.x).toBe(-2);
  expect(target.health?.remaining).toBe(9);
});

test("with the bigger blizzard, it reaches farther", () => {
  const { world, target, advance } = blizzard({ position: { ...OUTSIDE } });
  for (const { weapon } of world.with("weapon")) weapon.pulseRadius = GLACIAL_PULSE.radius + 1;
  advance(1);
  expect(target.velocity.x).toBeGreaterThan(-2);
});

test("with biting cold, it freezes sooner than normal", () => {
  const { world, target, advance } = blizzard({ health: { remaining: 99, immunity: 0 } });
  for (const { weapon } of world.with("weapon")) weapon.timeToFreeze = GLACIAL_PULSE.timeToFreeze - 0.5;
  advance(GLACIAL_PULSE.timeToFreeze - 0.5);
  expect(target.paralyzed).toBeDefined();
});

test("with Heavy Strike, the blizzard hurts more", () => {
  const { world, target, advance } = blizzard({});
  for (const { weapon } of world.with("weapon")) weapon.damage = 2;
  advance(1);
  expect(target.health?.remaining).toBe(6);
});
