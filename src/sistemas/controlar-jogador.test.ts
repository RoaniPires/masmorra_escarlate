import { expect, test } from "vitest";
import { AMORTECIMENTO } from "../calculo/chefe";
import { createWorld } from "../mundo/world";
import { sistemaControlarJogador } from "./controlar-jogador";

function velocidadeCom(x: number, z: number) {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  world.add({ player: { speed: 6 }, velocity: velocidade });
  sistemaControlarJogador(world, { dt: 0.1, input: { x, z }, random: () => 0 });
  return velocidade;
}

test("apertar para a direita anda para a direita", () => {
  expect(velocidadeCom(1, 0)).toEqual({ x: 6, z: 0 });
});

test("sem tecla, para", () => {
  expect(velocidadeCom(0, 0)).toEqual({ x: 0, z: 0 });
});

test("andar na diagonal não é mais rápido", () => {
  const { x, z } = velocidadeCom(1, 1);
  expect(Math.hypot(x, z)).toBeCloseTo(6);
});

test("não controla quem não é jogador", () => {
  const world = createWorld();
  const velocidade = { x: 2, z: 0 };
  world.add({ velocity: velocidade });
  sistemaControlarJogador(world, { dt: 0.1, input: { x: 0, z: 1 }, random: () => 0 });
  expect(velocidade).toEqual({ x: 2, z: 0 });
});

test("o empurrão soma ao andar e vai sumindo", () => {
  const world = createWorld();
  const velocidade = { x: 0, z: 0 };
  const empurrao = { x: 10, z: 0 };
  world.add({ player: { speed: 6 }, velocity: velocidade, knockback: empurrao });
  sistemaControlarJogador(world, { dt: 0.1, input: { x: 0, z: 1 }, random: () => 0 });
  expect(velocidade).toEqual({ x: 10, z: 6 });
  expect(empurrao.x).toBeCloseTo(10 * (1 - 0.1 * AMORTECIMENTO));
});
