import { expect, test } from "vitest";
import type { Weapon } from "../componentes/components";
import { createWorld } from "../mundo/world";
import { shootSystem } from "./shoot";

function setUp(...enemies: { x: number; z: number }[]) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1 } });
  for (const position of enemies) world.add({ chase: 2, radius: 0.4, position });
  const advance = (dt: number) =>
    shootSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { advance, shots: world.with("shot", "position", "velocity") };
}

test("shoots the nearest enemy", () => {
  const { advance, shots } = setUp({ x: 6, z: 0 }, { x: 0, z: -3 });
  advance(0.1);
  expect(shots.size).toBe(1);
  expect(shots.first?.velocity.x).toBeCloseTo(0);
  expect(shots.first?.velocity.z).toBeLessThan(0);
});

test("the shot leaves from where the shooter is", () => {
  const { advance, shots } = setUp({ x: 3, z: 0 });
  advance(0.1);
  expect(shots.first?.position).toEqual({ x: 0, z: 0 });
});

test("waits between one shot and the next", () => {
  const { advance, shots } = setUp({ x: 3, z: 0 });
  advance(0.1);
  advance(0.5);
  expect(shots.size).toBe(1);
  advance(0.5);
  expect(shots.size).toBe(2);
});

test("does not shoot at whoever is far away", () => {
  const { advance, shots } = setUp({ x: 11, z: 0 });
  advance(0.1);
  expect(shots.size).toBe(0);
});

test("without enemies, keeps the shot for when one appears", () => {
  const { advance, shots } = setUp();
  advance(5);
  expect(shots.size).toBe(0);
});

test("with three shots, a symmetric fan leaves with the middle one on target", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });

  const [a, b, c] = [...world.with("shot", "velocity")].map((t) => t.velocity).sort((m, n) => m.z - n.z);
  expect(b?.z).toBeCloseTo(0);
  expect(b?.x).toBeGreaterThan(0);
  expect(a?.z).toBeLessThan(0);
  expect(a?.z).toBeCloseTo(-(c?.z ?? 0));
});

test("each volley announces once, even when it is a fan", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["shot"]);
});

test("with the Mind Dagger, a dagger leaves at 10 tiles per second instead of the star", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1, dagger: true } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const dagger = world.with("shot", "velocity").first;
  expect(dagger?.dagger).toBe(true);
  expect(dagger?.appearance).toBe("dagger");
  expect(dagger?.velocity.x).toBeCloseTo(10);
  expect(dagger?.velocity.z).toBeCloseTo(0);
});

function directions(world: ReturnType<typeof createWorld>) {
  return [...world.with("shot", "velocity")].map((t) => Math.atan2(t.velocity.z, t.velocity.x));
}

test("with more shots, each goes to a different enemy, from nearest to farthest", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 2 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 8 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -5 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const angles = directions(world).sort((a, b) => a - b);
  expect(angles[0]).toBeCloseTo(-Math.PI / 2);
  expect(angles[1]).toBeCloseTo(0);
});

test("with more shots than enemies, everyone gets one and the leftovers start again from the nearest", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  const near = world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  const far = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -5 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const targets = [...world.with("shot", "homing")].map((t) => t.homing.target);
  expect(targets.filter((a) => a === far)).toHaveLength(1);
  expect(targets.filter((a) => a === near)).toHaveLength(2);
});

test("extra shots ignore whoever is out of reach", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 2 } });
  const near = world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -12 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("shot", "homing")].map((t) => t.homing.target)).toEqual([near, near]);
});

test("each shot homes in on its own enemy", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 2 } });
  const near = world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  const far = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -5 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("shot", "homing")].map((t) => t.homing.target)).toEqual([near, far]);
});

test("shots at the same enemy leave well spread, to curve towards it", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const angles = [...world.with("shot", "velocity")].map((t) => Math.atan2(t.velocity.z, t.velocity.x)).sort((a, b) => a - b);
  expect(angles[2] ?? 0).toBeGreaterThan(0.6);
  expect(angles[0] ?? 0).toBeLessThan(-0.6);
});

test("with the Glacial Pulse, the arcanist does not shoot", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1, pulse: true } });
  world.add({ chase: 2, position: { x: 3, z: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("shot").size).toBe(0);
});

function shootWith(weapon: Partial<Weapon>) {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1, ...weapon } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return world.with("shot").first;
}

test("a plain star does not bounce", () => expect(shootWith({})?.bounce).toBeUndefined());
test("with Ricochet, the shot carries the weapon's bounces", () => expect(shootWith({ bounces: 2 })?.bounce?.remaining).toBe(2));
test("the dagger already bounces once, and Ricochet adds to it", () => {
  expect(shootWith({ dagger: true })?.bounce?.remaining).toBe(1);
  expect(shootWith({ dagger: true, bounces: 2 })?.bounce?.remaining).toBe(3);
});
test("with Heavy Strike, the shot carries the weapon's damage", () => expect(shootWith({ damage: 1.5 })?.damage).toBe(1.5));

/** The angles between neighboring places where the shots start, around the arcanist, from smallest to largest. */
function launchGaps(shots: number, enemies: { x: number; z: number }[]) {
  const world = createWorld();
  world.add({ position: { x: 2, z: 1 }, weapon: { timeLeft: 0, interval: 1, shots } });
  for (const { x, z } of enemies) world.add({ chase: 2, radius: 0.4, position: { x: 2 + x, z: 1 + z } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const launches = [...world.with("shot", "position")].map(({ position }) => ({ x: position.x - 2, z: position.z - 1 }));
  const angles = launches.map(({ x, z }) => Math.atan2(z, x)).sort((a, b) => a - b);
  const gaps = angles.map((a, i) => (angles[i + 1] ?? (angles[0] ?? 0) + Math.PI * 2) - a).sort((a, b) => a - b);
  return { launches, gaps };
}

test("several shots start on a ring around the arcanist, not at the same point", () => {
  const { launches } = launchGaps(4, [{ x: 6, z: 0 }]);
  for (const { x, z } of launches) expect(Math.hypot(x, z)).toBeCloseTo(0.9);
});

test("even with every enemy on the same side, no shot starts on top of another", () => {
  const { gaps } = launchGaps(6, [{ x: 6, z: 0 }, { x: 6, z: 0.2 }, { x: 6, z: -0.2 }, { x: 7, z: 0.1 }, { x: 7, z: -0.1 }, { x: 8, z: 0 }]);
  expect(gaps[0]).toBeGreaterThan(0.35);
});

test("with too many shots, they share the ring equally", () => {
  const { gaps } = launchGaps(20, [{ x: 6, z: 0 }]);
  expect(gaps[0]).toBeGreaterThan(((Math.PI * 2) / 20) * 0.8);
});

test("at a single enemy, shots leave towards it, never backwards", () => {
  const { launches } = launchGaps(7, [{ x: 6, z: 0 }]);
  for (const { x } of launches) expect(x).toBeGreaterThan(0);
});

test("with the enemy touching her, shots start before reaching it", () => {
  const { launches } = launchGaps(3, [{ x: 1, z: 0 }]);
  for (const { x, z } of launches) expect(Math.hypot(x, z)).toBeLessThanOrEqual(0.5 + 1e-9);
});

test.each([[1, 1], [2, 1], [5, 3]])("with the Storm Heart within reach, half of the shots go to it, even with the horde closer (%d shots)", (count, atHeart) => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: count } });
  for (let i = 0; i < 6; i++) world.add({ chase: 2, radius: 0.4, position: { x: -2, z: i - 3 } });
  const heart = world.add({ chase: 0, radius: 1, position: { x: 7, z: 0 }, boss: { total: 40 }, stormHeart: { remaining: 5, total: 100, lap: 0 } });
  shootSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const targets = [...world.with("homing")].map((t) => t.homing.target);
  expect(targets).toHaveLength(count);
  expect(targets.filter((a) => a === heart)).toHaveLength(atHeart);
});
