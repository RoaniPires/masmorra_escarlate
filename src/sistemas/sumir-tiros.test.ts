import { expect, test } from "vitest";
import { LIMITE } from "../calculo/arena";
import { createWorld } from "../mundo/world";
import { sistemaSumirTiros } from "./sumir-tiros";

function tirosEm(x: number, z: number) {
  const world = createWorld();
  world.add({ shot: true, position: { x, z } });
  sistemaSumirTiros(world);
  return world.with("shot").size;
}

test("o tiro some ao bater na parede", () => {
  expect(tirosEm(LIMITE + 0.1, 0)).toBe(0);
  expect(tirosEm(0, -LIMITE - 0.1)).toBe(0);
});

test("dentro da arena o tiro continua", () => {
  expect(tirosEm(LIMITE, 0)).toBe(1);
});

test("só os tiros somem", () => {
  const world = createWorld();
  world.add({ chase: 2, radius: 0.4, position: { x: 999, z: 0 } });
  sistemaSumirTiros(world);
  expect(world.with("chase").size).toBe(1);
});

test("a bala do chefe também some na parede", () => {
  const world = createWorld();
  world.add({ bullet: true, position: { x: LIMITE + 0.1, z: 0 } });
  sistemaSumirTiros(world);
  expect(world.with("bullet").size).toBe(0);
});
