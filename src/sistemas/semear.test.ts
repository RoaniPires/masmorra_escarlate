import { expect, test } from "vitest";
import { SEMEADOR } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaSemear } from "./semear";

function preparar(falta: number) {
  const mundo = criarMundo();
  const semeia = { falta, intervalo: SEMEADOR.intervalo };
  mundo.add({ semeia, posicao: { x: 7, z: 0 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, velocidade: { x: 5, z: 0 } });
  const passar = (dt: number) => sistemaSemear(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { semeia, passar, bolotas: mundo.with("bolota", "posicao"), mundo };
}

test("antes da hora não cospe", () => {
  const { passar, bolotas } = preparar(0.5);
  passar(0.1);
  expect(bolotas.size).toBe(0);
});

test("na hora cospe uma bolota que cai onde o jogador vai estar", () => {
  const { passar, bolotas, mundo } = preparar(0.05);
  passar(0.1);
  expect(bolotas.size).toBe(1);
  expect(bolotas.first?.posicao.x).toBeCloseTo(5 * SEMEADOR.voo);
  expect(bolotas.first?.posicao.z).toBeCloseTo(0);
  expect(bolotas.first?.bolota).toMatchObject({ x: 7, z: 0, total: SEMEADOR.voo });
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["semear"]);
});

test("cospe uma vez por intervalo", () => {
  const { passar, bolotas } = preparar(0.05);
  for (let i = 0; i < 30; i++) passar(0.1);
  expect(bolotas.size).toBe(3);
});

test("o semeador paralisado não cospe bolotas, e o tempo espera", () => {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 5, z: 0 } });
  const semeador = mundo.add({ semeia: { falta: 0.05, intervalo: 2 }, posicao: { x: 0, z: 0 }, paralisado: { resta: 0.5 } });
  sistemaSemear(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect(mundo.with("bolota").size).toBe(0);
  expect(semeador.semeia.falta).toBe(0.05);
});
