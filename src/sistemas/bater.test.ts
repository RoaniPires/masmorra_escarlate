import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaBater } from "./bater";

function preparar(resta: number) {
  const world = createWorld();
  world.add({ position: { x: 3, z: 4 }, radius: 1, chase: 0, health: { remaining: 30, immunity: 0 }, boss: { total: 40 }, stormHeart: { remaining: resta, total: 100, lap: 1 } });
  const passar = (dt: number) => sistemaBater(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { world, passar };
}

test("enquanto há tempo, o coração só bate", () => {
  const { world, passar } = preparar(5);
  passar(1);
  expect(world.with("stormHeart").size).toBe(1);
  expect(world.with("lord").size).toBe(0);
});

test("se o tempo acaba, o Lorde volta no lugar do coração, com metade da vida", () => {
  const { world, passar } = preparar(0.5);
  passar(1);
  expect(world.with("stormHeart").size).toBe(0);
  const lorde = world.with("lord", "health", "position", "boss").first;
  expect(lorde?.health.remaining).toBe(50);
  expect(lorde?.boss.total).toBe(100);
  expect(lorde?.position).toEqual({ x: 3, z: 4 });
  expect([...world.with("event")].map((e) => e.event.kind)).toContain("revive");
});

test("se o coração era do Guardião, é o Guardião que volta, já lutando", () => {
  const world = createWorld();
  world.add({ position: { x: 3, z: 4 }, radius: 1, chase: 0, health: { remaining: 30, immunity: 0 }, boss: { total: 40 }, stormHeart: { remaining: 0.5, total: 100, lap: 2 } });
  sistemaBater(world, { dt: 1, input: { x: 0, z: 0 }, random: () => 0.5 });
  expect(world.with("lord").size).toBe(0);
  const guardiao = world.with("spit", "health", "boss").first;
  expect(guardiao?.health.remaining).toBe(50);
  expect(guardiao?.boss.total).toBe(100);
  expect(guardiao?.arriving).toBeUndefined();
});
