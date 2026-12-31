import { expect, test } from "vitest";
import { SEMEADOR } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaCairBolotas } from "./cair-bolotas";

function preparar(falta: number) {
  const world = createWorld();
  world.add({ blob: { x: 7, z: 0, timeLeft: falta, total: SEMEADOR.voo }, position: { x: 2, z: 1 } });
  const passar = (dt: number) => sistemaCairBolotas(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { passar, bolotas: world.with("blob"), pocas: world.with("puddle", "position"), world };
}

test("no ar, a bolota ainda não fez nada", () => {
  const { passar, bolotas, pocas } = preparar(0.5);
  passar(0.1);
  expect(bolotas.size).toBe(1);
  expect(pocas.size).toBe(0);
});

test("ao cair, a bolota vira uma poça onde caiu", () => {
  const { passar, bolotas, pocas, world } = preparar(0.05);
  passar(0.1);
  expect(bolotas.size).toBe(0);
  expect(pocas.first?.position).toEqual({ x: 2, z: 1 });
  expect(pocas.first?.puddle.radius).toBe(SEMEADOR.poca.raio);
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["splash"]);
});

test("a poça seca e some com o tempo", () => {
  const { passar, pocas } = preparar(0.05);
  passar(0.1);
  for (let i = 0; i < SEMEADOR.poca.dura * 10 + 2; i++) passar(0.1);
  expect(pocas.size).toBe(0);
});
