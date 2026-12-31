import { expect, test } from "vitest";
import type { Weapon, Upgrade } from "../componentes/components";
import { GLACIAL_PULSE } from "../calculo/glacial-pulse";
import { createWorld } from "../mundo/world";
import { chooseUpgradeSystem } from "./choose-upgrade";

function choose(choice: Upgrade | undefined, options: Upgrade[] = ["fireRate", "speed", "health", "shots", "magnet"]) {
  const world = createWorld();
  const player = { speed: 6 };
  const weapon: Weapon = { timeLeft: 0, interval: 0.4, shots: 1 };
  const health = { remaining: 2, immunity: 0, max: 5 };
  const pickup = { range: 2 };
  world.add({ player, weapon, health, pickup, choice: { options } });
  world.add({ gem: true, position: { x: 40, z: 0 }, velocity: { x: 0, z: 0 } });
  chooseUpgradeSystem(world, { dt: 0, input: { x: 0, z: 0 }, choice, random: () => 0 });
  return { world, player, weapon, health, pickup, pending: world.with("choice").size === 1 };
}

test("fire rate: shoots faster", () => expect(choose("fireRate").weapon.interval).toBeLessThan(0.4));
test("speed: walks faster", () => expect(choose("speed").player.speed).toBeGreaterThan(6));
test("health: gains a heart and heals all the others", () => expect(choose("health").health.remaining).toBe(6));
test("health: the maximum number of hearts goes up for good", () => expect(choose("health").health.max).toBe(6));
test("shots: one more shot each time", () => expect(choose("shots").weapon.shots).toBe(2));
test("magnet: pulls gems from farther away", () => expect(choose("magnet").pickup.range).toBeGreaterThan(2));
test("mind dagger: the weapon now shoots daggers", () => expect(choose("dagger", ["dagger", "health", "magnet"]).weapon.dagger).toBe(true));

test("glacial pulse: the weapon stops shooting and releases the blizzard", () => expect(choose("pulse", ["pulse", "health", "magnet"]).weapon.pulse).toBe(true));

test("bigger blizzard: the blizzard's radius grows 15%", () => {
  expect(choose("area", ["area", "health", "magnet"]).weapon.pulseRadius).toBeCloseTo(GLACIAL_PULSE.radius * 1.15);
});
test("biting cold: freezes 15% faster", () => {
  expect(choose("cold", ["cold", "health", "magnet"]).weapon.timeToFreeze).toBeCloseTo(GLACIAL_PULSE.timeToFreeze * 0.85);
});
test("blizzard upgrades stack", () => {
  const world = createWorld();
  const weapon: Weapon = { timeLeft: 0, interval: 0.4, shots: 1, pulse: true };
  const player = world.add({ player: { speed: 6 }, weapon, health: { remaining: 2, immunity: 0 }, pickup: { range: 2 } });
  for (let i = 0; i < 2; i++) {
    world.addComponent(player, "choice", { options: ["area", "health", "magnet"] });
    chooseUpgradeSystem(world, { dt: 0, input: { x: 0, z: 0 }, choice: "area", random: () => 0 });
  }
  expect(weapon.pulseRadius).toBeCloseTo(GLACIAL_PULSE.radius * 1.15 * 1.15);
});

test("choosing releases the game", () => expect(choose("health").pending).toBe(false));

test("without a choice, it keeps waiting", () => expect(choose(undefined).pending).toBe(true));

test("choosing what was not offered does not count", () => {
  const { pending, health } = choose("health", ["shots", "magnet", "speed"]);
  expect(pending).toBe(true);
  expect(health.remaining).toBe(2);
});

test("magnet: pulls every gem on the floor at once", () => {
  expect(choose("magnet").world.with("gem", "pulled").size).toBe(1);
  expect(choose("health").world.with("gem", "pulled").size).toBe(0);
});
test("ricochet: each shot bounces once more", () => expect(choose("bounce", ["bounce", "health", "magnet"]).weapon.bounces).toBe(1));
test("heavy strike: each attack hurts half as much again", () => expect(choose("power", ["power", "health", "magnet"]).weapon.damage).toBe(1.5));
