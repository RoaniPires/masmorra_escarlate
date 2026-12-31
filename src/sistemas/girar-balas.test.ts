import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaGirarBalas } from "./girar-balas";

test("a bala do redemoinho se afasta do centro e gira de lado", () => {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ bullet: true, position: { x: 1, z: 0 }, velocity: velocidade, spiral: { x: 0, z: 0, outwardSpeed: 4, spinSpeed: 2.5 } });
  sistemaGirarBalas(world);
  expect(velocidade.x).toBeCloseTo(4);
  expect(velocidade.z).toBeCloseTo(2.5);
});

test("longe do centro, gira e se afasta no mesmo ritmo", () => {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ bullet: true, position: { x: 3, z: 9 }, velocity: velocidade, spiral: { x: 3, z: 1, outwardSpeed: 4, spinSpeed: 2.5 } });
  sistemaGirarBalas(world);
  expect(Math.hypot(velocidade.x, velocidade.z)).toBeCloseTo(Math.hypot(4, 2.5));
});
