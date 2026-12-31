import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaSepararInimigos } from "./separar-inimigos";

function separar(a: { x: number; z: number }, b: { x: number; z: number }) {
  const world = createWorld();
  world.add({ chase: 2, radius: 0.4, position: a });
  world.add({ chase: 2, radius: 0.4, position: b });
  sistemaSepararInimigos(world);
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

test("o corpo sólido não deixa o jogador passar por dentro", () => {
  const world = createWorld();
  const solido = { x: 0.3, z: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  world.add({ chase: 5, radius: 0.85, position: solido, solid: true });
  sistemaSepararInimigos(world);
  expect(Math.hypot(solido.x, solido.z)).toBeGreaterThanOrEqual(0.85 + 0.4);
});
