import { expect, test } from "vitest";
import { createWorld } from "../world/world";
import { levelUpSystem } from "./level-up";

function setUp(points: number, roll = 0, dagger = false, pulse = false) {
  const world = createWorld();
  const experience = { level: 1, points, goal: 4 };
  world.add({ player: { speed: 6 }, experience, weapon: { timeLeft: 0, interval: 0.4, shots: 1, dagger, pulse } });
  const advance = () =>
    levelUpSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => roll });
  return { world, experience, advance, choices: world.with("choice") };
}

test("without enough gems there is no level up", () => {
  const { experience, advance, choices } = setUp(3);
  advance();
  expect(experience.level).toBe(1);
  expect(choices.size).toBe(0);
});

test("on reaching the goal it levels up, keeps the leftover and the next goal is higher", () => {
  const { experience, advance } = setUp(5);
  advance();
  expect(experience).toEqual({ level: 2, points: 1, goal: 7 });
});

test.each([0, 0.5, 0.99])("offers three different upgrades (roll %d)", (roll) => {
  const { advance, choices } = setUp(4, roll);
  advance();
  const options = choices.first?.choice.options ?? [];
  expect(options.every(Boolean)).toBe(true);
  expect(new Set(options).size).toBe(3);
});

test("does not level up again before choosing", () => {
  const { experience, advance } = setUp(99);
  advance();
  advance();
  expect(experience.level).toBe(2);
});

test("announces the level up", () => {
  const { world, advance } = setUp(4);
  advance();
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["levelUp"]);
});

test("the Mind Dagger can appear from the first level", () => {
  const { advance, choices } = setUp(4, 0.99);
  advance();
  expect(choices.first?.choice.options).toContain("dagger");
});

test.each([0, 0.5, 0.99])("whoever already has the Mind Dagger does not get it again (roll %d)", (roll) => {
  const { advance, choices } = setUp(4, roll, true);
  advance();
  const options = choices.first?.choice.options ?? [];
  expect(options).not.toContain("dagger");
  expect(new Set(options).size).toBe(3);
});

test("the Glacial Pulse can appear from the first level", () => {
  const offers = [0, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((roll) => {
    const { advance, choices } = setUp(4, roll);
    advance();
    return choices.first?.choice.options ?? [];
  });
  expect(offers).toContain("pulse");
});

test.each([0, 0.3, 0.6, 0.99])("with the Dagger, no Pulse; with the Pulse, no Dagger, shots or fire rate (roll %d)", (roll) => {
  const dagger = setUp(4, roll, true);
  dagger.advance();
  expect(dagger.choices.first?.choice.options).not.toContain("pulse");

  const pulse = setUp(4, roll, false, true);
  pulse.advance();
  const options = pulse.choices.first?.choice.options ?? [];
  for (const outside of ["pulse", "dagger", "shots", "fireRate"]) expect(options).not.toContain(outside);
  expect(new Set(options).size).toBe(3);
});

test.each([0, 0.3, 0.6, 0.99])("blizzard upgrades only come to whoever has the Glacial Pulse (roll %d)", (roll) => {
  const without = setUp(4, roll);
  without.advance();
  for (const outside of ["area", "cold"]) expect(without.choices.first?.choice.options).not.toContain(outside);
});

test("with the Glacial Pulse, Bigger Blizzard and Biting Cold can appear", () => {
  const offers = [0, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((roll) => {
    const { advance, choices } = setUp(4, roll, false, true);
    advance();
    return choices.first?.choice.options ?? [];
  });
  expect(offers).toContain("area");
  expect(offers).toContain("cold");
});

function allOffers(dagger: boolean, pulse: boolean) {
  return Array.from({ length: 40 }, (_, i) => i / 40).flatMap((roll) => {
    const { advance, choices } = setUp(4, roll, dagger, pulse);
    advance();
    return choices.first?.choice.options ?? [];
  });
}

test("Ricochet and Heavy Strike can appear for whoever shoots", () => {
  expect(allOffers(false, false)).toEqual(expect.arrayContaining(["bounce", "power"]));
});

test("with the Glacial Pulse, Heavy Strike comes but Ricochet does not", () => {
  const offers = allOffers(false, true);
  expect(offers).toContain("power");
  expect(offers).not.toContain("bounce");
});
