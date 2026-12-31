import { expect, test } from "vitest";
import { REDEMOINHO } from "../calculo/chefe";
import type { Attack } from "../componentes/components";
import { createWorld } from "../mundo/world";
import { sistemaCuspirBalas } from "./cuspir-balas";

function preparar(falta: number) {
  const world = createWorld();
  world.add({ spit: { timeLeft: falta, interval: 2 }, position: { x: 3, z: 1 } });
  const passar = (dt: number) => sistemaCuspirBalas(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { passar, balas: world.with("bullet", "position", "velocity") };
}

test("antes da hora não cospe", () => {
  const { passar, balas } = preparar(1);
  passar(0.5);
  expect(balas.size).toBe(0);
});

test("na hora solta balas para todos os lados, de onde está", () => {
  const { passar, balas } = preparar(0.1);
  passar(0.2);
  expect(balas.size).toBe(10);
  expect(balas.first?.position).toEqual({ x: 3, z: 1 });
  const soma = [...balas].reduce((s, b) => ({ x: s.x + b.velocity.x, z: s.z + b.velocity.z }), { x: 0, z: 0 });
  expect(soma.x).toBeCloseTo(0);
  expect(soma.z).toBeCloseTo(0);
});

test("espera antes de cuspir de novo", () => {
  const { passar, balas } = preparar(0.1);
  passar(0.2);
  passar(1);
  expect(balas.size).toBe(10);
  passar(1.1);
  expect(balas.size).toBe(20);
});

test("avisa quando cospe", () => {
  const world = createWorld();
  world.add({ spit: { timeLeft: 0.1, interval: 2 }, position: { x: 0, z: 0 } });
  sistemaCuspirBalas(world, { dt: 0.2, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["spit"]);
});

function comAtaques(ataques: Attack[]) {
  const world = createWorld();
  world.add({ spit: { timeLeft: 0.05, interval: 3, attacks: ataques, turn: 0 }, position: { x: 3, z: 1 } });
  const passar = (dt: number) => sistemaCuspirBalas(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { passar, balas: world.with("bullet"), espirais: world.with("bullet", "spiral") };
}

test("o redemoinho solta os braços aos poucos, girando em volta do chefe", () => {
  const { passar, balas, espirais } = comAtaques(["whirlwind"]);
  passar(0.1);
  expect(balas.size).toBe(REDEMOINHO.bracos);
  for (let i = 0; i < 20; i++) passar(0.1);
  expect(balas.size).toBe(REDEMOINHO.bracos * REDEMOINHO.levas);
  expect(espirais.size).toBe(balas.size);
  expect(espirais.first?.spiral).toMatchObject({ x: 3, z: 1 });
});

test("o chefe reveza os ataques na ordem da lista", () => {
  const { passar, balas, espirais } = comAtaques(["wheel", "whirlwind"]);
  passar(0.1);
  expect(balas.size).toBe(10);
  expect(espirais.size).toBe(0);
  passar(3);
  passar(0.1);
  expect(espirais.size).toBeGreaterThan(0);
});

test("o chefe paralisado não cospe, e o tempo do ataque espera", () => {
  const world = createWorld();
  const chefe = world.add({ spit: { timeLeft: 0.05, interval: 2 }, position: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  sistemaCuspirBalas(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("bullet").size).toBe(0);
  expect(chefe.spit.timeLeft).toBe(0.05);
});
