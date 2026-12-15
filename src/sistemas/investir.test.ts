import { expect, test } from "vitest";
import { ESCARAVELHO } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaInvestir } from "./investir";

function preparar(rumo: number, jogador = { x: 0, z: 10 }) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: jogador });
  const besouro = mundo.add({ persegue: 2, raio: 1.1, posicao: { x: 0, z: 0 }, velocidade: { x: 0, z: 0 }, escaravelho: { rumo } });
  const passar = (dt: number) => sistemaInvestir(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
  return { besouro, passar };
}

test("anda para onde está virado, não direto para o jogador", () => {
  const { besouro, passar } = preparar(Math.PI / 2);
  passar(0.01);
  expect(besouro.velocidade.x).toBeGreaterThan(1.9);
  expect(Math.abs(besouro.velocidade.z)).toBeLessThan(0.2);
});

test("vira devagar na direção do jogador", () => {
  const { besouro, passar } = preparar(Math.PI / 2);
  passar(0.5);
  expect(besouro.escaravelho.rumo).toBeCloseTo(Math.PI / 2 - ESCARAVELHO.virada * 0.5);
});

test("já virado para o jogador, fica virado", () => {
  const { besouro, passar } = preparar(0.02);
  passar(0.5);
  expect(besouro.escaravelho.rumo).toBeCloseTo(0);
});

test("encostado no jogador, para de andar", () => {
  const { besouro, passar } = preparar(0, { x: 0, z: 1.2 });
  passar(0.1);
  expect(Math.hypot(besouro.velocidade.x, besouro.velocidade.z)).toBe(0);
});

test("o escaravelho paralisado nem vira nem anda", () => {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 5, z: 0 } });
  const besta = mundo.add({ escaravelho: { rumo: 0 }, posicao: { x: 0, z: 0 }, velocidade: { x: 0, z: 0 }, persegue: 2, raio: 1, paralisado: { resta: 0.5 } });
  sistemaInvestir(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect(besta.escaravelho.rumo).toBe(0);
  expect(besta.velocidade).toEqual({ x: 0, z: 0 });
});
