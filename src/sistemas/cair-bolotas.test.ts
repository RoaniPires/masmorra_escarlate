import { expect, test } from "vitest";
import { SEMEADOR } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaCairBolotas } from "./cair-bolotas";

function preparar(falta: number) {
  const mundo = criarMundo();
  mundo.add({ bolota: { x: 7, z: 0, falta, total: SEMEADOR.voo }, posicao: { x: 2, z: 1 } });
  const passar = (dt: number) => sistemaCairBolotas(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { passar, bolotas: mundo.with("bolota"), pocas: mundo.with("poca", "posicao"), mundo };
}

test("no ar, a bolota ainda não fez nada", () => {
  const { passar, bolotas, pocas } = preparar(0.5);
  passar(0.1);
  expect(bolotas.size).toBe(1);
  expect(pocas.size).toBe(0);
});

test("ao cair, a bolota vira uma poça onde caiu", () => {
  const { passar, bolotas, pocas, mundo } = preparar(0.05);
  passar(0.1);
  expect(bolotas.size).toBe(0);
  expect(pocas.first?.posicao).toEqual({ x: 2, z: 1 });
  expect(pocas.first?.poca.raio).toBe(SEMEADOR.poca.raio);
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["respingo"]);
});

test("a poça seca e some com o tempo", () => {
  const { passar, pocas } = preparar(0.05);
  passar(0.1);
  for (let i = 0; i < SEMEADOR.poca.dura * 10 + 2; i++) passar(0.1);
  expect(pocas.size).toBe(0);
});
