import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaColetarCoracoes } from "./coletar-coracoes";

function preparar(distancia: number, resta: number) {
  const world = createWorld();
  const vida = { remaining: resta, immunity: 0, max: 5 };
  const velocidade = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, pickup: { range: 2 }, health: vida });
  world.add({ heart: true, position: { x: distancia, z: 0 }, velocity: velocidade });
  sistemaColetarCoracoes(world);
  const avisos = [...world.with("event")].map((e) => e.event.kind);
  return { health: vida, velocity: velocidade, coracoes: world.with("heart").size, avisos };
}

test("o coração encostado é pego e devolve 1 de vida", () => {
  const { health, coracoes, avisos } = preparar(0.3, 3);
  expect(coracoes).toBe(0);
  expect(health.remaining).toBe(4);
  expect(avisos).toEqual(["heal"]);
});

test("a vida não passa do máximo", () => {
  const { health, coracoes } = preparar(0.3, 5);
  expect(coracoes).toBe(0);
  expect(health.remaining).toBe(5);
});

test("o coração por perto vem na direção do jogador", () => {
  const { velocity, coracoes } = preparar(1.5, 3);
  expect(coracoes).toBe(1);
  expect(velocity.x).toBeLessThan(0);
});
