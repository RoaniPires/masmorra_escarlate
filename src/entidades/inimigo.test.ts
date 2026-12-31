import { expect, test } from "vitest";
import { ESCARAVELHO, SEMEADOR, resistenciaDe, tamanhoDaViva } from "../calculo/inimigos";
import { resistencia } from "../calculo/dificuldade";
import { createWorld } from "../mundo/world";
import { criarAguaViva, criarInimigo } from "./inimigo";

test("o semeador nasce girando, cuspindo e com corpo sólido", () => {
  const world = createWorld();
  criarInimigo(world, { x: 0, z: 0 }, "sower", 0);
  const semeador = world.with("orbit", "seeding", "solid").first;
  expect(semeador?.orbit.distance).toBe(SEMEADOR.distancia);
  expect(semeador?.seeding.interval).toBe(SEMEADOR.intervalo);
});

test("os outros vêm direto, sem girar nem cuspir", () => {
  const world = createWorld();
  criarInimigo(world, { x: 0, z: 0 }, "common", 0);
  expect(world.with("orbit").size + world.with("seeding").size).toBe(0);
});

test("a água-viva nasce grande, lenta e com a força guardada para as filhas", () => {
  const world = createWorld();
  criarInimigo(world, { x: 0, z: 0 }, "jellyfish", 0);
  const viva = world.with("jellyfish", "chase", "health").first;
  expect(viva?.jellyfish).toEqual({ size: 0, strength: resistenciaDe("jellyfish", 0) });
  expect(viva?.chase).toBe(tamanhoDaViva(0).rapidez);
  expect(viva?.health.remaining).toBe(resistenciaDe("jellyfish", 0));
});

test("a filha menor é mais rápida, menor e aguenta menos", () => {
  const world = createWorld();
  criarAguaViva(world, { x: 0, z: 0 }, 0, 12);
  criarAguaViva(world, { x: 5, z: 0 }, 2, 12);
  const [grande, pequena] = [...world.with("jellyfish", "chase", "radius", "health")];
  expect(pequena?.chase).toBeGreaterThan(grande?.chase ?? Infinity);
  expect(pequena?.radius).toBeLessThan(grande?.radius ?? 0);
  expect(pequena?.health.remaining).toBeLessThan(grande?.health.remaining ?? 0);
  expect(pequena?.health.remaining).toBeGreaterThanOrEqual(1);
  expect(pequena?.appearance).toBe("jellyfish");
});

test("o escaravelho nasce com a pá inteira e virado para algum lado", () => {
  const world = createWorld();
  criarInimigo(world, { x: 0, z: 0 }, "scarab", 0);
  const besouro = world.with("scarab", "shovel").first;
  expect(besouro?.shovel.remaining).toBe(ESCARAVELHO.pa * resistencia(0));
  expect(besouro?.shovel.total).toBe(besouro?.shovel.remaining);
  expect(typeof besouro?.scarab.heading).toBe("number");
});
