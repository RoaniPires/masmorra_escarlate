import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaColetarGemas } from "./coletar-gemas";

function preparar(distancia: number) {
  const world = createWorld();
  const experiencia = { level: 1, points: 0, goal: 4 };
  const velocidade = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, pickup: { range: 2 }, experience: experiencia });
  world.add({ gem: true, position: { x: distancia, z: 0 }, velocity: velocidade });
  sistemaColetarGemas(world);
  return { experience: experiencia, velocity: velocidade, gemas: world.with("gem").size };
}

test("a gema encostada é coletada e vira experiência", () => {
  const { experience, gemas } = preparar(0.3);
  expect(gemas).toBe(0);
  expect(experience.points).toBe(1);
});

test("a gema por perto vem na direção do jogador", () => {
  const { velocity, gemas } = preparar(1.5);
  expect(gemas).toBe(1);
  expect(velocity.x).toBeLessThan(0);
});

test("a gema longe fica parada", () => {
  const { velocity, experience } = preparar(3);
  expect(velocity.x).toBe(0);
  expect(experience.points).toBe(0);
});

test("avisa quando coleta", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, pickup: { range: 2 }, experience: { level: 1, points: 0, goal: 4 } });
  world.add({ gem: true, position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } });
  sistemaColetarGemas(world);
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["gem"]);
});

test("a gema puxada pelo Ímã vem de qualquer distância", () => {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ position: { x: 0, z: 0 }, pickup: { range: 2 }, experience: { level: 1, points: 0, goal: 4 } });
  world.add({ gem: true, pulled: true, position: { x: 40, z: 0 }, velocity: velocidade });
  sistemaColetarGemas(world);
  expect(velocidade.x).toBeLessThan(0);
});
