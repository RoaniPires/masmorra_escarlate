import { expect, test } from "vitest";
import { LIMITE } from "../calculo/arena";
import { criarMundo } from "../mundo/mundo";
import { sistemaSumirTiros } from "./sumir-tiros";

function tirosEm(x: number, z: number) {
  const mundo = criarMundo();
  mundo.add({ tiro: true, posicao: { x, z } });
  sistemaSumirTiros(mundo);
  return mundo.with("tiro").size;
}

test("o tiro some ao bater na parede", () => {
  expect(tirosEm(LIMITE + 0.1, 0)).toBe(0);
  expect(tirosEm(0, -LIMITE - 0.1)).toBe(0);
});

test("dentro da arena o tiro continua", () => {
  expect(tirosEm(LIMITE, 0)).toBe(1);
});

test("só os tiros somem", () => {
  const mundo = criarMundo();
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 999, z: 0 } });
  sistemaSumirTiros(mundo);
  expect(mundo.with("persegue").size).toBe(1);
});

test("a bala do chefe também some na parede", () => {
  const mundo = criarMundo();
  mundo.add({ bala: true, posicao: { x: LIMITE + 0.1, z: 0 } });
  sistemaSumirTiros(mundo);
  expect(mundo.with("bala").size).toBe(0);
});
