import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { ARRIVAL_SECONDS, LORD } from "../formulas/boss";
import { createGuardian, createLord } from "./boss";

function boss(lap: number) {
  const world = createWorld();
  createGuardian(world, { x: 0, z: 0 }, lap);
  return world.with("boss", "spit").first?.spit;
}

test("on the first lap the boss only has the wheel", () => {
  expect(boss(0)?.attacks).toEqual(["wheel"]);
  expect(boss(0)?.interval).toBeCloseTo(2.2);
});

test("from the second lap on it gains the whirlwind", () => {
  expect(boss(1)?.attacks).toContain("whirlwind");
});

test("it attacks more often each lap, up to a limit", () => {
  expect(boss(1)?.interval ?? 0).toBeLessThan(boss(0)?.interval ?? 0);
  expect(boss(2)?.interval ?? 0).toBeLessThan(boss(1)?.interval ?? 0);
  expect(boss(20)?.interval).toBeCloseTo(1.2);
});

test("the Lord arrives as a boss, does not spit, and strikes", () => {
  const world = createWorld();
  createLord(world, { x: 0, z: 0 }, 1);
  const lord = world.with("lord", "boss", "health", "strike", "arriving", "chase").first;
  expect(lord?.arriving.timeLeft).toBe(ARRIVAL_SECONDS);
  expect(lord?.health.remaining).toBe(lord?.boss.total);
  expect(lord?.spit).toBeUndefined();
  expect(lord?.appearance).toBe("lord");
  expect(LORD.echoDelay).toBeGreaterThan(0);
});

test("a Lord coming back from the heart has the health it was given, without an arrival", () => {
  const world = createWorld();
  createLord(world, { x: 0, z: 0 }, 1, 50);
  const lord = world.with("lord", "health").first;
  expect(lord?.health.remaining).toBe(50);
  expect(lord?.arriving).toBeUndefined();
});

test.each([createGuardian, createLord])("the boss arrives with health and pace that match the player's weapon", (create) => {
  const arrive = (shots: number) => {
    const world = createWorld();
    world.add({ player: { speed: 6 }, weapon: { timeLeft: 0, interval: 0.33, shots } });
    create(world, { x: 0, z: 0 }, 0);
    const slasher = world.with("boss", "health").first;
    return { total: slasher?.boss.total ?? 0, remaining: slasher?.health.remaining, interval: (slasher?.spit ?? slasher?.strike)?.interval ?? 0 };
  };
  const weak = arrive(1);
  const strong = arrive(8);
  expect(strong.total).toBeGreaterThan(3 * weak.total);
  expect(strong.remaining).toBe(strong.total);
  expect(strong.interval).toBeLessThan(weak.interval);
});
