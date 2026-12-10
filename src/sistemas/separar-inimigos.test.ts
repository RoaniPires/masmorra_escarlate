import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaSepararInimigos } from "./separar-inimigos";

function separar(a: { x: number; z: number }, b: { x: number; z: number }) {
  const mundo = criarMundo();
  mundo.add({ persegue: 2, raio: 0.4, posicao: a });
  mundo.add({ persegue: 2, raio: 0.4, posicao: b });
  sistemaSepararInimigos(mundo);
  return Math.hypot(a.x - b.x, a.z - b.z);
}

test("dois inimigos não ocupam o mesmo espaço", () => {
  expect(separar({ x: 0, z: 0 }, { x: 0.5, z: 0 })).toBeCloseTo(0.9);
});

test("separa até os que estão exatamente no mesmo ponto", () => {
  expect(separar({ x: 1, z: 1 }, { x: 1, z: 1 })).toBeCloseTo(0.9);
});

test("não mexe em quem está longe", () => {
  expect(separar({ x: 0, z: 0 }, { x: 5, z: 0 })).toBe(5);
});
