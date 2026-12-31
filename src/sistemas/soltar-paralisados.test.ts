import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaSoltarParalisados } from "./soltar-paralisados";

const quadro = (dt: number) => ({ dt, input: { x: 0, z: 0 }, random: () => 0 });

test("a paralisia passa com o tempo e, ao acabar, o inimigo fica livre", () => {
  const world = createWorld();
  const inimigo = world.add({ chase: 2, paralyzed: { remaining: 0.5 } });
  sistemaSoltarParalisados(world, quadro(0.3));
  expect(inimigo.paralyzed?.remaining).toBeCloseTo(0.2);
  sistemaSoltarParalisados(world, quadro(0.3));
  expect(inimigo.paralyzed).toBeUndefined();
});
