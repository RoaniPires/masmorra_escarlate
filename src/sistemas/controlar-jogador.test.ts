import { expect, test } from "vitest";
import { AMORTECIMENTO } from "../calculo/chefe";
import { criarMundo } from "../mundo/mundo";
import { sistemaControlarJogador } from "./controlar-jogador";

function velocidadeCom(x: number, z: number) {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ jogador: { rapidez: 6 }, velocidade });
  sistemaControlarJogador(mundo, { dt: 0.1, entrada: { x, z }, sortear: () => 0 });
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
  const mundo = criarMundo();
  const velocidade = { x: 2, z: 0 };
  mundo.add({ velocidade });
  sistemaControlarJogador(mundo, { dt: 0.1, entrada: { x: 0, z: 1 }, sortear: () => 0 });
  expect(velocidade).toEqual({ x: 2, z: 0 });
});

test("o empurrão soma ao andar e vai sumindo", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  const empurrao = { x: 10, z: 0 };
  mundo.add({ jogador: { rapidez: 6 }, velocidade, empurrao });
  sistemaControlarJogador(mundo, { dt: 0.1, entrada: { x: 0, z: 1 }, sortear: () => 0 });
  expect(velocidade).toEqual({ x: 10, z: 6 });
  expect(empurrao.x).toBeCloseTo(10 * (1 - 0.1 * AMORTECIMENTO));
});
