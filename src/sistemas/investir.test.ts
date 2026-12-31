import { expect, test } from "vitest";
import { ESCARAVELHO } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaInvestir } from "./investir";

function preparar(rumo: number, player = { x: 0, z: 10 }) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: player });
  const besouro = world.add({ chase: 2, radius: 1.1, position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 }, scarab: { heading: rumo } });
  const passar = (dt: number) => sistemaInvestir(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { besouro, passar };
}

test("anda para onde está virado, não direto para o jogador", () => {
  const { besouro, passar } = preparar(Math.PI / 2);
  passar(0.01);
  expect(besouro.velocity.x).toBeGreaterThan(1.9);
  expect(Math.abs(besouro.velocity.z)).toBeLessThan(0.2);
});

test("vira devagar na direção do jogador", () => {
  const { besouro, passar } = preparar(Math.PI / 2);
  passar(0.5);
  expect(besouro.scarab.heading).toBeCloseTo(Math.PI / 2 - ESCARAVELHO.virada * 0.5);
});

test("já virado para o jogador, fica virado", () => {
  const { besouro, passar } = preparar(0.02);
  passar(0.5);
  expect(besouro.scarab.heading).toBeCloseTo(0);
});

test("encostado no jogador, para de andar", () => {
  const { besouro, passar } = preparar(0, { x: 0, z: 1.2 });
  passar(0.1);
  expect(Math.hypot(besouro.velocity.x, besouro.velocity.z)).toBe(0);
});

test("o escaravelho paralisado nem vira nem anda", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const besta = world.add({ scarab: { heading: 0 }, position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 }, chase: 2, radius: 1, paralyzed: { remaining: 0.5 } });
  sistemaInvestir(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(besta.scarab.heading).toBe(0);
  expect(besta.velocity).toEqual({ x: 0, z: 0 });
});
