import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaCuspirBalas } from "./cuspir-balas";

function preparar(falta: number) {
  const mundo = criarMundo();
  mundo.add({ cuspe: { falta, intervalo: 2 }, posicao: { x: 3, z: 1 } });
  const passar = (dt: number) => sistemaCuspirBalas(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { passar, balas: mundo.with("bala", "posicao", "velocidade") };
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
  expect(balas.first?.posicao).toEqual({ x: 3, z: 1 });
  const soma = [...balas].reduce((s, b) => ({ x: s.x + b.velocidade.x, z: s.z + b.velocidade.z }), { x: 0, z: 0 });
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
  const mundo = criarMundo();
  mundo.add({ cuspe: { falta: 0.1, intervalo: 2 }, posicao: { x: 0, z: 0 } });
  sistemaCuspirBalas(mundo, { dt: 0.2, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["cuspe"]);
});
