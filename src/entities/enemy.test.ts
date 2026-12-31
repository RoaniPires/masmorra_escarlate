import { expect, test } from "vitest";
import { SCARAB, SOWER, toughnessOf, jellyfishShape } from "../formulas/enemies";
import { toughness } from "../formulas/difficulty";
import { createWorld } from "../world/world";
import { createJellyfish, createEnemy } from "./enemy";

test("the sower spawns circling, spitting and with a solid body", () => {
  const world = createWorld();
  createEnemy(world, { x: 0, z: 0 }, "sower", 0);
  const sower = world.with("orbit", "seeding", "solid").first;
  expect(sower?.orbit.distance).toBe(SOWER.distance);
  expect(sower?.seeding.interval).toBe(SOWER.interval);
});

test("the others come straight in, without circling or spitting", () => {
  const world = createWorld();
  createEnemy(world, { x: 0, z: 0 }, "common", 0);
  expect(world.with("orbit").size + world.with("seeding").size).toBe(0);
});

test("the jellyfish spawns large, slow and with its strength kept for its daughters", () => {
  const world = createWorld();
  createEnemy(world, { x: 0, z: 0 }, "jellyfish", 0);
  const jellyfish = world.with("jellyfish", "chase", "health").first;
  expect(jellyfish?.jellyfish).toEqual({ size: 0, strength: toughnessOf("jellyfish", 0) });
  expect(jellyfish?.chase).toBe(jellyfishShape(0).speed);
  expect(jellyfish?.health.remaining).toBe(toughnessOf("jellyfish", 0));
});

test("a smaller daughter is faster, smaller and can take less", () => {
  const world = createWorld();
  createJellyfish(world, { x: 0, z: 0 }, 0, 12);
  createJellyfish(world, { x: 5, z: 0 }, 2, 12);
  const [large, small] = [...world.with("jellyfish", "chase", "radius", "health")];
  expect(small?.chase).toBeGreaterThan(large?.chase ?? Infinity);
  expect(small?.radius).toBeLessThan(large?.radius ?? 0);
  expect(small?.health.remaining).toBeLessThan(large?.health.remaining ?? 0);
  expect(small?.health.remaining).toBeGreaterThanOrEqual(1);
  expect(small?.appearance).toBe("jellyfish");
});

test("the scarab spawns with a whole shovel, facing somewhere", () => {
  const world = createWorld();
  createEnemy(world, { x: 0, z: 0 }, "scarab", 0);
  const scarab = world.with("scarab", "shovel").first;
  expect(scarab?.shovel.remaining).toBe(SCARAB.shovel * toughness(0));
  expect(scarab?.shovel.total).toBe(scarab?.shovel.remaining);
  expect(typeof scarab?.scarab.heading).toBe("number");
});
