import { expect, test } from "vitest";
import { LORD } from "../formulas/boss";
import { createWorld } from "../world/world";
import { landSlashesSystem } from "./land-slashes";

function setUp(player: { x: number; z: number }, immunity = 0) {
  const world = createWorld();
  const health = { remaining: 5, immunity };
  world.add({ player: { speed: 6 }, position: player, health });
  world.add({ slash: { angle: 0, timeLeft: 0.2, echo: false }, position: { x: 0, z: 0 } });
  const advance = (dt: number) => landSlashesSystem(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { world, health, advance };
}

test("before coming down, the slash does not hurt", () => {
  const { health, advance } = setUp({ x: 2, z: 0 });
  advance(0.1);
  expect(health.remaining).toBe(5);
});

test("whoever is in the cone when the slash comes down loses health, and the slash disappears", () => {
  const { world, health, advance } = setUp({ x: 2, z: 0.5 });
  advance(0.3);
  expect(health.remaining).toBe(4);
  expect(world.with("slash").size).toBe(0);
  expect([...world.with("event")].map((e) => e.event.kind)).toContain("slash");
});

test("outside the cone or too far away, nothing happens", () => {
  for (const place of [{ x: -2, z: 0 }, { x: 0, z: 2.5 }, { x: LORD.slash.range + 0.5, z: 0 }]) {
    const { health, advance } = setUp(place);
    advance(0.3);
    expect(health.remaining).toBe(5);
  }
});

test("while immune, no health is lost", () => {
  const { health, advance } = setUp({ x: 2, z: 0 }, 1);
  advance(0.3);
  expect(health.remaining).toBe(5);
});
