import { expect, test } from "vitest";
import { JELLYFISH, jellyfishShape } from "../formulas/enemies";
import { createWorld } from "../world/world";
import { poisonPlayerSystem } from "./poison-player";

const { strike, clearAfter } = JELLYFISH.poison;

function setUp(jellyfishes: { x: number; size?: number; mitosis?: boolean }[]) {
  const world = createWorld();
  const health = { remaining: 5, immunity: 0, max: 5 };
  const poison = { time: 0, away: 0, stage: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health, poison });
  for (const { x, size = 0, mitosis } of jellyfishes) {
    const jellyfish = world.add({ chase: 2, radius: 0.8, position: { x, z: 0 }, jellyfish: { size, strength: 9 } });
    if (mitosis) {
      world.removeComponent(jellyfish, "chase");
      world.addComponent(jellyfish, "mitosis", { remaining: 1 });
    }
  }
  const advance = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) poisonPlayerSystem(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  };
  return { world, health, poison, advance };
}

test("near a jellyfish, the poison takes a heart after a few seconds", () => {
  const { health, advance } = setUp([{ x: JELLYFISH.range - 0.1 }]);
  advance(strike - 0.2);
  expect(health.remaining).toBe(5);
  advance(0.3);
  expect(health.remaining).toBe(4);
});

test("out of reach, nothing happens", () => {
  const { health, poison, advance } = setUp([{ x: JELLYFISH.range + 0.3 }]);
  advance(strike + 1);
  expect(health.remaining).toBe(5);
  expect(poison.time).toBe(0);
});

test("several jellyfish nearby do not add up their poison", () => {
  const { health, advance } = setUp([{ x: 1 }, { x: -1 }, { x: 1.5 }]);
  advance(strike + 0.2);
  expect(health.remaining).toBe(4);
});

test("the smaller one reaches less", () => {
  const { health, advance } = setUp([{ x: JELLYFISH.range * jellyfishShape(2).scale + 0.2, size: 2 }]);
  advance(strike + 0.2);
  expect(health.remaining).toBe(5);
});

test("one that is splitting does not poison", () => {
  const { health, advance } = setUp([{ x: 1, mitosis: true }]);
  advance(strike + 0.2);
  expect(health.remaining).toBe(5);
});

test("leaving briefly keeps the poison; leaving for longer than the delay clears it", () => {
  const { world, poison, advance } = setUp([{ x: 1 }]);
  advance(1.5);
  const jellyfish = world.with("jellyfish", "position").first;
  if (jellyfish) jellyfish.position.x = 10;
  advance(clearAfter / 2);
  expect(poison.time).toBeCloseTo(1.5);
  advance(clearAfter);
  expect(poison.time).toBe(0);
});

test("poison that takes the last health removes the player from the game", () => {
  const { world, health, advance } = setUp([{ x: 1 }]);
  health.remaining = 1;
  advance(strike + 0.2);
  expect(world.with("player").size).toBe(0);
});

test("the heart warns of the poison: it blinks, then is half empty, and goes back to normal once lost", () => {
  const { poison, advance } = setUp([{ x: 1 }]);
  advance(JELLYFISH.poison.blink - 0.2);
  expect(poison.stage).toBe(0);
  advance(0.3);
  expect(poison.stage).toBe(1);
  advance(JELLYFISH.poison.half - JELLYFISH.poison.blink);
  expect(poison.stage).toBe(2);
  advance(strike - JELLYFISH.poison.half);
  expect(poison.stage).toBe(0);
});
