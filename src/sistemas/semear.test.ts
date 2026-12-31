import { expect, test } from "vitest";
import { SEMEADOR } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaSemear } from "./semear";

function preparar(falta: number) {
  const world = createWorld();
  const semeia = { timeLeft: falta, interval: SEMEADOR.intervalo };
  world.add({ seeding: semeia, position: { x: 7, z: 0 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, velocity: { x: 5, z: 0 } });
  const passar = (dt: number) => sistemaSemear(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { seeding: semeia, passar, bolotas: world.with("blob", "position"), world };
}

test("antes da hora não cospe", () => {
  const { passar, bolotas } = preparar(0.5);
  passar(0.1);
  expect(bolotas.size).toBe(0);
});

test("na hora cospe uma bolota que cai onde o jogador vai estar", () => {
  const { passar, bolotas, world } = preparar(0.05);
  passar(0.1);
  expect(bolotas.size).toBe(1);
  expect(bolotas.first?.position.x).toBeCloseTo(5 * SEMEADOR.voo);
  expect(bolotas.first?.position.z).toBeCloseTo(0);
  expect(bolotas.first?.blob).toMatchObject({ x: 7, z: 0, total: SEMEADOR.voo });
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["seed"]);
});

test("cospe uma vez por intervalo", () => {
  const { passar, bolotas } = preparar(0.05);
  for (let i = 0; i < 30; i++) passar(0.1);
  expect(bolotas.size).toBe(3);
});

test("o semeador paralisado não cospe bolotas, e o tempo espera", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const semeador = world.add({ seeding: { timeLeft: 0.05, interval: 2 }, position: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  sistemaSemear(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("blob").size).toBe(0);
  expect(semeador.seeding.timeLeft).toBe(0.05);
});
