import { expect, test } from "vitest";
import { WHIRLWIND } from "../formulas/boss";
import type { Attack } from "../components/components";
import { createWorld } from "../world/world";
import { spitBulletsSystem } from "./spit-bullets";

function setUp(timeLeft: number) {
  const world = createWorld();
  world.add({ spit: { timeLeft, interval: 2 }, position: { x: 3, z: 1 } });
  const advance = (dt: number) => spitBulletsSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { advance, bullets: world.with("bullet", "position", "velocity") };
}

test("does not spit before its time", () => {
  const { advance, bullets } = setUp(1);
  advance(0.5);
  expect(bullets.size).toBe(0);
});

test("when its time comes, releases bullets in every direction from where it is", () => {
  const { advance, bullets } = setUp(0.1);
  advance(0.2);
  expect(bullets.size).toBe(10);
  expect(bullets.first?.position).toEqual({ x: 3, z: 1 });
  const sum = [...bullets].reduce((s, b) => ({ x: s.x + b.velocity.x, z: s.z + b.velocity.z }), { x: 0, z: 0 });
  expect(sum.x).toBeCloseTo(0);
  expect(sum.z).toBeCloseTo(0);
});

test("waits before spitting again", () => {
  const { advance, bullets } = setUp(0.1);
  advance(0.2);
  advance(1);
  expect(bullets.size).toBe(10);
  advance(1.1);
  expect(bullets.size).toBe(20);
});

test("announces when it spits", () => {
  const world = createWorld();
  world.add({ spit: { timeLeft: 0.1, interval: 2 }, position: { x: 0, z: 0 } });
  spitBulletsSystem(world, { dt: 0.2, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["spit"]);
});

function withAttacks(attacks: Attack[]) {
  const world = createWorld();
  world.add({ spit: { timeLeft: 0.05, interval: 3, attacks, turn: 0 }, position: { x: 3, z: 1 } });
  const advance = (dt: number) => spitBulletsSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { advance, bullets: world.with("bullet"), spirals: world.with("bullet", "spiral") };
}

test("the whirlwind releases its arms little by little, spinning around the boss", () => {
  const { advance, bullets, spirals } = withAttacks(["whirlwind"]);
  advance(0.1);
  expect(bullets.size).toBe(WHIRLWIND.arms);
  for (let i = 0; i < 20; i++) advance(0.1);
  expect(bullets.size).toBe(WHIRLWIND.arms * WHIRLWIND.volleys);
  expect(spirals.size).toBe(bullets.size);
  expect(spirals.first?.spiral).toMatchObject({ x: 3, z: 1 });
});

test("the boss takes turns among its attacks in list order", () => {
  const { advance, bullets, spirals } = withAttacks(["wheel", "whirlwind"]);
  advance(0.1);
  expect(bullets.size).toBe(10);
  expect(spirals.size).toBe(0);
  advance(3);
  advance(0.1);
  expect(spirals.size).toBeGreaterThan(0);
});

test("a paralyzed boss does not spit, and the attack timer waits", () => {
  const world = createWorld();
  const boss = world.add({ spit: { timeLeft: 0.05, interval: 2 }, position: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  spitBulletsSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("bullet").size).toBe(0);
  expect(boss.spit.timeLeft).toBe(0.05);
});
